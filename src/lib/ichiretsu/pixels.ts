// A small pixel-art kit: every ally and enemy is painted from these at load time,
// so a hundred characters cost no image downloads.

export type Rgb = readonly [number, number, number]
export type Ramp = readonly [Rgb, Rgb, Rgb, Rgb]

export class Pixels {
  readonly data: Uint8ClampedArray<ArrayBuffer>
  constructor(
    readonly width: number,
    readonly height: number
  ) {
    this.data = new Uint8ClampedArray(width * height * 4)
  }

  set(x: number, y: number, [r, g, b]: Rgb, alpha = 255) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const i = (y * this.width + x) * 4
    this.data[i] = r
    this.data[i + 1] = g
    this.data[i + 2] = b
    this.data[i + 3] = alpha
  }

  filled(x: number, y: number) {
    return (
      x >= 0 &&
      y >= 0 &&
      x < this.width &&
      y < this.height &&
      this.data[(y * this.width + x) * 4 + 3] > 0
    )
  }

  clear(x: number, y: number) {
    if (this.filled(x, y)) this.data[(y * this.width + x) * 4 + 3] = 0
  }

  rect(x: number, y: number, w: number, h: number, color: Rgb) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color)
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Rgb, thick = 1) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps
      const y = y0 + ((y1 - y0) * i) / steps
      if (thick === 1) this.set(x, y, color)
      else
        this.rect(
          Math.round(x - (thick - 1) / 2),
          Math.round(y - (thick - 1) / 2),
          thick,
          thick,
          color
        )
    }
  }

  /** A shaded ellipsoid, lit from the upper left, with a dithered terminator. */
  ball(cx: number, cy: number, rx: number, ry: number, ramp: Ramp) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x - cx) / rx
        const v = (y - cy) / ry
        const d = u * u + v * v
        if (d > 1) continue
        this.set(x, y, tone(ramp, -u * 0.5 - v * 0.75 + Math.sqrt(1 - d) * 0.55, x, y))
      }
  }

  /** A filled polygon shaded from its upper left to its lower right. */
  poly(points: readonly (readonly [number, number])[], ramp: Ramp, lift = 0) {
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    const [left, right] = [Math.min(...xs), Math.max(...xs)]
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
    for (let y = Math.floor(top); y <= bottom; y++)
      for (let x = Math.floor(left); x <= right; x++) {
        let inside = false
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i]
          const [xj, yj] = points[j]
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
        }
        if (!inside) continue
        const u = (x - left) / Math.max(1, right - left)
        const v = (y - top) / Math.max(1, bottom - top)
        this.set(x, y, tone(ramp, 0.75 - u * 0.65 - v * 0.75 + lift, x, y))
      }
  }

  /** A limb or horn: balls along a line, from one radius to another. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, ramp: Ramp) {
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.2))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const r = r0 + (r1 - r0) * t
      this.ball(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, ramp)
    }
  }

  outline(color: Rgb) {
    const edge: number[] = []
    for (let y = 0; y < this.height; y++)
      for (let x = 0; x < this.width; x++)
        if (
          !this.filled(x, y) &&
          (this.filled(x - 1, y) ||
            this.filled(x + 1, y) ||
            this.filled(x, y - 1) ||
            this.filled(x, y + 1))
        )
          edge.push(x, y)
    for (let i = 0; i < edge.length; i += 2) this.set(edge[i], edge[i + 1], color)
    return this
  }

  /** Lay another picture of the same size on top. */
  over(top: Pixels) {
    for (let i = 0; i < top.data.length; i += 4)
      if (top.data[i + 3]) this.data.set(top.data.subarray(i, i + 4), i)
  }

  /** Paint a picture given as text. A space leaves the pixel alone. */
  stamp(x: number, y: number, rows: readonly string[], colors: Record<string, Rgb>) {
    rows.forEach((row, j) => {
      ;[...row].forEach((key, i) => {
        if (key !== ' ' && colors[key]) this.set(x + i, y + j, colors[key])
      })
    })
  }
}

function tone(ramp: Ramp, light: number, x: number, y: number) {
  const dither = (x + y) % 2 ? 0.05 : -0.05
  const l = light + dither
  return l > 0.72 ? ramp[3] : l > 0.32 ? ramp[2] : l > -0.12 ? ramp[1] : ramp[0]
}

export function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

// Shadows lean to indigo and highlights to warm paper, so every palette shares one light.
const shadow = rgb('1c1440')
const light = rgb('fff3cf')
export function ramp(hex: string): Ramp {
  const base = rgb(hex)
  return [mix(base, shadow, 0.55), mix(base, shadow, 0.24), base, mix(base, light, 0.42)]
}
export const ink = rgb('1a1426')
