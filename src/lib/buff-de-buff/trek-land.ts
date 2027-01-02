import { Pixels, type Rgb, rgb } from './pixels.ts'
import { randomFrom } from './random.ts'
import { ACTS, BANK, LEGS, landOf, trekMap } from './trek.ts'

// The land under the map of a run, one piece for every act. Each leads from one place of the story
// into the next, with a river in between. Everything follows from the seed, as the map does.

/** A point of the map: how far along the way of its act, and how far across it, both from 0 to 1.
 * The way climbs on an upright screen and leads to the right on a wide one. */
export type Point = { along: number; across: number }

/** Where the party sets out into an act. */
export const CAMP: Point = { along: 0, across: 0.5 }

/** The river takes half a step more, so that nobody stands in it, and so does the boss, who is larger
 * than the others. */
const FORD = 0.5
const LAIR = 0.5
export const STEPS = LEGS + FORD + LAIR
const STEP = 1 / STEPS
const stepsTo = (leg: number) => leg + 1 + (leg < BANK ? 0 : FORD) + (leg < LEGS - 1 ? 0 : LAIR)
/** How far along the way the river runs. */
export const RIVER = (BANK + (1 + FORD) / 2) * STEP

/** How far apart the lanes of a row lie, and how much further along the way each is than the one
 * beside it, in steps. Without that, the map would look like a table. */
const APART = 0.19
const LEAN = 0.15

/** Where someone waits. The lanes of a row spread over the land, and all rows of an act lean alike, so
 * that they never meet. The boss stands where the ways end. */
export function spotAt(seed: number, row: number, lane: number): Point {
  const leg = row % LEGS
  if (leg === LEGS - 1) return { along: stepsTo(leg) * STEP, across: 0.5 }
  const side = lane - (trekMap(seed)[row].length - 1) / 2
  const lead = randomFrom(seed ^ 0x5bd1e995)() < 0.5 ? -1 : 1
  const own = randomFrom(seed ^ Math.imul(row * 5 + lane + 1, 0x9e3779b1))
  return {
    along: (stepsTo(leg) + side * lead * LEAN + (own() - 0.5) * 0.06) * STEP,
    across: 0.5 + side * APART + (own() - 0.5) * 0.01
  }
}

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

/** Where someone is who has gone a share of a road, from 0 to 1. */
export function pointOn(curves: readonly Curve[], share: number): Point {
  const gone = share * curves.length
  const turn = Math.min(Math.floor(gone), curves.length - 1)
  const [a, b, c, d] = curves[turn]
  const t = gone - turn
  const s = 1 - t
  const [e, f, g, h] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
  return {
    along: a.along * e + b.along * f + c.along * g + d.along * h,
    across: a.across * e + b.across * f + c.across * g + d.across * h
  }
}

/** The river is crossed straight, on a bridge for every road. */
function road(seed: number, row: number, lane: number, to: number): Curve[] {
  const [from, end] = [spotAt(seed, row, lane), spotAt(seed, row + 1, to)]
  if (row % LEGS !== BANK - 1) return [bend(from, end)]
  const bridge = { along: RIVER, across: (from.across + end.across) / 2 }
  return [bend(from, bridge), bend(bridge, end)]
}

/** Every road of an act. The first ones lead out of the camp, in the place of the row before. */
export function roads(seed: number, act: number) {
  const start = act * LEGS
  const map = trekMap(seed).slice(start, start + LEGS - 1)
  const ways = map.flatMap((spots, leg) =>
    spots.flatMap(({ exits }, lane) =>
      exits.map((to) => {
        const row = start + leg
        return { row, lane, to, curves: road(seed, row, lane, to) }
      })
    )
  )
  const out = map[0].map((_, to) => ({
    row: start - 1,
    lane: 0,
    to,
    curves: [bend(CAMP, spotAt(seed, start, to))]
  }))
  return [...out, ...ways]
}

/** The room of the picture, in its own pixels, and the part of it that the map is laid out in. */
export type Sheet = {
  width: number
  height: number
  plot: { x: number; y: number; width: number; height: number }
  upright: boolean
  /** The size of a spot on the map. The land is kept clear around it. */
  token: number
}

type Land = {
  /** From the shade to the light. */
  ground: readonly Rgb[]
  /** The one at its far end: its bed and its light. */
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

export function paintLand(seed: number, act: number, sheet: Sheet) {
  const { width, height, plot, upright, token } = sheet
  const land = new Pixels(width, height)
  const own = seed ^ Math.imul(act + 1, 0x2545f491)
  const random = randomFrom(own)
  const rough = noise(own)
  const start = act * LEGS
  const [near, far] = [start, start + BANK].map((row) => lands[landOf(row)])
  const place = ({ along, across }: Point) =>
    upright
      ? { x: plot.x + across * plot.width, y: plot.y + (1 - along) * plot.height }
      : { x: plot.x + along * plot.width, y: plot.y + across * plot.height }
  const length = upright ? plot.height : plot.width
  /** How far along the way a pixel is, in pixels. */
  const reach = (x: number, y: number) => (upright ? plot.y + plot.height - y : x - plot.x)
  /** The river winds, and the lands follow it. */
  const winding = (x: number, y: number) => {
    const across = upright ? x : y
    return (rough(across / 17, 40) - 0.5) * 10 + (rough(across / 6, 80) - 0.5) * 4
  }

  function trace(curve: Curve) {
    const [from, to] = [place(curve[0]), place(curve[3])]
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 1.5)
    return Array.from({ length: steps + 1 }, (_, i) => {
      const { x, y } = place(pointOn([curve], i / steps))
      return { x: Math.round(x), y: Math.round(y) }
    })
  }

  // What has to stay open: the roads, the spots with their spikes, the camp and the fortress.
  const open = new Uint8Array(width * height)
  const clear = (left: number, top: number, right: number, bottom: number) => {
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(height - 1, bottom); y++)
      open.fill(
        1,
        y * width + Math.max(0, Math.floor(left)),
        y * width + Math.min(width, right + 1)
      )
  }
  const ways = roads(seed, act)
  for (const { x, y } of ways.flatMap(({ curves }) => curves.flatMap(trace)))
    clear(x - 3, y - 2, x + 3, y + 3)
  for (const { to, row } of ways) {
    const { x, y } = place(spotAt(seed, row + 1, to))
    clear(x - token * 0.8, y - token * 0.8, x + token * 0.8, y + token * 0.8)
  }

  const bed = RIVER * length
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const way = reach(x, y) - winding(x, y)
      const river = Math.abs(way - bed)
      const slope = rough(x / 13, y / 9) - rough((x + 3) / 13, (y + 3) / 9)
      const lit = 1.1 + slope * 5 + rough(x / 4, y / 3) * 0.5 + ((x + y) % 2 ? 0.16 : -0.16)
      const { ground } = way > bed ? far : near
      if (river >= 4) {
        land.set(x, y, ground[Math.max(0, Math.min(3, Math.floor(lit)))])
        continue
      }
      const [deep, bright] = near.river ?? ground
      const drift = upright ? x + (y % 3) * 3 : y + (x % 3) * 3
      land.set(x, y, river > 3 ? ground[0] : river < 1.6 && drift % 9 < 4 ? bright : deep)
      open[y * width + x] = 1
    }

  // A bridge wherever a road meets the river, straight across.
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
  // Only the last act ends at the fortress. Before that the boss stands in the open.
  const marks = [
    { thing: camp, along: 0, below: 5 },
    { thing: fortress, along: 1, below: upright ? 2 : 10 }
  ]
  for (const { thing, along, below } of marks.slice(0, act === ACTS - 1 ? 2 : 1)) {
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
      const { crowd, grows } = way > bed ? far : near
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
