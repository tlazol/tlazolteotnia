import { mix, Pixels, type Rgb, rgb } from './pixels.ts'
import type { Unit } from './units.ts'

// The party is drawn the way the island draws its residents: two heads tall, a big round
// head, dot eyes, flat color with one darker side, and a single dark outline. The head,
// hair and stubby body keep the residents' proportions; hats, clothes and gear add the job.

/** One painted pixel covers this many of the pixels that the stage and the enemies use. */
export const UNIT_PIXEL = 2
export const UNIT_WIDTH = 26
export const UNIT_HEIGHT = 23
// The figure is laid out on the residents' 16×17 grid, with room for tall hats and long
// weapons around it. Everyone stands with their shoes on row 15 and faces right.
const LEFT = 4
const TOP = 6

const palette = {
  ink: '3a2c3c',
  brown: '6a4535',
  chestnut: 'a5653f',
  blond: 'e3b867',
  cream: 'f1dfae',
  coral: 'd8645a',
  pink: 'f2a6bd',
  lilac: 'a58be0',
  sky: '7fbfe6',
  mint: '86cdb0',
  snow: 'e8e6f0',
  indigo: '4a5a9c',
  red: 'e0574f',
  orange: 'f08a3c',
  yellow: 'f2c84b',
  green: '7ac55a',
  teal: '3fa79a',
  blue: '4b8fd6',
  royal: '5b62c9',
  purple: '9a6bd6',
  rose: 'e070a8',
  ivory: 'f4f0e6',
  night: '4a4458',
  tan: '9b6a46',
  abyss: '3d3357',
  wine: 'a83a52',
  moss: '5b7f4a',
  lime: 'b6dd5c',
  sand: 'e3cfa0',
  steel: 'c3cddd',
  iron: '7d879e'
} as const
export type Color = keyof typeof palette
const color = (name: Color) => rgb(palette[name])

const outlineInk = rgb('2b2236')
const white = rgb('ffffff')
const black = rgb('000000')
const blush = rgb('f29a9a')
const shoe = rgb('5a3b32')
const glow = rgb('fff3a8')
const skins = ['ffe3d1', 'fbd7bd', 'eebd98', 'd39a72', 'a8714f'].map(rgb)
const dark = (c: Rgb) => mix(c, black, 0.25)
const pale = (c: Rgb) => mix(c, white, 0.35)

type Ink = { main: Rgb; sub: Rgb; hair: Rgb; skin: Rgb }
type Pen = (x: number, y: number, w: number, h: number, color: Rgb) => void
type Paint = (r: Pen, ink: Ink) => void

// ---- Clothes: rows 12–14, with the shoes below --------------------------------

const feet = (r: Pen, sock: Rgb, boot = shoe) => {
  for (const x of [5, 8]) {
    r(x, 14, 2, 1, sock)
    r(x, 15, 2, 1, boot)
  }
}
const torso = (r: Pen, c: Rgb) => {
  r(5, 12, 5, 3, c)
  r(9, 12, 1, 3, dark(c))
}
const arms = (r: Pen, sleeve: Rgb, skin: Rgb) => {
  r(10, 12, 1, 1, dark(sleeve))
  r(4, 13, 1, 1, sleeve)
  r(4, 14, 1, 1, skin)
}

const bodies = {
  tunic(r, { main, sub, skin }) {
    feet(r, skin)
    torso(r, main)
    r(5, 14, 5, 1, sub)
    r(9, 14, 1, 1, dark(sub))
    arms(r, main, skin)
  },
  armor(r, { main, sub, skin }) {
    feet(r, sub, dark(sub))
    torso(r, sub)
    r(6, 12, 2, 1, pale(sub))
    r(5, 14, 5, 1, main)
    r(9, 14, 1, 1, dark(main))
    arms(r, sub, skin)
    r(3, 12, 2, 1, sub)
    r(3, 13, 2, 1, dark(sub))
    r(10, 12, 2, 1, dark(sub))
  },
  robe(r, { main, sub, skin }) {
    torso(r, main)
    r(4, 14, 7, 2, main)
    r(10, 14, 1, 2, dark(main))
    r(7, 12, 2, 4, sub)
    r(4, 15, 7, 1, dark(main))
    r(7, 15, 2, 1, dark(sub))
    arms(r, main, skin)
  },
  dress(r, { main, sub, skin }) {
    feet(r, skin)
    torso(r, main)
    r(4, 14, 7, 1, main)
    r(10, 14, 1, 1, dark(main))
    r(5, 13, 5, 1, sub)
    r(9, 13, 1, 1, dark(sub))
    arms(r, main, skin)
  },
  kimono(r, { main, sub, skin }) {
    torso(r, main)
    r(5, 15, 5, 1, dark(main))
    r(8, 12, 1, 1, sub)
    r(5, 13, 5, 1, sub)
    r(9, 13, 1, 1, dark(sub))
    r(3, 13, 2, 2, main)
    r(10, 12, 1, 1, dark(main))
    r(4, 15, 1, 1, skin)
  },
  coat(r, { main, sub, skin }) {
    feet(r, dark(main))
    torso(r, main)
    r(4, 14, 2, 1, main)
    r(7, 12, 2, 3, sub)
    r(10, 14, 1, 1, dark(main))
    arms(r, main, skin)
  },
  bare(r, { main, sub, skin }) {
    feet(r, main)
    torso(r, skin)
    r(5, 14, 5, 1, main)
    r(9, 14, 1, 1, dark(main))
    r(6, 12, 1, 1, sub)
    r(7, 13, 1, 1, sub)
    arms(r, skin, skin)
  },
  cloak(r, { main, sub, skin }) {
    r(2, 12, 4, 3, main)
    r(2, 14, 3, 1, dark(main))
    feet(r, dark(sub))
    torso(r, sub)
    r(4, 12, 7, 1, main)
    r(8, 12, 1, 1, color('yellow'))
    r(3, 13, 2, 2, main)
    r(4, 14, 1, 1, skin)
  },
  apron(r, { main, sub, skin }) {
    feet(r, dark(sub))
    torso(r, sub)
    r(7, 13, 3, 2, main)
    r(7, 12, 1, 1, main)
    r(9, 13, 1, 2, dark(main))
    arms(r, sub, skin)
  }
} satisfies Record<string, Paint>

// ---- Heads ------------------------------------------------------------------

const inHead = (x: number, y: number) =>
  ((x + 0.5 - 8) / 5.2) ** 2 + ((y + 0.5 - 7.5) / 4.6) ** 2 <= 1

const manes = {
  bald() {},
  short() {},
  spiky() {},
  buns() {},
  long(r, { hair }) {
    r(2, 7, 4, 7, dark(hair))
    r(11, 8, 2, 5, dark(hair))
  },
  twintails(r, { hair }) {
    r(1, 6, 3, 6, dark(hair))
    r(12, 5, 2, 4, dark(hair))
  },
  ponytail(r, { hair }) {
    r(2, 6, 3, 7, dark(hair))
  },
  braid(r, { hair, sub }) {
    r(3, 9, 3, 3, dark(hair))
    r(3, 12, 2, 2, dark(hair))
    r(3, 14, 1, 1, sub)
  },
  bob(r, { hair }) {
    r(2, 6, 4, 6, dark(hair))
  }
} satisfies Record<string, Paint>
type Hair = keyof typeof manes

function fringe(style: Hair, x: number) {
  if (style === 'spiky') return 6 + ((x * 3) % 4 === 0 ? 1 : 0)
  if (style === 'short') return 5 + (x % 3 === 0 ? 1 : 0)
  if (style === 'bob' || style === 'buns') return 6
  return 6 + (x % 4 === 1 ? 1 : 0)
}

function head(r: Pen, style: Hair, { hair, skin }: Ink) {
  for (let y = 2; y <= 12; y++)
    for (let x = 2; x <= 13; x++) {
      if (!inHead(x, y)) continue
      const covered = style !== 'bald' && (y < fringe(style, x - 1) || x < 5 || (x === 5 && y < 9))
      const c = covered ? hair : skin
      r(x, y, 1, 1, covered && (x >= 11 || y >= 10) ? dark(c) : c)
    }
  r(5, 4, 2, 1, pale(style === 'bald' ? skin : hair))
  if (style === 'spiky') {
    for (const x of [4, 7, 10]) r(x, 2, 1, 1, hair)
    for (const x of [3, 7]) r(x, 1, 1, 1, hair)
    r(2, 5, 1, 2, hair)
  }
  if (style === 'buns')
    for (const x of [3, 10]) {
      r(x, 1, 2, 2, hair)
      r(x + 1, 2, 1, 1, dark(hair))
    }
  for (const x of [7, 11]) r(x, 8, 1, 2, outlineInk)
  r(6, 10, 1, 1, blush)
}

// ---- Hats and faces -----------------------------------------------------------

/** A close-fitting cap down to `bottom`, lit from the left. */
const cap = (r: Pen, c: Rgb, bottom: number) => {
  r(5, 2, 6, 1, c)
  r(4, 3, 8, 1, c)
  r(3, 4, 10, bottom - 3, c)
  r(11, 3, 1, 1, dark(c))
  r(11, 4, 2, bottom - 3, dark(c))
  r(5, 3, 2, 1, pale(c))
}
const hood = (r: Pen, c: Rgb) => {
  cap(r, c, 5)
  r(2, 5, 3, 6, c)
  r(3, 11, 3, 1, dark(c))
  r(2, 9, 2, 2, dark(c))
  r(5, 6, 1, 3, c)
  r(12, 6, 1, 5, dark(c))
  r(6, 6, 6, 1, dark(c))
}
const horn = (r: Pen, x: number, flip: number, c: Rgb) => {
  r(x, 3, 1, 2, dark(c))
  r(x + flip, 1, 1, 3, c)
  r(x + flip * 2, 0, 1, 2, c)
}

const hats = {
  none() {},
  helm(r, { main }) {
    const c = color('steel')
    cap(r, c, 5)
    r(3, 6, 2, 3, c)
    r(3, 5, 10, 1, dark(c))
    r(7, 0, 2, 2, main)
    r(4, 0, 3, 1, main)
    r(3, 1, 2, 1, dark(main))
  },
  fullhelm(r, { main, sub }) {
    for (let y = 2; y <= 12; y++)
      for (let x = 2; x <= 13; x++)
        if (inHead(x, y)) r(x, y, 1, 1, x > 10 || y > 9 ? dark(sub) : sub)
    r(5, 4, 2, 1, white)
    r(6, 7, 7, 2, outlineInk)
    r(7, 8, 1, 1, glow)
    r(11, 8, 1, 1, glow)
    r(9, 4, 1, 3, dark(sub))
    r(6, 1, 4, 1, main)
    r(4, 0, 4, 1, main)
    r(2, 1, 3, 2, dark(main))
  },
  crest(r, { main }) {
    const c = color('yellow')
    cap(r, c, 5)
    r(3, 5, 10, 1, dark(c))
    r(3, 6, 2, 3, c)
    r(4, 0, 8, 1, main)
    r(3, 1, 9, 1, main)
    r(2, 2, 2, 4, dark(main))
  },
  horned(r) {
    const c = color('iron')
    cap(r, c, 5)
    r(3, 5, 10, 1, color('tan'))
    horn(r, 2, -1, color('ivory'))
    horn(r, 13, 1, color('ivory'))
  },
  devil(r, { sub }) {
    r(3, 1, 2, 2, sub)
    r(2, 0, 1, 2, dark(sub))
    r(10, 1, 2, 2, sub)
    r(12, 0, 1, 2, dark(sub))
    r(-1, 9, 1, 3, sub)
    r(0, 10, 2, 3, sub)
    r(2, 12, 2, 2, dark(sub))
  },
  dragon(r, { main, sub }) {
    cap(r, main, 5)
    r(3, 6, 2, 3, main)
    r(11, 5, 4, 1, dark(main))
    r(12, 4, 2, 1, main)
    r(10, 3, 1, 1, glow)
    r(3, 1, 2, 2, sub)
    r(1, 0, 3, 1, sub)
    r(7, 1, 2, 1, sub)
  },
  thorn(r, { main, sub }) {
    cap(r, main, 5)
    r(3, 6, 2, 2, main)
    for (const x of [4, 7, 10]) r(x, 1, 1, 1, main)
    r(2, 3, 3, 2, sub)
    r(3, 3, 1, 1, pale(sub))
    r(9, 4, 2, 2, sub)
    r(9, 4, 1, 1, pale(sub))
  },
  band(r, { main }) {
    r(3, 5, 10, 1, main)
    r(11, 5, 2, 1, dark(main))
    r(1, 6, 2, 1, main)
    r(0, 7, 2, 2, dark(main))
  },
  bandana(r, { main }) {
    cap(r, main, 5)
    r(1, 6, 2, 1, main)
    r(0, 7, 2, 2, dark(main))
    r(7, 4, 1, 1, white)
    r(10, 3, 1, 1, white)
    r(5, 5, 1, 1, white)
  },
  tricorn(r, { main }) {
    const c = color('abyss')
    r(5, 1, 6, 3, c)
    r(1, 3, 3, 2, c)
    r(12, 3, 3, 2, c)
    r(2, 5, 12, 1, c)
    r(2, 4, 12, 1, main)
    r(7, 2, 2, 2, white)
  },
  topknot(r, { hair, sub }) {
    r(4, 0, 4, 2, hair)
    r(3, 0, 1, 1, dark(hair))
    r(6, 2, 2, 1, sub)
  },
  mask(r, { main, sub }) {
    cap(r, main, 6)
    r(2, 6, 3, 5, main)
    r(5, 10, 7, 2, main)
    r(10, 10, 2, 2, dark(main))
    r(3, 6, 10, 1, sub)
    r(0, 6, 3, 1, sub)
    r(0, 7, 1, 2, dark(sub))
  },
  hood(r, { main }) {
    hood(r, main)
  },
  skull(r, { main }) {
    hood(r, main)
    r(6, 1, 5, 3, color('ivory'))
    r(7, 4, 3, 1, color('ivory'))
    r(7, 2, 1, 1, outlineInk)
    r(9, 2, 1, 1, outlineInk)
  },
  fur(r, { main }) {
    cap(r, main, 5)
    for (const x of [3, 10]) {
      r(x, 1, 2, 2, main)
      r(x + 1, 2, 1, 1, color('pink'))
    }
    for (let x = 3; x < 13; x++) r(x, 5 + (x % 2), 1, 1, color('sand'))
  },
  hunting(r, { main, sub }) {
    cap(r, main, 4)
    r(2, 5, 13, 1, dark(main))
    r(4, 0, 1, 3, sub)
    r(3, 0, 1, 2, dark(sub))
  },
  feather(r, { main, sub }) {
    cap(r, main, 3)
    r(3, 4, 11, 1, main)
    r(2, 5, 13, 1, dark(main))
    r(3, 0, 2, 3, sub)
    r(1, -1, 2, 2, sub)
    r(2, 1, 1, 1, dark(sub))
  },
  cap(r, { main, sub }) {
    cap(r, main, 4)
    r(7, 5, 8, 1, dark(sub))
    r(7, 2, 2, 2, sub)
  },
  cowboy(r, { main }) {
    r(5, 0, 6, 4, main)
    r(7, 0, 2, 1, dark(main))
    r(5, 3, 6, 1, outlineInk)
    r(1, 4, 14, 1, main)
    r(2, 5, 12, 1, dark(main))
    r(0, 3, 2, 1, main)
    r(14, 3, 2, 1, main)
  },
  sack(r, { main }) {
    for (let y = 2; y <= 12; y++)
      for (let x = 2; x <= 13; x++)
        if (inHead(x, y)) r(x, y, 1, 1, x > 10 || y > 10 ? dark(main) : main)
    r(4, 1, 2, 2, main)
    r(3, 0, 2, 1, main)
    for (const x of [7, 11]) r(x, 7, 1, 2, glow)
  },
  wizard(r, { main, sub }) {
    r(1, 5, 14, 1, main)
    r(11, 5, 4, 1, dark(main))
    r(4, 3, 8, 2, main)
    r(4, 4, 8, 1, sub)
    r(5, 1, 6, 2, main)
    r(5, -1, 4, 2, main)
    r(3, -2, 4, 1, main)
    r(2, -1, 2, 1, dark(main))
    r(10, 1, 1, 3, dark(main))
  },
  crown(r) {
    const c = color('yellow')
    r(5, 2, 7, 2, c)
    for (const x of [5, 8, 11]) r(x, 0, 1, 2, c)
    r(8, 3, 1, 1, color('red'))
    r(11, 2, 1, 2, dark(c))
  },
  tiara(r, { sub }) {
    for (const [x, y] of [
      [4, 2],
      [6, 0],
      [8, -1],
      [10, 0],
      [12, 2]
    ])
      r(x, y, 1, 5 - y, sub)
    r(4, 4, 9, 1, pale(sub))
  },
  circlet(r, { main }) {
    r(3, 5, 10, 1, color('yellow'))
    r(9, 4, 2, 2, main)
    r(9, 4, 1, 1, white)
  },
  beard(r, { hair }) {
    r(7, 11, 6, 2, hair)
    r(8, 13, 4, 2, hair)
    r(9, 15, 2, 1, dark(hair))
    r(12, 11, 1, 2, dark(hair))
    r(7, 7, 2, 1, hair)
    r(11, 7, 2, 1, hair)
  },
  veil(r, { main, sub }) {
    r(3, 3, 10, 2, main)
    r(5, 2, 6, 1, main)
    r(2, 5, 3, 7, main)
    r(1, 9, 3, 4, dark(main))
    r(3, 5, 10, 1, sub)
    r(9, 6, 1, 1, sub)
  },
  cloth(r, { main }) {
    const c = color('ivory')
    cap(r, c, 5)
    r(3, 5, 10, 1, main)
    r(1, 5, 2, 3, c)
  },
  mitre(r, { main, sub }) {
    r(4, 0, 8, 6, main)
    r(5, -1, 6, 1, main)
    r(6, -2, 4, 1, main)
    r(11, 0, 1, 6, dark(main))
    r(8, -1, 1, 5, sub)
    r(6, 1, 5, 1, sub)
    r(3, 5, 10, 1, sub)
  },
  antlers(r) {
    const c = color('tan')
    for (const [x, s] of [
      [4, -1],
      [11, 1]
    ]) {
      r(x, 0, 1, 3, c)
      r(x + s, -1, 1, 2, c)
      r(x + s * 2, -3, 1, 3, c)
      r(x + s * 3, 0, 1, 1, c)
    }
    r(5, 3, 7, 1, color('green'))
  },
  flower(r, { sub }) {
    for (const x of [3, 6, 9, 12]) {
      const y = x === 3 || x === 12 ? 4 : 2
      r(x - 1, y, 3, 1, sub)
      r(x, y - 1, 1, 3, sub)
      r(x, y, 1, 1, color('yellow'))
    }
  },
  halo(r, { sub }) {
    r(5, -2, 6, 1, sub)
    r(4, -1, 1, 1, sub)
    r(11, -1, 1, 1, sub)
    r(5, 0, 6, 1, dark(sub))
  },
  goggles(r) {
    r(3, 4, 10, 2, color('brown'))
    for (const x of [6, 10]) {
      r(x, 3, 3, 3, color('yellow'))
      r(x, 4, 2, 1, rgb('a8e6f5'))
      r(x, 4, 1, 1, white)
    }
  },
  fangs(r, { sub }) {
    // A high collar, slicked-back hair and one fang.
    r(2, 9, 3, 4, sub)
    r(2, 8, 1, 2, sub)
    r(11, 10, 1, 1, white)
    r(9, 5, 1, 2, rgb('3a2c3c'))
  },
  turban(r, { main, sub }) {
    r(4, 0, 8, 2, main)
    r(3, 2, 10, 3, main)
    r(2, 4, 11, 2, main)
    r(11, 1, 2, 5, dark(main))
    r(4, 3, 4, 1, pale(main))
    r(7, 2, 4, 1, pale(main))
    r(9, 3, 2, 2, sub)
    r(9, 1, 1, 2, white)
  },
  beak(r, { main }) {
    const c = color('ivory')
    hood(r, main)
    r(7, 7, 6, 4, c)
    r(12, 8, 4, 3, c)
    r(15, 9, 3, 2, c)
    r(17, 10, 2, 2, dark(c))
    r(8, 10, 8, 1, dark(c))
    r(8, 7, 3, 2, color('red'))
    r(9, 7, 1, 1, white)
    r(2, 4, 13, 1, main)
    r(5, 0, 6, 4, main)
    r(5, 3, 6, 1, color('red'))
  },
  sprout(r) {
    r(8, 0, 1, 2, color('moss'))
    r(5, -1, 3, 2, color('green'))
    r(9, -2, 3, 2, color('green'))
    r(5, 0, 2, 1, dark(color('green')))
  },
  net(r, { main }) {
    r(5, 0, 6, 3, main)
    r(2, 3, 12, 1, main)
    r(1, 4, 14, 1, dark(main))
    for (let y = 5; y < 12; y++)
      for (let x = 3; x < 14; x++) if ((x + y) % 3 === 0) r(x, y, 1, 1, color('sand'))
  },
  gasmask(r, { main }) {
    cap(r, main, 5)
    r(2, 6, 3, 5, main)
    r(5, 7, 8, 5, color('night'))
    for (const x of [6, 10]) {
      r(x, 7, 2, 2, color('lime'))
      r(x, 7, 1, 1, white)
    }
    r(9, 10, 4, 3, color('iron'))
    r(10, 11, 2, 1, outlineInk)
  },
  mandarin(r, { main, sub }) {
    r(5, 0, 6, 4, main)
    r(10, 0, 1, 4, dark(main))
    r(4, 4, 8, 1, main)
    r(3, 5, 10, 1, sub)
    r(7, 2, 2, 2, color('yellow'))
  },
  bow(r, { main }) {
    r(4, 0, 3, 3, main)
    r(9, 0, 3, 3, main)
    r(7, 1, 2, 2, dark(main))
    r(4, 2, 1, 1, dark(main))
  },
  beret(r, { main }) {
    r(4, 1, 8, 2, main)
    r(3, 2, 10, 2, main)
    r(3, 4, 9, 1, dark(main))
    r(8, 0, 1, 1, dark(main))
    r(5, 2, 2, 1, pale(main))
  },
  jester(r, { main, sub }) {
    r(3, 3, 5, 3, main)
    r(8, 3, 5, 3, sub)
    r(2, 1, 4, 2, main)
    r(10, 1, 4, 2, sub)
    r(0, 2, 2, 2, main)
    r(14, 2, 2, 2, sub)
    r(0, 4, 1, 1, color('yellow'))
    r(15, 4, 1, 1, color('yellow'))
    r(6, 2, 4, 1, main)
  },
  tophat(r, { main, sub }) {
    r(4, -2, 8, 6, main)
    r(10, -2, 2, 6, dark(main))
    r(5, -1, 1, 3, pale(main))
    r(4, 2, 8, 2, sub)
    r(2, 4, 12, 1, main)
    r(11, 4, 3, 1, dark(main))
  },
  chef(r) {
    const c = color('ivory')
    r(3, -1, 10, 3, c)
    r(4, -2, 4, 1, c)
    r(9, -2, 3, 1, c)
    r(4, 2, 8, 3, c)
    r(10, 1, 2, 4, dark(c))
    r(4, 4, 8, 1, dark(c))
  },
  straw(r, { sub }) {
    r(6, 0, 4, 1, sub)
    r(4, 1, 8, 1, sub)
    r(3, 2, 10, 1, sub)
    r(1, 3, 14, 1, sub)
    r(0, 4, 16, 1, sub)
    r(0, 5, 16, 1, dark(sub))
    for (const [x, y] of [
      [6, 1],
      [5, 3],
      [9, 2],
      [11, 4]
    ])
      r(x, y, 1, 1, dark(sub))
  },
  eboshi(r) {
    const c = color('abyss')
    r(4, 4, 8, 1, c)
    r(5, 0, 6, 4, c)
    r(4, -2, 5, 3, c)
    r(6, 0, 1, 3, pale(c))
    r(3, 5, 10, 1, dark(c))
  },
  plume(r, { main, sub }) {
    r(3, 5, 10, 1, color('yellow'))
    r(5, 1, 2, 4, sub)
    r(3, -1, 2, 3, main)
    r(7, -2, 2, 6, main)
    r(8, -2, 1, 2, sub)
    r(10, 0, 2, 4, sub)
    r(11, -1, 2, 2, main)
  },
  snakes(r, { hair }) {
    for (const [x, y] of [
      [3, 0],
      [7, -1],
      [11, 0]
    ]) {
      r(x, y, 2, 1, hair)
      r(x, y + 1, 1, 3, dark(hair))
      r(x + 1, y, 1, 1, color('red'))
    }
    r(0, 6, 2, 1, hair)
    r(1, 7, 2, 1, dark(hair))
    r(0, 6, 1, 1, color('red'))
  },
  pin(r, { hair, sub }) {
    r(2, 1, 4, 3, hair)
    r(3, 1, 1, 1, pale(hair))
    r(0, 0, 2, 1, sub)
    r(6, 2, 2, 1, sub)
    r(0, 1, 1, 2, color('red'))
  },
  glasses(r) {
    const c = color('iron')
    for (const x of [6, 10]) {
      r(x, 7, 3, 1, c)
      r(x, 10, 3, 1, c)
      r(x, 8, 1, 2, white)
      r(x + 2, 8, 1, 2, white)
    }
    r(9, 8, 1, 1, c)
    r(5, 8, 1, 1, c)
  },
  wings(r, { sub }) {
    r(6, 0, 1, 2, color('yellow'))
    r(5, -1, 1, 1, color('yellow'))
    r(10, 0, 1, 2, color('yellow'))
    r(11, -1, 1, 1, color('yellow'))
    r(0, 10, 3, 3, sub)
    r(-1, 9, 2, 2, sub)
    r(1, 13, 3, 2, dark(sub))
  },
  oni(r) {
    const c = color('yellow')
    r(5, 1, 2, 2, c)
    r(5, 0, 1, 1, c)
    r(10, 1, 2, 2, c)
    r(11, 0, 1, 1, c)
    r(12, 11, 1, 1, white)
  },
  ears(r, { hair }) {
    for (const x of [3, 10]) {
      r(x, 1, 3, 2, hair)
      r(x + 1, 0, 1, 1, hair)
      r(x + 1, 2, 1, 1, color('pink'))
    }
  },
  helmGold(r, { main }) {
    const c = color('yellow')
    cap(r, main, 5)
    r(3, 5, 10, 1, dark(main))
    r(2, 5, 2, 4, main)
    r(6, 1, 2, 2, c)
    r(9, 1, 2, 2, c)
    r(5, -1, 1, 2, c)
    r(11, -1, 1, 2, c)
    r(8, 2, 1, 2, c)
  }
} satisfies Record<string, Paint>

// ---- Gear -------------------------------------------------------------------

type Gear = {
  /** The top-left corner of the picture. */
  at: readonly [number, number]
  rows: readonly string[]
  /** Gear held out on a pole, which needs a longer arm. */
  pole?: boolean
  /** Shown in the near hand, behind the body. */
  near?: { at: readonly [number, number]; rows: readonly string[] }
}

const pole = (rows: readonly string[], at: readonly [number, number]): Gear => ({
  at,
  rows,
  pole: true
})
const shaft = (top: readonly string[], x: number, length: number) => [
  ...top,
  ...Array.from({ length }, () => `${' '.repeat(x)}w`)
]

// s d h: steel, its shade, its shine. g G: gold. w W: wood. m M u U: the wearer's colors.
const gears = {
  none: { at: [0, 0], rows: [] },
  sword: {
    at: [11, 4],
    rows: ['       hs', '      hsd', '     hsd', '    hsd', '   hsd', ' ghsd', ' ggd', '  gg', ' G']
  },
  twin: {
    at: [11, 6],
    rows: ['      hs', '     hsd', '    hsd', '  ghsd', '  gd', '   g', ' G'],
    near: { at: [-2, 8], rows: ['sh', 'dsh', ' dsh', '  dsg', '   g'] }
  },
  greatsword: {
    at: [11, -2],
    rows: [
      '       hhs',
      '      hhss',
      '      hssd',
      '     hhssd',
      '     hssd',
      '    hhssd',
      '    hssd',
      '   hhssd',
      '   hssd',
      '   hssd',
      ' gghsd',
      '  gggg',
      '   w gg',
      '  w'
    ]
  },
  katana: {
    at: [11, 2],
    rows: [
      '        h',
      '       hs',
      '       hs',
      '      hs',
      '      hs',
      '     hs',
      '    hs',
      '   hs',
      '  gs',
      ' ugg',
      ' u',
      'u'
    ]
  },
  rapier: {
    at: [11, 3],
    rows: [
      '        h',
      '       hh',
      '       h',
      '      hh',
      '     hh',
      '     h',
      '    hh',
      '  ghh',
      ' ggg',
      '  gg'
    ]
  },
  cutlass: {
    at: [11, 5],
    rows: ['     hh', '    hssh', '     hss', '     hsd', '    hsd', '  ghsd', '  gsd', '  gg']
  },
  dagger: { at: [11, 8], rows: ['     h', '    hs', '  ghd', '  gg', ' W g'] },
  fists: {
    at: [11, 11],
    rows: [' mmm', 'mmmM', 'mmMM'],
    near: { at: [1, 12], rows: ['mmm', 'mmM', ' MM'] }
  },
  spear: pole(shaft(['  h', ' hs', ' hsd', ' hsd', '  g', ' ggG'], 2, 12), [12, -2]),
  lance: pole(
    shaft(['  h', '  h', ' hs', ' hs', ' hsd', 'hhsd', 'hhsd', 'hssdd', ' ggg'], 2, 9),
    [12, -2]
  ),
  axe: pole(shaft(['  W hs', '  Whssh', '  Wsssh', '  Wsssh', '  W dsd', '  W'], 2, 9), [12, 1]),
  greataxe: pole(
    shaft(['sh W hs', 'hssWssh', 'hssWsssh', 'hssWsssh', 'sssWssd', ' d W dd'], 3, 12),
    [11, -2]
  ),
  bow: pole(
    ['ww', 'hWw', 'h Ww', 'h  w', 'h  ww', 'hsssshs', 'h  ww', 'h  w', 'h Ww', 'hWw', 'ww'],
    [13, 4]
  ),
  shield: {
    at: [10, 8],
    rows: ['ssssssss', 'smmggmMs', 'smmggmMs', 'sggggggs', 'smmggmMs', ' smggMs', '  sggs', '   ss']
  },
  tower: {
    at: [10, 5],
    rows: [
      ' ssssss',
      'smmmmmMd',
      'smmmmmMd',
      'smmggmMd',
      'smggggMd',
      'smggggMd',
      'smmggmMd',
      'smmmmmMd',
      'smmmmmMd',
      'smmmmmMd',
      ' dddddd'
    ]
  },
  flail: {
    at: [11, 6],
    rows: [
      '     WW',
      '    W  d',
      '    W  d',
      '   W  hss',
      '   W hsssd',
      '  W  sssdd',
      '  W  ssddd',
      ' W    ddd'
    ]
  },
  boomerang: { at: [12, 7], rows: ['uuuuu', 'uuuuuu', '   UUu', '    Uu', '    Uu', '    UU'] },
  gun: { at: [11, 10], rows: [' sssssssss', 'ddddddddddd', 'WWwd', 'Ww d', 'W'] },
  staff: pole(shaft(['  uuu', ' uhuuU', ' uuuuU', '  uUU', ' g g', '  w'], 2, 12), [12, -2]),
  wand: {
    at: [12, 5],
    rows: ['     y', '    yyy', '   yyhyy', '    yyy', '   w y', '  w', ' w', 'w']
  },
  torch: {
    at: [12, 3],
    rows: [
      '    f',
      '   ff',
      '   fyf',
      '  ffyf',
      '  fyyf',
      '   ff',
      '   WW',
      '   ww',
      '  ww',
      '  w',
      ' w'
    ]
  },
  orb: { at: [12, 8], rows: [' uuu', 'uhhuu', 'uhuuU', 'uuuUU', ' UUU'] },
  book: { at: [11, 9], rows: ['mm   mm', 'mhhmhhm', 'mhhmhhm', 'mhhmhhM', 'mhhmhhM', ' MM MM'] },
  jar: { at: [11, 8], rows: [' WWW', ' uuU', 'uuuuU', 'uhuuU', 'uuuuU', 'uuuUU', ' UUU'] },
  flask: { at: [11, 7], rows: ['  WW', '  hh', '  hh', ' huuh', 'huhuuh', 'huuuUh', ' hhhh'] },
  fan: {
    at: [11, 6],
    rows: ['   uuu', ' uummuuu', ' mmuummuu', '  uummuum', '   mmuum', '    wum', '   w', '  w']
  },
  feathers: {
    at: [11, 4],
    rows: [
      '  h h h',
      ' uhuhuhu',
      ' uhuhuhu',
      ' uhuhuhu',
      '  uhuhu',
      '   UhU',
      '    g',
      '    w',
      '   w'
    ]
  },
  hammer: pole(shaft([' sssssss', 'hhssssdd', 'hhssssdd', ' sssdddd'], 3, 10), [11, 2]),
  pickaxe: pole(
    shaft(['    W', '  hhshss', ' hssWddds', ' d  w   ds', '    w    d'], 4, 9),
    [10, 1]
  ),
  flute: {
    at: [11, 9],
    rows: ['gg', ' ghg', '  gWgg', '    ghWg', '      ghWg', '        gG']
  },
  wrench: {
    at: [11, 5],
    rows: [
      '     h  s',
      '    hs  s',
      '    hsssd',
      '     ssd',
      '    hsd',
      '   hsd',
      '  hsd',
      '  sd',
      ' d'
    ]
  },
  snake: {
    at: [11, 5],
    rows: [
      '   lll',
      '   lklll r',
      '   llllr',
      '   lL',
      '   llL',
      '    llL',
      '     lL',
      '   llL',
      ' lllL'
    ]
  },
  bomb: {
    at: [12, 6],
    rows: ['    fy', '    Wf', '   W', '  kkk', ' khhkk', ' khkkk', ' kkkkk', '  kkk']
  },
  clock: {
    at: [11, 7],
    rows: ['   gg', '  gggg', ' ghhhhg', 'ghhkhhG', 'ghhkkhG', 'ghhhhhG', ' ghhhG', '  GGG']
  },
  cane: pole(['  www', ' w', ' w', ' w', ' w', ' w', ' w', ' w', ' w', ' w'], [13, 6]),
  ladle: {
    at: [11, 4],
    rows: [
      '     sss',
      '    hsssd',
      '    hssdd',
      '    sddd',
      '    s',
      '   s',
      '   s',
      '  s',
      '  s',
      ' s'
    ]
  },
  lantern: {
    at: [12, 5],
    rows: [
      '  WWWW',
      ' w  W',
      'w   k',
      '   kkk',
      '  yyyyy',
      '  yhhyy',
      '  yhhyy',
      '  yyyyy',
      '   kkk'
    ]
  },
  whip: {
    at: [11, 6],
    rows: [
      '     WWW',
      '    W   W',
      '        W',
      '      WW',
      '     W',
      '     W',
      '  w   WW',
      ' w WWWW',
      'wWW'
    ]
  },
  needle: {
    at: [12, 6],
    rows: [
      '  h',
      '  h   h',
      ' hs   h',
      ' h   hs',
      ' h  hs  h',
      'hs hs hhs',
      'h hs hs',
      'hhshhs',
      ' hhs'
    ]
  },
  scythe: pole(
    [
      '  hhhhhh',
      ' hssssssW',
      'hsd   ddW',
      'sd      W',
      'd       W',
      ...Array.from({ length: 13 }, () => '        W')
    ],
    [7, -3]
  ),
  goblet: { at: [12, 9], rows: ['h   h', 'hrrrh', 'hrrrh', ' hrh', '  h', ' hhh'] },
  lute: {
    at: [10, 7],
    rows: ['       WW', '      wWW', '     w', '  www', ' wwwww', 'wwkkwW', 'wwkkwW', ' wwwW']
  },
  flag: pole(
    shaft(['  g', '  wmmmmm', '  wmmmmmm', '  wmggmmM', '  wmggmmM', '  wmmmmM', '  wMMMM'], 2, 11),
    [12, -3]
  ),
  drum: {
    at: [9, 9],
    rows: ['      w', '  hhhhwh', ' hhhhhhhh', ' ghhhhhhg', ' mmgmmgmM', ' mgmmgmMM', '  mmmmMM']
  },
  falcon: {
    at: [11, 5],
    rows: ['   ooo', '   okoy', '   ooo', '  Wwoo', ' WWwwo', ' WWwo', 'WWw', 'W gg', '  mm']
  },
  crow: {
    at: [11, 5],
    rows: ['   uuu', '   uhuy', '   uuu', '  UUuu', ' UUUuu', ' UUUu', 'UUU', 'U gg', '  mm']
  },
  key: {
    at: [11, 4],
    rows: [
      '     ggg',
      '    gg gg',
      '    g   g',
      '    gg gg',
      '     ggG',
      '    gG',
      '   gG',
      ' ggG',
      ' GgG',
      '  G'
    ]
  },
  cards: {
    at: [11, 6],
    rows: ['    hhh', ' hhhhrrh', ' hrrhrrh', 'hhrrhhhh', 'hkkhhhkk', 'hkkh hkk', 'hhhh  h']
  },
  talisman: { at: [12, 6], rows: [' hhhh', ' hrrh', ' hhrh', ' hrrh', ' hrhh', ' hrrh', ' hhhh'] },
  mirror: {
    at: [11, 4],
    rows: [
      '   ggg',
      '  gcchg',
      ' gcchccG',
      ' gchcccG',
      ' gcccccG',
      '  gcccG',
      '   GGG',
      '   g',
      '  g'
    ]
  },
  doll: {
    at: [12, 4],
    rows: ['WWWWW', 'h   h', 'h   h', ' hhh', ' hhh', ' khk', ' mmm', 'mmmmM', ' m m']
  },
  bell: { at: [12, 7], rows: ['  w', '  g', ' ggg', ' hgG', ' hgG', 'hgggG', 'GGGGG', '  g'] },
  pendulum: { at: [12, 11], rows: ['h', ' h', '  h', '  gg', ' ghgG', '  GG'] },
  cauldron: {
    at: [10, 6],
    rows: [
      '   l',
      '     l',
      '  l l',
      ' llllll',
      'kkkkkkkk',
      ' kddkkk',
      ' kdkkkk',
      ' kkkkkk',
      '  k  k'
    ]
  },
  club: {
    at: [11, 1],
    rows: [
      '     ddkd',
      '    dhdddd',
      '    dddhdk',
      '    hdddkd',
      '    ddhdd',
      '   ddddk',
      '   dhdd',
      '   ddk',
      '  wkk',
      '  ww',
      ' ww',
      ' W'
    ]
  }
} satisfies Record<string, Gear>

// ---- Everyone ---------------------------------------------------------------

export type Look = {
  hair: Hair
  hat: keyof typeof hats
  gear: keyof typeof gears
  body: keyof typeof bodies
  /** Hair, main and second color. */
  colors: readonly [Color, Color, Color]
  /** From fair to dark. */
  skin: number
}

/** Reads "hair hat gear body hair-color main second skin", as the cast writes it. */
export function readLook(text: string): Look {
  const [hair, hat, gear, body, first, main, sub, skin] = text.split(' ')
  return { hair, hat, gear, body, colors: [first, main, sub], skin: Number(skin) } as Look
}

export function paintUnit(unit: Pick<Unit, 'look'>) {
  const look = readLook(unit.look)
  const [hair, main, sub] = look.colors.map(color)
  const ink: Ink = { hair, main, sub, skin: skins[look.skin] }
  const p = new Pixels(UNIT_WIDTH, UNIT_HEIGHT)
  const pen: Pen = (x, y, w, h, c) => p.rect(x + LEFT, y + TOP, w, h, c)
  const gear: Gear = gears[look.gear]
  const keys: Record<string, Rgb> = {
    s: color('steel'),
    d: color('iron'),
    h: white,
    g: color('yellow'),
    G: dark(color('yellow')),
    w: color('chestnut'),
    W: color('brown'),
    k: rgb('4a4458'),
    r: color('red'),
    m: main,
    M: dark(main),
    u: sub,
    U: dark(sub),
    l: color('green'),
    L: color('moss'),
    f: color('orange'),
    y: rgb('ffdf5f'),
    c: rgb('a8e6f5'),
    o: color('ivory')
  }
  /** Gear has an outline of its own, so it stays readable in front of the body. */
  const hold = ([x, y]: readonly [number, number], rows: readonly string[]) => {
    const item = new Pixels(UNIT_WIDTH, UNIT_HEIGHT)
    item.stamp(x + LEFT, y + TOP, rows, keys)
    p.over(item.outline(outlineInk))
  }

  manes[look.hair](pen, ink)
  bodies[look.body](pen, ink)
  head(pen, look.hair, ink)
  hats[look.hat](pen, ink)
  p.outline(outlineInk)
  if (gear.near) hold(gear.near.at, gear.near.rows)
  if (gear.rows.length) hold(gear.at, gear.rows)
  if (look.gear !== 'fists') {
    const sleeve = dark(look.body === 'bare' ? ink.skin : look.body === 'apron' ? sub : main)
    if (gear.pole) {
      pen(11, 13, 2, 1, sleeve)
      pen(13, 13, 1, 1, ink.skin)
    } else pen(11, 13, 1, 1, ink.skin)
  }
  return p
}

/** The part of the art to keep where only the head fits: from the top of the hat, or of the
 * head itself, down to the shoulders. What stands beside the head does not count. */
export const FACE_SIZE = 16
export function faceCorner(art: Pixels) {
  let y = 0
  while (y < UNIT_HEIGHT - FACE_SIZE) {
    let wide = 0
    for (let x = LEFT + 2; x <= LEFT + 13; x++) if (art.filled(x, y + 1)) wide++
    if (wide > 2) break
    y++
  }
  return { x: LEFT - 1, y }
}
