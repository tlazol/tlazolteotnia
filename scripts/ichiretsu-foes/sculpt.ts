// Sculpts an enemy from distance fields, lights it, and lays it down as pixel art.
// Units are pixels of the finished picture: x runs right, y runs up from the ground,
// z runs toward the viewer.

export type V3 = readonly [number, number, number]
export type Field = (x: number, y: number, z: number) => number
export type Color = readonly [number, number, number]

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
export const length = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const unit = (a: V3): V3 => mul(a, 1 / (length(a) || 1))
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
export const lerp = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t
]
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const smooth = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}

// ---- Noise --------------------------------------------------------------------

function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x: number, y: number, z: number) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const f = (t: number) => t * t * (3 - 2 * t)
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)]
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  return mix(
    mix(
      mix(hash(i, j, k), hash(i + 1, j, k), u),
      mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u),
      v
    ),
    mix(
      mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u),
      mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u),
      v
    ),
    w
  )
}
export const fbm = (x: number, y: number, z: number) =>
  noise(x, y, z) * 0.55 +
  noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 +
  noise(x * 4.3, y * 4.3, z * 4.3) * 0.15

/** Distance to the nearest and second nearest of scattered points: scales, stones, warts. */
export function cells(x: number, y: number, z: number): readonly [number, number] {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  let near = 9
  let next = 9
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const [p, q, r] = [i + a, j + b, k + c]
        const d = Math.hypot(
          p + 0.15 + hash(p, q, r) * 0.7 - x,
          q + 0.15 + hash(p + 57, q, r) * 0.7 - y,
          r + 0.15 + hash(p, q + 91, r) * 0.7 - z
        )
        if (d < near) {
          next = near
          near = d
        } else if (d < next) next = d
      }
  return [near, next]
}

// ---- Color ----------------------------------------------------------------------

function oklch(l: number, c: number, h: number): Color {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const gamma = (v: number) =>
    Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * clamp(v) ** (1 / 2.4) - 0.055))
  return [
    gamma(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    gamma(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    gamma(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S)
  ]
}
export type Ramp = readonly Color[]
/**
 * Seven steps from a near-black to a highlight. Shadows turn toward violet and lights
 * toward yellow, the way sixteen-color sprites were shaded.
 */
export function ramp(
  hue: number,
  chroma: number,
  { low = 0.15, high = 0.93, dark = 300, light = 95, turn = 0.45 } = {}
): Ramp {
  const toward = (from: number, to: number, t: number) => {
    const d = ((((to - from) % 360) + 540) % 360) - 180
    return from + d * t
  }
  return Array.from({ length: 7 }, (_, i) => {
    const t = i / 6
    const h =
      t < 0.5 ? toward(hue, dark, (0.5 - t) * 2 * turn) : toward(hue, light, (t - 0.5) * 2 * turn)
    const c =
      chroma *
      (0.45 + 0.75 * Math.sin(Math.PI * clamp(t * 0.92 + 0.08)) ** 0.8) *
      (t > 0.9 ? 0.6 : 1)
    return oklch(low + (high - low) * t ** 0.92, c, h)
  })
}

// ---- Materials --------------------------------------------------------------------

export type Material = {
  ramp: Ramp
  /** Raises or lowers the surface for the light only, in pixels. */
  bump?: Field
  /** Lightens or darkens the paint, around 0. */
  paint?: Field
  /** Swaps in another ramp where this is above 0: markings, moss, rust. */
  over?: { ramp: Ramp; where: Field }
  gloss?: number
  /** Polished metal: hard bands of sky, horizon and ground. */
  metal?: number
  /** Lit from inside, from 0 to 1 along the ramp. */
  glow?: number
  /** Light that shines through thin skin and cloth. */
  thin?: number
}

// ---- Shapes -----------------------------------------------------------------------

export type Part = {
  field: Field
  center: V3
  reach: number
  material: Material
  /** How softly it melts into what is already there. */
  blend: number
  cut?: boolean
}
type Shape = Pick<Part, 'field' | 'center' | 'reach'>

export function ellipsoid(center: V3, size: V3 | number, turn?: Turn): Shape {
  const [rx, ry, rz] = typeof size === 'number' ? [size, size, size] : size
  const [cx, cy, cz] = center
  const inner: Field = (x, y, z) => {
    const k0 = Math.hypot(x / rx, y / ry, z / rz)
    const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz))
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
  }
  const spun = turn ? turned(inner, turn) : inner
  return {
    field: (x, y, z) => spun(x - cx, y - cy, z - cz),
    center,
    reach: Math.max(rx, ry, rz)
  }
}

export function cone(a: V3, b: V3, ra: number, rb: number): Shape {
  const d = sub(b, a)
  const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-6
  return {
    field: (x, y, z) => {
      const [px, py, pz] = [x - a[0], y - a[1], z - a[2]]
      const t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l2)
      return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (ra + (rb - ra) * t)
    },
    center: lerp(a, b, 0.5),
    reach: Math.sqrt(l2) / 2 + Math.max(ra, rb)
  }
}

/** A tube through the points; `radius` gives its thickness from 0 to 1 along the way. */
export function tube(points: readonly V3[], radius: (t: number) => number, detail = 6): Shape {
  const line = spline(points, detail)
  const n = line.length - 1
  const segments = line.slice(1).map((b, i) => cone(line[i], b, radius(i / n), radius((i + 1) / n)))
  return union(segments)
}
export function spline(points: readonly V3[], detail = 6): V3[] {
  if (points.length < 3) return [...points]
  const line: V3[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const [p, a, b, q] = [
      points[Math.max(0, i - 1)],
      points[i],
      points[i + 1],
      points[Math.min(points.length - 1, i + 2)]
    ]
    for (let s = 0; s < detail; s++) {
      const t = s / detail
      const at = (k: 0 | 1 | 2) =>
        0.5 *
        (2 * a[k] +
          (b[k] - p[k]) * t +
          (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t +
          (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t * t * t)
      line.push([at(0), at(1), at(2)])
    }
  }
  line.push(points[points.length - 1])
  return line
}

export function union(shapes: readonly Shape[], blend = 0): Shape {
  const lo = [1e9, 1e9, 1e9]
  const hi = [-1e9, -1e9, -1e9]
  for (const { center, reach } of shapes)
    for (const k of [0, 1, 2]) {
      lo[k] = Math.min(lo[k], center[k] - reach)
      hi[k] = Math.max(hi[k], center[k] + reach)
    }
  const center: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
  const reach = Math.max(...shapes.map((s) => length(sub(s.center, center)) + s.reach))
  return {
    field: (x, y, z) => {
      let best = 1e9
      for (const s of shapes) {
        const far = Math.hypot(x - s.center[0], y - s.center[1], z - s.center[2]) - s.reach
        if (far > best + blend) continue
        best = melt(best, s.field(x, y, z), blend)
      }
      return best
    },
    center,
    reach
  }
}

export type Turn = { x?: number; y?: number; z?: number }
/** Turns a field around the origin: first z, then x, then y, in degrees. */
export function turned(field: Field, { x: ax = 0, y: ay = 0, z: az = 0 }: Turn): Field {
  const r = Math.PI / 180
  const [cx, sx, cy, sy, cz, sz] = [
    Math.cos(ax * r),
    Math.sin(ax * r),
    Math.cos(ay * r),
    Math.sin(ay * r),
    Math.cos(az * r),
    Math.sin(az * r)
  ]
  return (x, y, z) => {
    const x1 = cy * x - sy * z
    const z1 = sy * x + cy * z
    const y2 = cx * y + sx * z1
    const z2 = -sx * y + cx * z1
    return field(cz * x1 + sz * y2, -sz * x1 + cz * y2, z2)
  }
}

export function box(center: V3, half: V3, round = 1, turn?: Turn): Shape {
  const inner: Field = (x, y, z) => {
    const [qx, qy, qz] = [
      Math.abs(x) - half[0] + round,
      Math.abs(y) - half[1] + round,
      Math.abs(z) - half[2] + round
    ]
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
      Math.min(Math.max(qx, qy, qz), 0) -
      round
    )
  }
  return place(inner, center, length(half), turn)
}

export function place(field: Field, center: V3, reach: number, turn?: Turn): Shape {
  const spun = turn ? turned(field, turn) : field
  return {
    field: (x, y, z) => spun(x - center[0], y - center[1], z - center[2]),
    center,
    reach
  }
}

export function torus(center: V3, big: number, small: number, turn?: Turn): Shape {
  return place(
    (x, y, z) => Math.hypot(Math.hypot(x, y) - big, z) - small,
    center,
    big + small,
    turn
  )
}

/** Spins an outline of [radius, height] around the y axis. `fold` ripples it like cloth. */
export function lathe(
  center: V3,
  profile: readonly (readonly [number, number])[],
  {
    fold,
    turn,
    flat = 1,
    hollow
  }: {
    fold?: (angle: number, y: number) => number
    turn?: Turn
    flat?: number
    hollow?: number
  } = {}
): Shape {
  const reach = Math.max(...profile.map(([r, y]) => Math.hypot(r * Math.max(1, 1 / flat), y))) + 4
  const outline: (readonly [number, number])[] = [
    [0, profile[0][1]],
    ...profile,
    [0, profile[profile.length - 1][1]]
  ]
  return place(
    (x, y, z) => {
      const zz = z / flat
      let r = Math.hypot(x, zz)
      if (fold) r -= fold(Math.atan2(zz, x), y)
      const d = polygon(outline, Math.max(r, 0), y)
      const solid = hollow ? Math.abs(d + hollow) - hollow : d
      return solid * (flat < 1 ? flat : 1) * (fold ? 0.75 : 1)
    },
    center,
    reach,
    turn
  )
}

/** Signed distance to a flat outline. */
export function polygon(points: readonly (readonly [number, number])[], x: number, y: number) {
  let d = 1e9
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]
    const [bx, by] = points[j]
    const [ex, ey] = [bx - ax, by - ay]
    const [wx, wy] = [x - ax, y - ay]
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9))
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t))
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside ? -d : d
}

/** A flat outline with some thickness, bent by `bend` along z. */
export function plate(
  center: V3,
  points: readonly (readonly [number, number])[],
  thick: number,
  {
    turn,
    bend,
    round = 0.6
  }: { turn?: Turn; bend?: (x: number, y: number) => number; round?: number } = {}
): Shape {
  const reach = Math.max(...points.map(([x, y]) => Math.hypot(x, y))) + thick + 14
  return place(
    (x, y, z) => {
      const dz = Math.abs(z - (bend ? bend(x, y) : 0)) - thick + round
      const d = polygon(points, x, y) + round
      return (
        (Math.min(Math.max(d, dz), 0) + Math.hypot(Math.max(d, 0), Math.max(dz, 0)) - round) *
        (bend ? 0.7 : 1)
      )
    },
    center,
    reach,
    turn
  )
}

function melt(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b)
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

/** Collects the parts of one figure. */
export class Figure {
  readonly parts: Part[] = []
  add(material: Material, shape: Shape | readonly Shape[], blend = 0) {
    for (const s of Array.isArray(shape) ? shape : [shape as Shape])
      this.parts.push({ ...s, material, blend })
    return this
  }
  /** Takes the shape away from everything added so far. */
  cut(material: Material, shape: Shape, blend = 0) {
    this.parts.push({ ...shape, material, blend, cut: true })
    return this
  }
  /** Adds everything `draw` makes, enlarged around a point. */
  swell(about: V3, by: number, draw: (part: Figure) => void) {
    const grown = new Figure()
    draw(grown)
    const at = (v: number, i: number) => about[i] + (v - about[i]) / by
    for (const { field, center, reach, blend, ...rest } of grown.parts)
      this.parts.push({
        ...rest,
        field: (x, y, z) => field(at(x, 0), at(y, 1), at(z, 2)) * by,
        center: center.map((v, i) => about[i] + (v - about[i]) * by) as unknown as V3,
        reach: reach * by,
        blend: blend * by
      })
    return this
  }
  /** Draws both sides at once: `side` is -1 and then 1, for mirroring x. */
  both(draw: (side: -1 | 1) => void) {
    draw(-1)
    draw(1)
    return this
  }
}

// ---- Rendering ---------------------------------------------------------------------

export type Scene = {
  width: number
  height: number
  /** Turns the figure to face the party, in degrees. */
  yaw?: number
  pitch?: number
  /** Where x = 0, y = 0 lands, from the left and from the bottom. */
  origin?: readonly [number, number]
  /** The cool light from behind. */
  rim?: Color
  rimPower?: number
  figure: Figure
  samples?: number
}
export type Picture = { width: number; height: number; data: Uint8ClampedArray }

export function render({
  width,
  height,
  yaw = -32,
  pitch = 12,
  origin = [width / 2, 4],
  rim = [92, 110, 190],
  rimPower = 1,
  figure,
  samples = 3
}: Scene): Picture {
  const { parts } = figure
  const r = Math.PI / 180
  const [cy, sy, cp, sp] = [
    Math.cos(yaw * r),
    Math.sin(yaw * r),
    Math.cos(pitch * r),
    Math.sin(pitch * r)
  ]
  // The camera's axes, expressed in the figure's own space.
  const toFigure = (x: number, y: number, z: number): V3 => {
    const y1 = cp * y + sp * z
    const z1 = -sp * y + cp * z
    return [cy * x - sy * z1, y1, sy * x + cy * z1]
  }
  const forward = toFigure(0, 0, -1)
  const right = toFigure(1, 0, 0)
  const upward = toFigure(0, 1, 0)
  const sun = unit(add(add(mul(right, -0.55), mul(upward, 0.72)), mul(forward, -0.62)))
  const back = unit(add(add(mul(right, 0.8), mul(upward, 0.15)), mul(forward, 0.35)))
  const half = unit(add(sun, mul(forward, -1)))

  let hitPart: Part | null = null
  const scan = (x: number, y: number, z: number, wantPart = false) => {
    let best = 1e6
    let owner: Part | null = null
    for (const part of parts) {
      const c = part.center
      const far = Math.hypot(x - c[0], y - c[1], z - c[2]) - part.reach
      if (part.cut) {
        if (far > part.blend - best) continue
        const d = -part.field(x, y, z)
        const h = part.blend > 0 ? Math.max(part.blend - Math.abs(best - d), 0) / part.blend : 0
        if (d > best) owner = part
        best = Math.max(best, d) + (h * h * part.blend) / 4
      } else {
        if (far > best + part.blend) continue
        const d = part.field(x, y, z)
        if (d < best) owner = part
        best = melt(best, d, part.blend)
      }
    }
    if (wantPart) hitPart = owner
    return best
  }

  const reach = Math.max(...parts.map((p) => length(p.center) + p.reach)) + 5
  const march = (from: V3, dir: V3, limit: number) => {
    let t = 0
    for (let i = 0; i < 140 && t < limit; i++) {
      const d = scan(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t)
      if (d < 0.04) return t
      t += Math.max(d * 0.8, 0.05)
    }
    return -1
  }

  type Sample = { value: number; rim: number; material: Material; ramp: Ramp; depth: number }
  const shadeAt = (p: V3): Sample => {
    scan(p[0], p[1], p[2], true)
    const material = (hitPart as unknown as Part).material
    const e = 0.35
    const field: Field = material.bump
      ? (x, y, z) => scan(x, y, z) - (material.bump as Field)(x, y, z)
      : (x, y, z) => scan(x, y, z)
    const slope = (f: Field): V3 =>
      unit([
        f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]),
        f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]),
        f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)
      ])
    const body = slope((x, y, z) => scan(x, y, z))
    const n = material.bump ? slope(field) : body
    const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

    let open = 0
    for (const d of [1.2, 3, 6, 11])
      open += clamp(scan(p[0] + body[0] * d, p[1] + body[1] * d, p[2] + body[2] * d) / d)
    open /= 4
    const start = add(p, mul(body, 0.8))
    let shadow = 1
    for (let t = 1.5, i = 0; i < 22 && t < 70; i++) {
      const d = scan(start[0] + sun[0] * t, start[1] + sun[1] * t, start[2] + sun[2] * t)
      shadow = Math.min(shadow, clamp((d * 7) / t))
      if (shadow < 0.02) break
      t += Math.max(1.2, d * 0.8)
    }
    const facing = dot(n, sun)
    const lit = Math.max(0, facing)
    const sky = 0.5 + 0.5 * dot(n, upward)
    let value =
      (0.1 + 0.16 * sky) * (0.25 + 0.75 * open) +
      lit * 0.72 * (0.12 + 0.88 * shadow) * (0.5 + 0.5 * open)
    if (material.thin)
      value += material.thin * (0.25 + 0.75 * Math.max(0, -facing)) * (0.4 + 0.6 * sky)
    if (material.metal) {
      const k = 2 * dot(n, mul(forward, -1))
      const mirror = sub(mul(n, k), mul(forward, -1))
      const h = dot(mirror, upward) + 0.25 * dot(mirror, right) * -1
      const band =
        h > 0.05 ? 0.42 + 0.58 * smooth(0.05, 0.85, h) : 0.1 + 0.4 * smooth(-0.1, -0.9, h)
      value =
        value * (1 - material.metal) +
        band * material.metal * (0.3 + 0.7 * open) * (0.55 + 0.45 * shadow)
    }
    if (material.gloss)
      value += material.gloss * Math.max(0, dot(n, half)) ** 34 * (0.2 + 0.8 * shadow)
    if (material.paint) value += material.paint(p[0], p[1], p[2])
    const edge = 1 - Math.abs(dot(body, forward))
    const cool =
      rimPower *
      Math.max(0, dot(n, back)) *
      smooth(0.25, 0.8, edge) *
      (0.3 + 0.7 * open) *
      (1 - lit * shadow)
    if (material.glow !== undefined) value = material.glow + 0.25 * -dot(n, forward) - 0.2
    const other = material.over && material.over.where(p[0], p[1], p[2]) > 0
    return {
      value,
      rim: material.glow === undefined ? cool : 0,
      material,
      ramp: other && material.over ? material.over.ramp : material.ramp,
      depth: 0
    }
  }

  const grid: ({ value: number; rim: number; ramp: Ramp; depth: number; glow: boolean } | null)[] =
    []
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      const found: Sample[] = []
      for (let j = 0; j < samples; j++)
        for (let i = 0; i < samples; i++) {
          const x = px + (i + 0.5) / samples - origin[0]
          const y = height - py - (j + 0.5) / samples - origin[1]
          const from = add(add(mul(right, x), mul(upward, y)), mul(forward, -reach))
          const t = march(from, forward, reach * 2)
          if (t < 0) continue
          const s = shadeAt(add(from, mul(forward, t)))
          s.depth = t
          found.push(s)
        }
      if (found.length * 2 < samples * samples) {
        grid.push(null)
        continue
      }
      const votes = new Map<Ramp, Sample[]>()
      for (const s of found) votes.set(s.ramp, [...(votes.get(s.ramp) ?? []), s])
      const most = [...votes.values()].sort((a, b) => b.length - a.length)[0]
      const mean = (of: (s: Sample) => number) =>
        most.reduce((sum, s) => sum + of(s), 0) / most.length
      grid.push({
        value: mean((s) => s.value),
        rim: mean((s) => s.rim),
        ramp: most[0].ramp,
        depth: mean((s) => s.depth),
        glow: most[0].material.glow !== undefined
      })
    }

  // ---- From light to pixels ----
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? null : grid[y * width + x]
  const steps = new Int8Array(width * height).fill(-1)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = at(x, y)
      if (!c) continue
      const around = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]
      const checker = (x + y) % 2 ? 0.1 : -0.1
      let step = clamp(Math.floor(clamp(c.value ** 0.86, 0, 0.999) * 6.6 + checker), 0, 6)
      // A line where one form passes behind another, and around the whole figure.
      const behind = around.some((n) => n && c.depth - n.depth > 5)
      const edge = around.some((n) => !n)
      if (!c.glow) {
        if (behind) step = Math.max(0, Math.min(step - 2, 1))
        if (edge) step = step > 4 && !at(x, y - 1) === false && !at(x - 1, y) ? step - 2 : 0
      }
      steps[y * width + x] = step
    }
  // Lone pixels read as dirt: give them their neighbors' step.
  const calm = steps.slice()
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const c = grid[i]
      if (!c || c.glow) continue
      const near = [i - 1, i + 1, i - width, i + width].filter((n) => grid[n]?.ramp === c.ramp)
      if (near.length < 4) continue
      const values = near.map((n) => steps[n]).sort((a, b) => a - b)
      if (steps[i] < values[0]) calm[i] = values[0]
      if (steps[i] > values[3]) calm[i] = values[3]
    }
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < grid.length; i++) {
    const c = grid[i]
    if (!c) continue
    let color = c.ramp[calm[i]]
    if (c.rim > 0.3 && calm[i] > 0 && calm[i] < 4) {
      const t = c.rim > 0.5 ? 0.75 : 0.45
      color = [0, 1, 2].map((k) => Math.round(color[k] * (1 - t) + rim[k] * t)) as unknown as Color
    }
    data.set([color[0], color[1], color[2], 255], i * 4)
  }
  return { width, height, data }
}
