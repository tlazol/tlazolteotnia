// Light for the whole screen, drawn additively: every color brightens what is under it.
// The origin is the point of impact and `reach` is the length of the screen's diagonal.
import type { Ink } from './battle-art.ts'

type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
const golden = 2.399963
const ease = (t: number) => 1 - (1 - t) ** 3
const chance = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453
  return v - Math.floor(v)
}

export const rainbow = ['#ff3d6e', '#ff9d1f', '#ffee3d', '#3dff83', '#35c4ff', '#b461ff'] as const

function wedge(c: Pen, color: string, near: number, far: number, tip: number, base: number) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(near, -tip)
  c.lineTo(far, -base)
  c.lineTo(far, base)
  c.lineTo(near, tip)
  c.fill()
}

/** A soft ball of light. */
export function nova(c: Pen, t: number, ink: Ink, radius: number) {
  const r = radius * (0.35 + 0.65 * ease(t))
  const light = c.createRadialGradient(0, 0, 0, 0, 0, r)
  light.addColorStop(0, ink[2])
  light.addColorStop(0.18, `${ink[1]}cc`)
  light.addColorStop(0.5, `${ink[1]}44`)
  light.addColorStop(1, `${ink[1]}00`)
  c.globalAlpha *= (1 - t) ** 1.4
  c.fillStyle = light
  c.fillRect(-r, -r, 2 * r, 2 * r)
}

/**
 * Comic-book focus lines, pulling back to the edges as they fade. The lines hold their places:
 * drawing new ones every few frames would strobe.
 */
export function rush(c: Pen, t: number, ink: Ink, reach: number) {
  c.globalAlpha *= 0.75 * (1 - t)
  for (let i = 0; i < 64; i++) {
    c.save()
    c.rotate(i * golden)
    const near = reach * (0.22 + 0.3 * chance(i) + 0.3 * ease(t))
    wedge(c, i % 3 ? ink[1] : '#ffffff', near, reach, 0, reach * (0.003 + 0.013 * chance(i * 3.7)))
    c.restore()
  }
}

/** One stroke from edge to edge, thinning out as it fades. */
export function cleave(c: Pen, t: number, ink: Ink, reach: number, angle: number) {
  c.rotate(angle)
  const width = reach * 0.024 * (1 - t) ** 2
  // Already most of the way across in the freeze frame.
  const run = reach * ease(Math.min(1, 0.4 + t * 5))
  for (const [color, w] of [
    [ink[0], 3.4],
    [ink[1], 2],
    ['#ffffff', 0.9]
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(-reach, 0)
    c.quadraticCurveTo(0, -width * w, -reach + 2 * run, 0)
    c.quadraticCurveTo(0, width * w, -reach, 0)
    c.fill()
  }
}

/** Forked lightning from above the screen, thinning out as it fades. */
export function storm(c: Pen, t: number, ink: Ink, reach: number) {
  c.lineJoin = 'bevel'
  for (let branch = 0; branch < 5; branch++) {
    const main = branch === 0
    const lean = main ? 0 : (chance(branch) - 0.5) * 1.5
    c.beginPath()
    c.moveTo(0, 0)
    for (let i = 1; i <= 12; i++) {
      const y = (-reach * i) / 12
      c.lineTo(lean * -y + (chance(i * 9.1 + branch * 31) - 0.5) * reach * 0.085, y)
    }
    for (const [color, w] of [
      [ink[0], 0.02],
      [ink[1], 0.01],
      ['#ffffff', 0.0045]
    ] as const) {
      c.strokeStyle = color
      c.lineWidth = Math.max(1, reach * w * (main ? 1 : 0.4) * (1 - t))
      c.stroke()
    }
  }
}

/** Turning beams, each in its own color. */
export function glory(c: Pen, t: number, colors: readonly string[], reach: number) {
  c.globalAlpha *= 0.3 * Math.min(1, t * 8) * (1 - t)
  c.rotate(t * 0.35)
  for (let i = 0; i < 18; i++) {
    c.rotate(tau / 18)
    wedge(c, colors[i % colors.length], 0, reach, 0, reach * (i % 2 ? 0.05 : 0.095))
  }
}

/** A ring racing outward, flattened like the ground it runs along. */
export function halo(c: Pen, t: number, ink: Ink, radius: number) {
  c.scale(1, 0.62)
  c.globalAlpha *= 0.36 * (1 - t) ** 1.5
  for (const [color, w] of [
    [ink[1], 0.16],
    [ink[2], 0.05]
  ] as const) {
    c.beginPath()
    c.arc(0, 0, radius * ease(t), 0, tau)
    c.strokeStyle = color
    c.lineWidth = Math.max(1, radius * w * (1 - t))
    c.stroke()
  }
}
