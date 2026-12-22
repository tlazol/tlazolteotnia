import {
  add,
  cells,
  clamp,
  cone,
  ellipsoid,
  type Field,
  type Figure,
  fbm,
  lathe,
  type Material,
  mul,
  noise,
  ramp,
  smooth,
  sub,
  tube,
  union,
  unit,
  type V3
} from './sculpt.ts'

// ---- Surfaces ----------------------------------------------------------------------

type Tone = Parameters<typeof ramp>[2]
const blotch =
  (size: number, amount: number, seed = 0): Field =>
  (x, y, z) =>
    (fbm(x / size + seed, y / size, z / size) - 0.5) * amount

/** Living skin with pores and mottling. */
export const skin = (hue: number, chroma: number, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.16, high: 0.9, turn: 0.5, ...tone }),
  gloss: 0.3,
  bump: (x, y, z) =>
    smooth(0.42, 0.1, cells(x * 0.22, y * 0.22, z * 0.22)[0]) * 0.9 +
    fbm(x * 0.12, y * 0.12, z * 0.12) * 2.2,
  paint: blotch(12, 0.28, 7)
})
/** Overlapping scales about `size` pixels across. */
export const scales = (hue: number, chroma: number, size = 5, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.14, high: 0.92, turn: 0.55, ...tone }),
  gloss: 0.45,
  bump: (x, y, z) => {
    const [a, b] = cells(x / size, (y / size) * 0.85, z / size)
    return Math.min(b - a, 0.5) * size * 0.5
  },
  paint: (x, y, z) => {
    const [a, b] = cells(x / size, (y / size) * 0.85, z / size)
    return smooth(0.16, 0, b - a) * -0.16 + (fbm(x * 0.05, y * 0.05, z * 0.05) - 0.5) * 0.25
  }
})
/** Strands or grain that run along y, unless `along` says otherwise. */
export const strands = (
  hue: number,
  chroma: number,
  tone: Tone = {},
  { width = 1.2, long = 5, depth = 2.2, along = 'y' as 'x' | 'y' | 'z' } = {}
): Material => {
  const at = (x: number, y: number, z: number, w: number, l: number) =>
    noise(x / (along === 'x' ? l : w), y / (along === 'y' ? l : w), z / (along === 'z' ? l : w))
  return {
    ramp: ramp(hue, chroma, { low: 0.12, high: 0.84, ...tone }),
    bump: (x, y, z) => at(x, y, z, width, long) * depth,
    paint: (x, y, z) => (at(x + 9, y, z, width, long * 1.4) - 0.5) * 0.38
  }
}
export const cloth = (hue: number, chroma: number, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.11, high: 0.86, ...tone }),
  paint: blotch(16, 0.12, 3),
  bump: (x, y, z) => fbm(x * 0.2, y * 0.05, z * 0.2) * 2.4
})
export const metal = (hue = 262, chroma = 0.03, shine = 0.65, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.12, high: 0.96, ...tone }),
  metal: shine,
  gloss: 0.7,
  bump: (x, y, z) => fbm(x * 0.35, y * 0.35, z * 0.35) * 0.35,
  paint: blotch(9, 0.16, 5)
})
export const goldLeaf = (shine = 0.6) => metal(82, 0.13, shine, { low: 0.17, dark: 20, light: 100 })
export const stone = (hue: number, chroma: number, size = 13, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.15, high: 0.88, ...tone }),
  bump: (x, y, z) => {
    const [a, b] = cells(x / size, y / size, z / size)
    return Math.min(b - a, 0.22) * size * 0.7 + fbm(x * 0.3, y * 0.3, z * 0.3) * 1.6
  },
  paint: (x, y, z) => {
    const [a, b] = cells(x / size, y / size, z / size)
    return smooth(0.09, 0.0, b - a) * -0.3 + (fbm(x * 0.2, y * 0.2, z * 0.2) - 0.5) * 0.3
  }
})
export const bone: Material = {
  ramp: ramp(85, 0.05, { low: 0.2, dark: 330 }),
  gloss: 0.25,
  bump: (x, y, z) => fbm(x * 0.3, y * 0.6, z * 0.3) * 0.9
}
export const flesh = (hue = 12, chroma = 0.13, tone: Tone = {}): Material => ({
  ramp: ramp(hue, chroma, { low: 0.14, high: 0.88, ...tone }),
  gloss: 0.9,
  bump: (x, y, z) => fbm(x * 0.22, y * 0.22, z * 0.22) * 3
})
export const pit: Material = { ramp: ramp(330, 0.05, { low: 0.06, high: 0.34 }) }
export const gum: Material = { ramp: ramp(15, 0.12, { low: 0.08, high: 0.5 }), gloss: 0.4 }
export const glow = (hue: number, strength = 0.85, chroma = 0.2): Material => ({
  ramp: ramp(hue, chroma, { low: 0.34, high: 0.98, turn: 0.2 }),
  glow: strength
})
export const mossy = (base: Material, hue = 135, amount = 0): Material => ({
  ...base,
  over: {
    ramp: ramp(hue, 0.1, { low: 0.15, high: 0.8 }),
    where: (x, y, z) => fbm(x * 0.09, y * 0.12, z * 0.09) + y * 0.0016 - 0.66 + amount
  }
})

// ---- Anatomy -------------------------------------------------------------------------

/** Curved horn, tusk, claw or thorn, from thick to a point. */
export const spike = (points: readonly V3[], thick: number, detail = 5) =>
  tube(points, (t) => Math.max(0.35, thick * (1 - t) ** 0.8), detail)

export type Hand = { reach?: number; thick?: number; curl?: number; claw?: number; count?: number }
/** Fingers that fan out from a wrist along `aim`, spread along `side`. */
export function fingers(
  f: Figure,
  material: Material,
  claw: Material | null,
  wrist: V3,
  aim: V3,
  side: V3,
  { reach = 11, thick = 2.4, curl = 5, claw: nail = 4, count = 4 }: Hand = {}
) {
  const a = unit(aim)
  const s = unit(side)
  const down: V3 = [a[1] * s[2] - a[2] * s[1], a[2] * s[0] - a[0] * s[2], a[0] * s[1] - a[1] * s[0]]
  for (let i = 0; i < count; i++) {
    const k = i - (count - 1) / 2
    const from = add(wrist, mul(s, k * thick * 1.7))
    const far = reach * (1 - Math.abs(k) * 0.09)
    const mid = add(add(from, mul(a, far * 0.55)), mul(s, k * reach * 0.13))
    const tip = add(add(add(from, mul(a, far)), mul(s, k * reach * 0.2)), mul(down, curl))
    f.add(
      material,
      tube([from, mid, tip], (t) => thick * (1 - t * 0.4), 4),
      1
    )
    if (claw)
      f.add(claw, cone(tip, add(add(tip, mul(a, nail)), mul(down, nail * 0.7)), thick * 0.62, 0.35))
  }
}

/** A limb built from a tapered bone and two bellies of muscle. */
export function limb(
  f: Figure,
  m: Material,
  points: readonly V3[],
  sizes: readonly number[],
  swell = 0.18
) {
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const [ra, rb] = [sizes[i], sizes[i + 1]]
    f.add(m, cone(a, b, ra, rb), Math.min(ra, 5))
    const at = add(a, mul(sub(b, a), 0.38))
    f.add(m, ellipsoid(add(at, [0, 0, ra * 0.25]), ra * (1 + swell)), Math.min(ra, 5))
  }
}

export function skull(
  f: Figure,
  at: V3,
  size: number,
  eyes: Material | null = null,
  material = bone
) {
  const p = (x: number, y: number, z: number): V3 => [
    at[0] + x * size,
    at[1] + y * size,
    at[2] + z * size
  ]
  f.add(material, ellipsoid(p(0, 0.25, 0), [0.92 * size, 0.95 * size, 1.05 * size]))
  f.add(material, ellipsoid(p(0, -0.45, 0.42), [0.55 * size, 0.5 * size, 0.55 * size]), size * 0.3)
  for (const s of [-1, 1]) {
    f.add(
      material,
      ellipsoid(p(s * 0.55, -0.2, 0.55), [0.32 * size, 0.2 * size, 0.35 * size]),
      size * 0.15
    )
    f.cut(pit, ellipsoid(p(s * 0.38, 0.1, 1), [0.27 * size, 0.27 * size, 0.42 * size]), size * 0.06)
    if (eyes) f.add(eyes, ellipsoid(p(s * 0.38, 0.09, 0.72), 0.13 * size))
  }
  f.cut(pit, ellipsoid(p(0, -0.28, 1.05), [0.1 * size, 0.18 * size, 0.3 * size]))
  const teeth = 6
  for (let i = 0; i < teeth; i++) {
    const a = ((i - (teeth - 1) / 2) / teeth) * 1.7
    const x = Math.sin(a) * 0.52
    const z = 0.42 + Math.cos(a) * 0.52
    f.add(material, cone(p(x, -0.62, z), p(x * 0.96, -0.88, z * 0.98), 0.095 * size, 0.07 * size))
  }
  f.add(
    material,
    tube(
      [
        p(-0.6, -0.55, 0.1),
        p(-0.45, -1.08, 0.6),
        p(0, -1.18, 0.86),
        p(0.45, -1.08, 0.6),
        p(0.6, -0.55, 0.1)
      ],
      () => 0.15 * size
    )
  )
}

/** Heavy cloth that hangs from `top` to `hem`, rippling more toward the hem. */
export const robe = (
  center: V3,
  profile: readonly (readonly [number, number])[],
  {
    folds = 11,
    deep = 3,
    flat = 0.8,
    hollow,
    ragged = 0
  }: { folds?: number; deep?: number; flat?: number; hollow?: number; ragged?: number } = {}
) => {
  const ys = profile.map(([, y]) => y)
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)]
  const shape = lathe(center, profile, {
    flat,
    hollow,
    fold: (a, y) => {
      const t = clamp((hi - y) / (hi - lo))
      return (
        (Math.sin(a * folds + y * 0.02) + 0.55 * Math.sin(a * folds * 1.7 + 2)) *
        deep *
        (0.15 + t * 0.85)
      )
    }
  })
  if (!ragged) return shape
  const { field } = shape
  return {
    ...shape,
    field: (x: number, y: number, z: number) => {
      const a = Math.atan2(z - center[2], x - center[0])
      const cut =
        center[1] + lo + ragged * (0.5 + 0.5 * Math.sin(a * 7)) * (0.4 + noise(a * 5, 3, 1))
      return Math.max(field(x, y, z), (cut - y) * 0.6)
    }
  }
}

/** A ring of points for crowns and manes. */
export const ring = (center: V3, radius: number, count: number, flat = 1, from = 0): V3[] =>
  Array.from({ length: count }, (_, i) => {
    const a = from + (i / count) * Math.PI * 2
    return [center[0] + Math.cos(a) * radius, center[1], center[2] + Math.sin(a) * radius * flat]
  })

export function crown(
  f: Figure,
  m: Material,
  gem: Material,
  at: V3,
  radius: number,
  tall: number,
  count = 9
) {
  f.add(
    m,
    lathe(
      at,
      [
        [radius, 0],
        [radius + 0.6, tall * 0.32],
        [radius - 0.4, tall * 0.36]
      ],
      { hollow: 1.1 }
    )
  )
  for (const [i, p] of ring(at, radius, count, 1, 0.35).entries()) {
    const high = tall * (i % 2 ? 0.8 : 1.1)
    const out = unit([p[0] - at[0], 0, p[2] - at[2]])
    f.add(
      m,
      cone(
        add(p, [0, tall * 0.25, 0]),
        add(add(p, [0, high, 0]), mul(out, radius * 0.22)),
        radius * 0.24,
        0.6
      ),
      0.6
    )
    f.add(gem, ellipsoid(add(add(p, [0, tall * 0.17, 0]), mul(out, 0.9)), radius * 0.13))
  }
}

export const cluster = (points: readonly V3[], radius: number, blend = 0) =>
  union(
    points.map((p) => ellipsoid(p, radius)),
    blend
  )
