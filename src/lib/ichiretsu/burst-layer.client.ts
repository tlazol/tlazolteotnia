import type { Ink } from './battle-art.ts'
import { rainbow } from './burst-art.ts'
import type { Element } from './engine.ts'

type Pen = CanvasRenderingContext2D
type Tween = (span: number, run: (t: number) => void) => Promise<void>
/** In CSS pixels from the top left of the battle screen. */
export type Point = { x: number; y: number }

type Mote = {
  shape: 'streak' | 'ember' | 'shard' | 'paper' | 'star'
  color: string
  x: number
  y: number
  vx: number
  vy: number
  /** Downward pull, or upward when negative. */
  fall: number
  drag: number
  spin: number
  size: number
  age: number
  life: number
}
const MOST = 1000
const some = (from: number, to: number) => from + Math.random() * (to - from)
const oneOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/**
 * One coarse sheet of light over the whole battle screen. CSS adds it to the picture, so it
 * reaches the cards and the sky without covering the numbers. The scene owns the clock.
 */
export function createBurstLayer(holder: HTMLElement, tween: Tween, calm: boolean) {
  const canvas = document.createElement('canvas')
  canvas.className = 'hi-burst'
  const pen = canvas.getContext('2d')
  holder.appendChild(canvas)
  let motes: Mote[] = []
  let pixel = 2
  let reach = 1
  let dirty = false
  let flashing = { color: '#ffffff', light: 0 }
  let edge = { color: '#ff0000', light: 0 }
  let alarm = false
  /** A ball of light that a combo feeds. It grows from hit to hit instead of blinking. */
  let core = { x: 0, y: 0, ink: ['', '#ffffff', '#ffffff'] as Ink, light: 0, wanted: 0 }
  let clock = 0

  function resize(width: number, height: number) {
    // Match the grain of the sprites. A coarse sheet is also cheap to fill on a phone.
    pixel = Math.max(2, Math.round(height / 380))
    canvas.width = Math.ceil(width / pixel)
    canvas.height = Math.ceil(height / pixel)
    reach = Math.hypot(canvas.width, canvas.height)
  }

  const blank = () => calm || !pen
  function add(mote: Mote) {
    if (motes.length >= MOST) motes.shift()
    motes.push(mote)
  }

  /** Draw with the shared clock, centered on a point of the screen. */
  function paint(at: Point, span: number, draw: (pen: Pen, t: number, reach: number) => void) {
    if (blank()) return
    let first = true
    void tween(span, (progress) => {
      const t = first ? Math.min(0.3, progress) : progress
      first = false
      if (t >= 1 || !pen) return
      dirty = true
      pen.save()
      pen.globalCompositeOperation = 'lighter'
      pen.translate(at.x / pixel, at.y / pixel)
      draw(pen, t, reach)
      pen.restore()
    })
  }

  /** Sparks in every direction, then whatever the element leaves behind. */
  function splash(at: Point, ink: Ink, force: number, element?: Element, lean = 0) {
    if (blank()) return
    const x = at.x / pixel
    const y = at.y / pixel
    for (let i = 0; i < 12 + force * 44; i++) {
      const angle = some(0, Math.PI * 2)
      const speed = reach * (0.25 + force) * some(0.15, 1.15)
      const star = i % 9 === 0
      add({
        shape: star ? 'star' : 'streak',
        color: i % 3 ? ink[2] : i % 2 ? ink[1] : '#ffffff',
        x,
        y,
        vx: Math.cos(angle) * speed + lean * reach * force * 0.35,
        vy: Math.sin(angle) * speed * 0.8 - reach * 0.12,
        fall: reach * 0.75,
        drag: star ? 4.5 : 2.6,
        spin: 0,
        size: star ? some(2, 6) : some(0.7, 1.3 + force * 0.9),
        age: 0,
        life: some(0.3, 0.6 + force * 0.5)
      })
    }
    const extra = 10 + force * 34
    if (element === 'fire') rise(at, ink, extra, reach * 0.1 * (0.5 + force), 0.5)
    if (element === 'dark') gather(at, ink, extra)
    if (element === 'holy') rise(at, ink, extra, reach * 0.12, 0.3)
    if (element === 'ice' || element === 'bolt')
      for (let i = 0; i < extra; i++) {
        const angle = some(-Math.PI, 0)
        const speed = reach * (0.2 + force * 0.7) * some(0.3, 1)
        add({
          shape: element === 'ice' ? 'shard' : 'streak',
          color: i % 3 ? ink[2] : '#ffffff',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          fall: reach * 1.3,
          drag: 1,
          spin: some(-9, 9),
          size: element === 'ice' ? some(2, 4 + force * 5) : 1,
          age: 0,
          life: some(0.5, 1)
        })
      }
  }

  /** Embers floating up from a patch of ground. */
  function rise(at: Point, ink: Ink, count: number, spread: number, strength = 0.35) {
    if (blank()) return
    for (let i = 0; i < count; i++)
      add({
        shape: i % 7 ? 'ember' : 'star',
        color: ink[1 + (i % 2)],
        x: at.x / pixel + some(-spread, spread),
        y: at.y / pixel + some(-spread, spread) * 0.4,
        vx: some(-0.05, 0.05) * reach,
        vy: -reach * strength * some(0.2, 1),
        fall: -reach * 0.15,
        drag: 0.8,
        spin: 0,
        size: some(1, 3.4),
        age: 0,
        life: some(0.35, 1)
      })
  }

  /** Light drawn in from all around, for curses and for charging up. */
  function gather(at: Point, ink: Ink, count: number, span = 0.32) {
    if (blank()) return
    for (let i = 0; i < count; i++) {
      const angle = some(0, Math.PI * 2)
      const far = reach * some(0.1, 0.32)
      const life = span * some(0.7, 1)
      add({
        shape: 'streak',
        color: ink[1 + (i % 2)],
        x: at.x / pixel + Math.cos(angle) * far,
        y: at.y / pixel + Math.sin(angle) * far * 0.8,
        vx: (-Math.cos(angle) * far) / life,
        vy: (-Math.sin(angle) * far * 0.8) / life,
        fall: 0,
        drag: 0,
        spin: 0,
        size: some(0.8, 2.2),
        age: 0,
        life
      })
    }
  }

  function confetti() {
    if (blank()) return
    for (let i = 0; i < 150; i++) {
      const left = i % 2 === 0
      add({
        shape: 'paper',
        color: oneOf(rainbow),
        x: left ? 0 : canvas.width,
        y: canvas.height * some(0.45, 0.75),
        vx: (left ? 1 : -1) * canvas.width * some(0.15, 1.5),
        vy: -canvas.height * some(0.5, 2.1),
        fall: canvas.height * 0.95,
        drag: 1.7,
        spin: some(5, 16) * (left ? 1 : -1),
        size: some(2, 4.5),
        age: 0,
        life: some(1.7, 3.6)
      })
    }
  }

  function feed(at: Point, ink: Ink, light: number) {
    if (blank()) return
    core = { x: at.x / pixel, y: at.y / pixel, ink, light: core.light, wanted: light }
  }

  function flash(color: string, light: number) {
    if (!blank() && light > flashing.light) flashing = { color, light }
  }
  function rim(color: string, light: number) {
    if (!blank() && light > edge.light) edge = { color, light }
  }

  function drawRim(c: Pen, color: string, light: number) {
    c.save()
    c.scale(canvas.width / 2, canvas.height / 2)
    c.translate(1, 1)
    const ring = c.createRadialGradient(0, 0, 0.72, 0, 0, 1.42)
    ring.addColorStop(0, `${color}00`)
    ring.addColorStop(1, color)
    c.globalAlpha = Math.min(1, light)
    c.fillStyle = ring
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }

  function drawMote(c: Pen, m: Mote, left: number) {
    // Many faint sparks crossing one spot would flicker, so they thin out early.
    c.globalAlpha = Math.min(0.85, left * 1.5)
    c.fillStyle = m.color
    switch (m.shape) {
      case 'streak':
        c.strokeStyle = m.color
        c.lineWidth = m.size
        c.beginPath()
        c.moveTo(m.x, m.y)
        c.lineTo(m.x - m.vx * 0.05, m.y - m.vy * 0.05)
        c.stroke()
        return
      case 'ember':
        c.fillRect(m.x, m.y, m.size * left + 0.5, m.size * left + 0.5)
        return
      case 'star': {
        const r = m.size * (0.4 + left)
        c.fillRect(m.x - r, m.y - 0.5, 2 * r, 1)
        c.fillRect(m.x - 0.5, m.y - r, 1, 2 * r)
        c.fillRect(m.x - 1, m.y - 1, 2, 2)
        return
      }
      case 'shard': {
        const turn = m.spin * m.age
        const [cos, sin] = [Math.cos(turn) * m.size, Math.sin(turn) * m.size]
        c.beginPath()
        c.moveTo(m.x + cos * 1.6, m.y + sin * 1.6)
        c.lineTo(m.x - sin * 0.6, m.y + cos * 0.6)
        c.lineTo(m.x - cos, m.y - sin)
        c.fill()
        return
      }
      case 'paper': {
        const wide = m.size * Math.abs(Math.cos(m.spin * m.age))
        c.fillRect(m.x - wide / 2, m.y, wide + 0.5, m.size * 0.7)
      }
    }
  }

  function clear() {
    if (dirty) pen?.clearRect(0, 0, canvas.width, canvas.height)
    dirty = false
  }

  /** `dt` runs on the battle's clock and nearly stops with it; `real` never does. */
  function step(dt: number, real: number) {
    if (blank() || !pen) return
    clock += real
    pen.save()
    pen.globalCompositeOperation = 'lighter'
    if (flashing.light > 0.01) {
      dirty = true
      pen.globalAlpha = Math.min(1, flashing.light)
      pen.fillStyle = flashing.color
      pen.fillRect(0, 0, canvas.width, canvas.height)
      flashing.light *= Math.exp(-real * 11)
    }
    if (edge.light > 0.01) {
      dirty = true
      drawRim(pen, edge.color, edge.light)
      edge.light *= Math.exp(-real * 4)
    }
    if (core.wanted > 0.01 || core.light > 0.01) {
      dirty = true
      core.light +=
        (core.wanted - core.light) * Math.min(1, real * (core.wanted > core.light ? 9 : 5))
      core.wanted *= Math.exp(-real * 1.1)
      const r = reach * (0.1 + 0.2 * core.light)
      const ball = pen.createRadialGradient(core.x, core.y, 0, core.x, core.y, r)
      ball.addColorStop(0, `${core.ink[2]}cc`)
      ball.addColorStop(0.3, `${core.ink[1]}88`)
      ball.addColorStop(1, `${core.ink[1]}00`)
      pen.globalAlpha = Math.min(1, core.light)
      pen.fillStyle = ball
      pen.fillRect(core.x - r, core.y - r, 2 * r, 2 * r)
    }
    // A slow heartbeat while the party is close to falling.
    if (alarm) {
      dirty = true
      drawRim(pen, '#ff1230', 0.32 + 0.22 * Math.sin(clock * 5))
    }
    if (motes.length) dirty = true
    const live: Mote[] = []
    for (const m of motes) {
      m.age += dt
      const left = 1 - m.age / m.life
      if (left <= 0) continue
      const keep = Math.exp(-m.drag * dt)
      m.vx *= keep
      m.vy = m.vy * keep + m.fall * dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      drawMote(pen, m, left)
      live.push(m)
    }
    motes = live
    pen.restore()
  }

  function reset() {
    clear()
    motes = []
    flashing.light = 0
    edge.light = 0
    core.light = core.wanted = 0
    alarm = false
  }

  return {
    resize,
    paint,
    splash,
    rise,
    gather,
    confetti,
    feed,
    flash,
    rim,
    clear,
    step,
    reset,
    set alarm(value: boolean) {
      alarm = value
    }
  }
}
