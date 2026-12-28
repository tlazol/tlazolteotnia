import { Pixels, type Rgb, rgb } from './pixels.ts'
import { randomFrom } from './random.ts'
import { BATTLES, RELIC_EVERY, trekMap } from './trek.ts'

// The land under the map of a run. It climbs through the places of the story, three battles each,
// and a river lies wherever a relic waits. Everything follows from the seed, as the map does.

/** A point of the map: how far along the way, and how far across it, both from 0 to 1. The way
 * climbs on an upright screen and leads to the right on a wide one. */
export type Point = { along: number; across: number }

/** Where the party sets out. */
export const CAMP: Point = { along: 0, across: 0.5 }

/** Every river takes half a step more, so that no enemy stands in it. */
const FORD = 0.5
const FORDS = Math.floor((BATTLES - 1) / RELIC_EVERY)
const STEP = 1 / (BATTLES + FORDS * FORD)
const stepsTo = (row: number) => row + 1 + Math.floor(row / RELIC_EVERY) * FORD

/** How far along the way the rivers run, each after a third battle. */
const fords = Array.from(
  { length: FORDS },
  (_, i) => ((i + 1) * RELIC_EVERY + i * FORD + (1 + FORD) / 2) * STEP
)

/** Where an enemy waits. The two lanes wander side by side, so that their names never meet. */
export function spotAt(seed: number, row: number, lane: number): Point {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const [start, turn, lead] = [random() * 7, 0.75 + random() * 0.5, random() < 0.5 ? -1 : 1]
  const own = randomFrom(seed ^ Math.imul(row * 2 + lane + 1, 0x9e3779b1))
  const last = row === BATTLES - 1
  const side = lane ? 1 : -1
  return {
    along:
      stepsTo(row) * STEP + (last ? 0 : side * lead * 0.13 * STEP) + (own() - 0.5) * 0.1 * STEP,
    across:
      0.5 + side * 0.235 + (last ? 0 : Math.sin(start + row * turn) * 0.085) + (own() - 0.5) * 0.05
  }
}

/** Where the map tells of the relic at each river: on the side that the lanes lean away from. */
export const relicSpots = (seed: number): Point[] =>
  fords.map((along, i) => {
    const row = (i + 1) * RELIC_EVERY
    const banks = [row - 1, row].flatMap((near) => [0, 1].map((lane) => spotAt(seed, near, lane)))
    const lean = banks.reduce((sum, { across }) => sum + across - 0.5, 0)
    return { along, across: lean > 0 ? 0.04 : 0.96 }
  })

type Curve = readonly [Point, Point, Point, Point]

/** It leaves along the way and arrives along it, with the turn in between. */
function bend(from: Point, to: Point): Curve {
  const half = (to.along - from.along) * 0.5
  return [
    from,
    { along: from.along + half, across: from.across },
    { along: to.along - half, across: to.across },
    to
  ]
}

/** A river is crossed straight. The two roads that change lanes share a bridge: whoever could turn
 * there may take any of the four anyway. */
function road(seed: number, row: number, lane: number, to: number): Curve[] {
  const [from, end] = [spotAt(seed, row, lane), spotAt(seed, row + 1, to)]
  const along = fords.find((ford) => from.along < ford && ford < end.along)
  if (along === undefined) return [bend(from, end)]
  const lanes = lane === to ? [lane] : [0, 1]
  const banks = lanes.flatMap((side) => [spotAt(seed, row, side), spotAt(seed, row + 1, side)])
  const across = banks.reduce((sum, spot) => sum + spot.across, 0) / banks.length
  const bridge = { along, across }
  return [bend(from, bridge), bend(bridge, end)]
}

/** Every road of the run. The first two lead out of the camp, from a row of their own. */
export function roads(seed: number) {
  const ways = trekMap(seed).flatMap((spots, row) =>
    spots.flatMap(({ exits }, lane) =>
      exits.map((to) => ({
        row,
        lane,
        to,
        curves: road(seed, row, lane, to)
      }))
    )
  )
  const out = [0, 1].map((to) => ({
    row: -1,
    lane: 0,
    to,
    curves: [bend(CAMP, spotAt(seed, 0, to))]
  }))
  return [...out, ...ways]
}

/** The room of the picture, in its own pixels, and the part of it that the map is laid out in. */
export type Sheet = {
  width: number
  height: number
  plot: { x: number; y: number; width: number; height: number }
  upright: boolean
  /** The size of an enemy on the map. The land is kept clear around it. */
  token: number
}

type Land = {
  /** From the shade to the light. */
  ground: readonly Rgb[]
  /** The one that ends it: its bed and its light. */
  river?: readonly [Rgb, Rgb]
  /** How likely something stands on a patch, and what. */
  crowd: number
  grows: readonly (readonly [chance: number, thing: Thing])[]
}
/** It stands on the middle of its foot, as wide as twice its half. */
type Thing = {
  half: number
  tall: number
  draw: (land: Pixels, x: number, y: number, random: () => number) => void
}

const tones = (...hex: string[]) => hex.map(rgb)
const paint = (rows: readonly string[], colors: Record<string, string>): Thing => {
  const inks = Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, rgb(hex)]))
  const [half, tall] = [Math.floor(rows[0].length / 2), rows.length]
  return { half, tall, draw: (land, x, y) => land.stamp(x - half, y - tall, rows, inks) }
}

/** A mountain with its lit side to the left. */
function peak(low: number, ...hex: [dark: string, mid: string, lit: string, cap: string]): Thing {
  const [dark, mid, lit, cap] = tones(...hex)
  return {
    half: Math.round(low * 0.9),
    tall: Math.round(low * 1.3),
    draw(land, x, y, random) {
      const tall = low + Math.floor(random() * low * 0.7)
      let ridge = 0
      for (let j = 0; j < tall; j++) {
        if (random() < 0.45) ridge += random() < 0.5 ? -1 : 1
        const half = Math.round(j * 0.72 + random() * 0.8)
        for (let i = -half; i <= half; i++) {
          const far = i < ridge - half * 0.55 || (i >= ridge && (i + j) % 3 !== 0)
          const side = i < ridge ? lit : dark
          const color = j < tall * 0.26 && i <= ridge ? cap : far && i <= half - 2 ? mid : side
          land.set(x + i, y - tall + j, color)
        }
      }
    }
  }
}

const deadTree = paint(
  [
    '  a   a  ',
    'a  a a  a',
    ' a a a a ',
    '  abaa   ',
    '   ba a  ',
    '    baa  ',
    '    b    ',
    '   bbb   '
  ],
  { a: '4a3d44', b: '382e36' }
)
const ruin = paint(
  [
    '  a        ',
    ' aba    a  ',
    ' abc   aba ',
    ' abbcaaabba',
    ' abkbbbbkbc',
    ' abkbbbbkbc',
    ' abbbbkbbbc',
    'aabbbbkbbbc'
  ],
  { a: '6b5c62', b: '42363f', c: '2a222b', k: '110d12' }
)
const chapel = paint(
  [
    '    a    ',
    '   aaa   ',
    '    a    ',
    '   aab   ',
    '  aabbc  ',
    '  abbbc  ',
    '  abkbc  ',
    '  abkbc  ',
    ' aabbbcc ',
    ' abbbbbc ',
    ' abbkbbc ',
    ' abbkbbc '
  ],
  { a: '7a686c', b: '483b44', c: '2b232c', k: 'b5482c' }
)
const tree = (a: string, b: string, c: string, d: string) =>
  paint(
    [
      '   a   ',
      '  aab  ',
      '  abb  ',
      ' aabbc ',
      ' abbbc ',
      'aabbbcc',
      ' bbccc ',
      '   d   ',
      '   d   '
    ],
    {
      a,
      b,
      c,
      d
    }
  )
const pine = tree('3f8a70', '235447', '153630', '1a1c1c')
const oldPine = tree('2d6a5a', '1b433b', '102a27', '1a1c1c')
const wisp = paint([' a ', 'aba', 'aba', ' a '], { a: '2f9a86', b: 'b8ffe8' })
const grave = paint([' aa ', 'aabc', 'abbc', 'abbc', 'abbc'], {
  a: '8d8590',
  b: '57505f',
  c: '312c39'
})
const cross = paint(['  a  ', '  a  ', 'aabbc', '  b  ', '  b  ', '  c  '], {
  a: '8d8590',
  b: '57505f',
  c: '312c39'
})
const tomb = paint(
  [
    '     a     ',
    '    aab    ',
    '  aaabbbc  ',
    ' aaabbbbcc ',
    'aaaaabbcccc',
    ' abkbkbkbc ',
    ' abkbkbkbc ',
    ' abkbkbkbc ',
    'aaabbbbbccc'
  ],
  { a: '8a7f86', b: '534a55', c: '2f2934', k: 'ffb347' }
)
const candle = paint([' a ', ' b ', ' c ', ' c ', 'ccc'], { a: 'fff0b0', b: 'ffa52e', c: '8a7c70' })
const banner = paint(['aaaa ', 'abbb ', 'abbbb', 'abbb ', 'a b  ', 'a    ', 'a    ', 'a    '], {
  a: '6a4a48',
  b: 'b3231a'
})
const ember = paint([' a ', 'aba', ' a '], { a: 'a02a14', b: 'ffb040' })
const camp = paint(
  [
    '       a             ',
    '      aab            ',
    '     aaabb           ',
    '    aaakbbb      f   ',
    '   aaakkkbbb    fgf  ',
    '  aaaakkkbbbb   fgf  ',
    ' aaaakkkkkbbbb fghgf ',
    'aaaaakkkkkbbbbb wwww '
  ],
  { a: 'e4dccb', b: '9d9288', k: '1a1218', f: 'ff4a22', g: 'ffa52e', h: 'fff0b0', w: '5a4038' }
)
const fortress = paint(
  [
    '                 r             ',
    '                 rrr           ',
    '                 rr            ',
    '                 a             ',
    '                aab            ',
    '               aaabb           ',
    '     r         aabbc           ',
    '     rr       aaabbbc       r  ',
    '     a         aabbc        rr ',
    '    aab        akbbc        a  ',
    '   aaabb       aabbc       aab ',
    '    abc   a a aaabbbc a a  aabb',
    '    akc   aaaaaakbbbbcccc  abc ',
    '    abc   abbbbbbbbbbbbbc  akc ',
    ' a aabcc aabbbkbbbbbkbbbcc abc ',
    ' aaaabccccabbbkbbbbbkbbbc aabcc',
    ' abbbbbbbbabbbbbbbbbbbbbccbbbbc',
    ' abkbbkbbbabbbbbkkkbbbbbccbkbbc',
    ' abkbbkbbbabbbbkkkkkbbbbccbkbbc',
    ' abbbbbbbbabbbbkkkkkbbbbccbbbbc',
    'aabbbbbbbbabbbbkkkkkbbbbccbbbcc'
  ],
  { a: '6e4a50', b: '3a2229', c: '20131a', k: 'ff6a2a', r: 'ff3b1d' }
)

/** 灰の城下, 亡霊の森, 地下墓所 and 竜の砦. */
const lands: readonly Land[] = [
  {
    ground: tones('151117', '1b161c', '221b21', '2c2328'),
    river: [rgb('16303c'), rgb('2f6276')],
    crowd: 0.34,
    grows: [
      [0.36, deadTree],
      [0.3, ruin],
      [0.08, chapel],
      [0.26, peak(9, '1b151c', '2e252d', '463a42', '6b5c62')]
    ]
  },
  {
    ground: tones('0b1616', '0f1d1c', '142624', '1b312d'),
    river: [rgb('16303c'), rgb('2f6276')],
    crowd: 0.78,
    grows: [
      [0.5, pine],
      [0.4, oldPine],
      [0.05, wisp],
      [0.05, deadTree]
    ]
  },
  {
    ground: tones('14121a', '1a1721', '221e29', '2c2733'),
    river: [rgb('b52c12'), rgb('ffa52e')],
    crowd: 0.42,
    grows: [
      [0.3, grave],
      [0.16, cross],
      [0.14, tomb],
      [0.12, candle],
      [0.28, peak(11, '1d1a26', '322d3d', '4d4659', '8d8590')]
    ]
  },
  {
    ground: tones('1a0c0f', '231013', '2f1517', '3f1b1a'),
    crowd: 0.5,
    grows: [
      [0.6, peak(13, '1c0d11', '331a1d', '532a2a', 'a8432c')],
      [0.2, ember],
      [0.2, banner]
    ]
  }
]

/** Smooth noise from 0 to 1. */
function noise(seed: number) {
  const at = (x: number, y: number) => {
    let n = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ seed
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d)
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39)
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296
  }
  const ease = (t: number) => t * t * (3 - 2 * t)
  return (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [ease(x - i), ease(y - j)]
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u
    return top * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
}

export function paintLand(seed: number, sheet: Sheet) {
  const { width, height, plot, upright, token } = sheet
  const land = new Pixels(width, height)
  const random = randomFrom(seed ^ 0x2545f491)
  const rough = noise(seed)
  const place = ({ along, across }: Point) =>
    upright
      ? { x: plot.x + across * plot.width, y: plot.y + (1 - along) * plot.height }
      : { x: plot.x + along * plot.width, y: plot.y + across * plot.height }
  const length = upright ? plot.height : plot.width
  /** How far along the way a pixel is, in pixels. */
  const reach = (x: number, y: number) => (upright ? plot.y + plot.height - y : x - plot.x)
  /** The rivers wind, and the lands follow them. */
  const winding = (x: number, y: number) => {
    const across = upright ? x : y
    return (rough(across / 17, 40) - 0.5) * 10 + (rough(across / 6, 80) - 0.5) * 4
  }

  function trace(curve: Curve) {
    const [a, b, c, d] = curve.map(place)
    const steps = Math.ceil(Math.hypot(d.x - a.x, d.y - a.y) * 1.5)
    return Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps
      const s = 1 - t
      const [e, f, g, h] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
      return {
        x: Math.round(a.x * e + b.x * f + c.x * g + d.x * h),
        y: Math.round(a.y * e + b.y * f + c.y * g + d.y * h)
      }
    })
  }

  // What has to stay open: the roads, the enemies with their names, the camp and the fortress.
  const open = new Uint8Array(width * height)
  const clear = (left: number, top: number, right: number, bottom: number) => {
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(height - 1, bottom); y++)
      open.fill(
        1,
        y * width + Math.max(0, Math.floor(left)),
        y * width + Math.min(width, right + 1)
      )
  }
  const ways = roads(seed)
  for (const { x, y } of ways.flatMap(({ curves }) => curves.flatMap(trace)))
    clear(x - 3, y - 2, x + 3, y + 3)
  for (let row = 0; row < BATTLES; row++)
    for (const lane of [0, 1]) {
      const { x, y } = place(spotAt(seed, row, lane))
      clear(x - token * 0.9, y - token * 0.6, x + token * 0.9, y + token)
    }

  const beds = fords.map((along) => along * length)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const way = reach(x, y) - winding(x, y)
      const here = beds.filter((bed) => way > bed).length
      const river = beds.findIndex((bed) => Math.abs(way - bed) < 4)
      const slope = rough(x / 13, y / 9) - rough((x + 3) / 13, (y + 3) / 9)
      const lit = 1.1 + slope * 5 + rough(x / 4, y / 3) * 0.5 + ((x + y) % 2 ? 0.16 : -0.16)
      const { ground } = lands[here]
      if (river < 0) {
        land.set(x, y, ground[Math.max(0, Math.min(3, Math.floor(lit)))])
        continue
      }
      const off = Math.abs(way - beds[river])
      const [deep, bright] = lands[river].river ?? ground
      const drift = upright ? x + (y % 3) * 3 : y + (x % 3) * 3
      land.set(x, y, off > 3 ? ground[0] : off < 1.6 && drift % 9 < 4 ? bright : deep)
      open[y * width + x] = 1
    }

  // A bridge wherever a road meets a river, straight across.
  const [plank, gap] = tones('8a7466', '3a2d2c')
  for (const { curves } of ways) {
    if (curves.length === 1) continue
    const { x, y } = place(curves[1][0])
    const [left, top] = [Math.round(x), Math.round(y)]
    const drift = Math.round(winding(left, top))
    for (let i = -4; i <= 4; i++) {
      const wood = i % 2 ? gap : plank
      if (upright) land.rect(left - 3, top - drift + i, 7, 1, wood)
      else land.rect(left + drift + i, top - 3, 1, 7, wood)
    }
  }

  // From the far end to the near one, so that whatever is in front covers what is behind.
  const things: { x: number; y: number; thing: Thing }[] = []
  function put(thing: Thing, x: number, y: number) {
    const { half, tall } = thing
    for (let j = Math.max(0, y - tall); j <= Math.min(height - 1, y); j++)
      for (let i = Math.max(0, x - half); i <= Math.min(width - 1, x + half); i++)
        if (open[j * width + i]) return
    things.push({ x, y, thing })
  }
  for (const [thing, along, below] of [
    [fortress, 1, upright ? 2 : 10],
    [camp, 0, 5]
  ] as const) {
    const spot = place({ along, across: 0.5 })
    const [x, y] = [Math.round(spot.x), Math.round(spot.y + below)]
    things.push({ x, y, thing })
    clear(x - thing.half, y - thing.tall, x + thing.half, y + 2)
  }
  const [cellX, cellY] = [8, 6]
  for (let cy = 0; cy < height + 12; cy += cellY)
    for (let cx = 0; cx < width + cellX; cx += cellX) {
      const x = Math.round(cx + random() * cellX)
      const y = Math.round(cy + random() * cellY)
      const [lot, luck] = [random(), random()]
      const way = reach(x, y) - winding(x, y)
      const { crowd, grows } = lands[beds.filter((bed) => way > bed).length]
      // They gather in some places and leave others bare.
      if (lot > crowd * (0.35 + rough(x / 19 + 9, y / 15 + 9) * 1.3)) continue
      let sum = 0
      const found = grows.find(([chance]) => {
        sum += chance
        return luck < sum
      })
      if (found) put(found[1], x, y)
    }
  things.sort((a, b) => a.y - b.y)
  for (const { x, y, thing } of things) thing.draw(land, x, y, random)
  return land
}
