import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { Logo } from '../src/components/buff-de-buff/logo'
import { buffDeBuffTitle } from '../src/lib/buff-de-buff/page'
import { mix, Pixels, type Rgb, rgb } from '../src/lib/buff-de-buff/pixels'
import { paintUnit } from '../src/lib/buff-de-buff/unit-art'
import { getUnit } from '../src/lib/buff-de-buff/units'
import { fbm } from './buff-de-buff-foes/sculpt'

// Paints the link preview and the icons of /app/buff-de-buff out of the game's own art.
//   npm run buff-de-buff:images

const root = fileURLToPath(new URL('..', import.meta.url))
const ink = '#08070b'
const bone = '#f4f0e6'
const fire = '#ff3b1d'
const corona = '#ff4a22'

// ---- Pixels ---------------------------------------------------------------------

const flames = 'ffe9b4 ffc062 ff8f33 ff6426 ff4a22 d62f1e 9c1b20 5a1422'.split(' ').map(rgb)
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** `reach` is about how far the flames go, in radii. */
type Sun = { x: number; y: number; radius: number; reach: number; seed: number }

/** The black sun, in squares of `scale` pixels. */
function eclipse(width: number, height: number, scale: number, sun: Sun) {
  const p = new Pixels(width / scale, height / scale)
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const [dx, dy] = [(x + 0.5) * scale - sun.x, (y + 0.5) * scale - sun.y]
      const out = Math.hypot(dx, dy) / sun.radius - 1
      if (out < 0) {
        p.set(x, y, rgb(ink))
        continue
      }
      const angle = Math.atan2(dy, dx) + out * 0.7
      const wave = (detail: number, z: number) =>
        fbm(Math.cos(angle) * detail + sun.seed, Math.sin(angle) * detail + 9, z)
      // Long tongues, broken up by finer ones. Between them, a haze keeps the ring whole.
      const tongue = Math.max(0, wave(3.4, out * 1.4) - 0.3) * 2.1
      const tip = sun.reach * (0.12 + tongue * (0.55 + 0.9 * wave(10.9, out * 5 + 3)))
      const dither = (bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.13
      const cold = out / tip - dither * Math.min(1, out * 14)
      const haze = 1 - out / 0.42 + dither * 2
      if (cold < 1) p.set(x, y, flames[Math.min(7, Math.floor(0.8 + cold * 7.4 + out * 2.2))])
      else if (haze > 0.45) p.set(x, y, flames[haze > 0.8 ? 6 : 7])
    }
  return p
}

function colorAt({ data, width }: Pixels, x: number, y: number): Rgb {
  const i = (y * width + x) * 4
  return [data[i], data[i + 1], data[i + 2]]
}

/** The gray dragon, with a burning rim where the light behind it comes around. */
async function backlitDragon() {
  const { data, info } = await sharp(`${root}src/lib/buff-de-buff/foes/dragon.png`)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const [sprite, dragon, lit] = [1, 2, 3].map(() => new Pixels(info.width, info.height))
  sprite.data.set(data)
  // Flames would show as specks through two small gaps behind the arm.
  dragon.rect(120, 100, 22, 12, rgb(ink))
  dragon.over(sprite)
  const open = (x: number, y: number) => !dragon.filled(x, y)
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      if (open(x, y)) continue
      const edge = open(x + 1, y) || open(x, y - 1)
      const near = open(x + 2, y) || open(x, y - 2) || open(x + 1, y - 1)
      lit.set(x, y, mix(colorAt(dragon, x, y), rgb('ff5a26'), edge ? 1 : near ? 0.55 : 0))
    }
  return lit
}

const knight = paintUnit(getUnit('knight'))

/** A browser tab has room for the helm and the shield. The shield and the plume break the ring. */
function badge() {
  const p = new Pixels(16, 16)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5)
      const [u, v] = [x + 7, y + 6]
      if ((r < 7 || x > 7 || y < 4) && knight.filled(u, v)) p.set(x, y, colorAt(knight, u, v))
      else if (r < 6.7) p.set(x, y, rgb(ink))
      else if (r < 8.2) p.set(x, y, flames[Math.floor(1 + (r - 6.7) * 3.4)])
    }
  return p
}

/** Enlarged a whole number of times, so that every pixel stays square. */
const enlarge = ({ width, height, data }: Pixels, scale: number) =>
  sharp(data, { raw: { width, height, channels: 4 } })
    .resize(width * scale, height * scale, { kernel: 'nearest' })
    .png()
    .toBuffer()

// ---- Pictures -------------------------------------------------------------------

type Art = { href: string; width: number; height: number }

async function art(pixels: Pixels, scale: number): Promise<Art> {
  const png = await enlarge(pixels, scale)
  return {
    href: `data:image/png;base64,${png.toString('base64')}`,
    width: pixels.width * scale,
    height: pixels.height * scale
  }
}

/** The ground rises by a fifth, the one angle the game uses, and its edge burns. */
const Ground = ({ y, edge }: { y: number; edge: number }) => (
  <>
    <path d={`M0 ${y}l1200-240V630H0Z`} fill={ink} />
    <path d={`M0 ${y}l1200-240v${edge - 4}L0 ${y + edge}Z`} fill={fire} />
  </>
)

function render(width: number, height: number, picture: ReactNode) {
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height}>
      <title>{buffDeBuffTitle}</title>
      {picture}
    </svg>
  )
  const fonts = ['ZenOldMincho-Black.ttf', 'BarlowCondensed-BoldItalic.ttf']
  const fontFiles = fonts.map((name) => `${root}scripts/assets/${name}`)
  const png = new Resvg(svg, { font: { loadSystemFonts: false, fontFiles } }).render().asPng()
  return sharp(png).removeAlpha().png({ palette: true, effort: 10 }).toBuffer()
}

/** What `buff-de-buff-title.css` does to the logo, in the logo's own units. */
const logoStyle = `
  .bdb-logo { overflow: visible; fill: ${bone}; stroke: ${bone}; stroke-width: 15;
    stroke-miterlimit: 9; filter: drop-shadow(0 0 16 ${ink}bf) }
  .bdb-logo circle, .bdb-logo__cut { stroke: none }
  .bdb-logo__mark, .bdb-logo__cut { fill: ${fire} }
  .bdb-logo__mark { stroke: ${fire} }
  .bdb-logo__above { transform: translate(7, -5) }
  .bdb-logo__below { transform: translate(-7, 5) }`

/** Three buffs, two debuffs, a charge, and the blow. Not the answer to any stage. */
const party = ['priest', 'strategist', 'bannerman', 'wizard', 'witch', 'mentor', 'warrior']

async function linkPreview() {
  const [width, height] = [1200, 630]
  const sun = { x: 945, y: 200, radius: 184, reach: 0.62, seed: 21 }
  const ground = 592
  const valley = await sharp(`${root}src/styles/buff-de-buff-valley.webp`).png().toBuffer()
  const sky = await art(eclipse(width, height, 3, sun), 3)
  const dragon = await art(await backlitDragon(), 3)
  const allies = await Promise.all(party.map((id) => art(paintUnit(getUnit(id)), 5)))
  return render(
    width,
    height,
    <>
      <style>{logoStyle}</style>
      <linearGradient id="dusk">
        <stop stopColor={ink} stopOpacity={0.82} />
        <stop offset={0.5} stopColor={ink} stopOpacity={0.45} />
        <stop offset={0.75} stopColor={ink} stopOpacity={0.1} />
      </linearGradient>
      <radialGradient id="glow">
        <stop offset={0.4} stopColor={corona} stopOpacity={0.5} />
        <stop offset={1} stopColor={corona} stopOpacity={0} />
      </radialGradient>
      <image
        href={`data:image/png;base64,${valley.toString('base64')}`}
        x={-300}
        y={-40}
        width={1505}
        height={847}
      />
      <rect width={width} height={height} fill="url(#dusk)" />
      <circle cx={sun.x} cy={sun.y} r={sun.radius * 2.3} fill="url(#glow)" />
      <image {...sky} />
      <image {...dragon} x={722} y={36} />
      <Ground y={ground} edge={6} />
      {allies.map((ally, i) => {
        const x = 14 + i * 113
        // The middle of the body, and the ground under it.
        const middle = x + 55
        const foot = Math.round(ground - middle / 5)
        return (
          <g key={party[i]}>
            <image {...ally} x={x} y={foot - 107} />
            <text
              x={middle}
              y={foot + 40}
              textAnchor="middle"
              fontFamily="Barlow Condensed"
              fontStyle="italic"
              fontWeight={700}
              fontSize={42}
              fill={bone}
            >
              {i + 1}
            </text>
          </g>
        )
      })}
      <svg x={36} y={8} width={620} height={336} overflow="visible" aria-hidden="true">
        <Logo />
      </svg>
      <g
        fontFamily="Zen Old Mincho"
        fontWeight={900}
        fontSize={50}
        letterSpacing={5}
        textAnchor="end"
        fill={bone}
      >
        <text x={1165} y={524}>
          味方の行動順を
        </text>
        <text x={1165} y={592}>
          決める戦闘パズル
        </text>
      </g>
    </>
  )
}

/** iOS rounds the corners itself. */
async function touchIcon() {
  const size = 180
  const sun = { x: 96, y: 70, radius: 66, reach: 1.1, seed: 3 }
  const sky = await art(eclipse(size, size, 2, sun), 2)
  const ally = await art(knight, 5)
  return render(
    size,
    size,
    <>
      <rect width={size} height={size} fill="#2a0e1a" />
      <image {...sky} />
      <Ground y={152} edge={7} />
      <image {...ally} x={26} y={34} />
    </>
  )
}

/** An ICO file is a list of pictures: here 16, 32 and 48 pixels wide, all the same drawing. */
async function favicon() {
  const drawing = badge()
  const pictures = await Promise.all([1, 2, 3].map((scale) => enlarge(drawing, scale)))
  const head = Buffer.alloc(6 + 16 * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let start = head.length
  for (const [i, picture] of pictures.entries()) {
    const entry = 6 + 16 * i
    const size = 16 * (i + 1)
    head.writeUInt8(size, entry)
    head.writeUInt8(size, entry + 1)
    head.writeUInt16LE(1, entry + 4)
    head.writeUInt16LE(32, entry + 6)
    head.writeUInt32LE(picture.length, entry + 8)
    head.writeUInt32LE(start, entry + 12)
    start += picture.length
  }
  return Buffer.concat([head, ...pictures])
}

const images = `${root}public/images/`
await writeFile(`${images}og-buff-de-buff.png`, await linkPreview())
await writeFile(`${images}buff-de-buff/apple-touch-icon.png`, await touchIcon())
await writeFile(`${images}buff-de-buff/favicon.ico`, await favicon())
