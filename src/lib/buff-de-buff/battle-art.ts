// Each painting is a single frame, in pixels relative to a point on the stage.
// t runs from 0 to 1 on the same clock as the sprites, even during a speed change.
import type { AttackStyle } from './attack-style.ts'
import type { Element, Nature } from './engine.ts'
import { type StatusId, statuses } from './statuses.ts'

type Pen = CanvasRenderingContext2D
export type Painting = (pen: Pen, t: number) => void
export const PIXELS = 32
export type Ink = readonly [shadow: string, face: string, light: string]
export const white = '#fffef1'
export const tau = Math.PI * 2
export const ease = (t: number) => 1 - (1 - t) ** 3
export const pulse = (t: number) => Math.sin(Math.PI * t)

export const inks = {
  blade: ['#cf4815', '#ffae19', '#ffff98'],
  foe: ['#6f092f', '#ff214b', '#ffad73'],
  fire: ['#bd1836', '#ff5814', '#ffe438'],
  ice: ['#313bbd', '#27b8ff', '#8cffff'],
  bolt: ['#7631dc', '#ffbd17', '#ffff60'],
  holy: ['#ec7218', '#ffcd3d', '#fff6a6'],
  dark: ['#190d33', '#8d24ff', '#ff72f3'],
  magic: ['#1c2fa8', '#4f7dff', '#b4dcff'],
  mind: ['#5b0f7c', '#cf55ff', '#ffc4f4'],
  buff: ['#006462', '#16f7b5', '#e2ff88'],
  debuff: ['#3a095d', '#ae33ff', '#ff98fb'],
  heal: ['#038855', '#5af460', '#d4ff97'],
  poison: ['#560c84', '#c637f1', '#eda9ff'],
  venom: ['#282451', '#7acc1a', '#e3ff66'],
  steel: ['#25345a', '#7da2cf', '#e2faff'],
  rose: ['#811749', '#ff529d', '#ffd6de'],
  dusk: ['#332850', '#826cdd', '#ffe58e'],
  earth: ['#552630', '#ca703d', '#ffda76'],
  tide: ['#052b82', '#008fe7', '#7fffdc']
} as const satisfies Record<string, Ink>

export function polygon(c: Pen, fill: string, ...points: number[]) {
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.fill()
}

export function ring(c: Pen, radius: number, color: string, width: number, start = 0, span = tau) {
  c.beginPath()
  c.arc(0, 0, radius, start, start + span)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

export function glow(c: Pen, color: string, radius: number) {
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(0.46, `${color}88`)
  gradient.addColorStop(1, `${color}00`)
  c.fillStyle = gradient
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius)
}

export function glint(c: Pen, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  polygon(c, color, -0.86, 0, -0.2, -0.2, 0, -1.3, 0.2, -0.2, 0.86, 0, 0.2, 0.2, 0, 1.3, -0.2, 0.2)
  polygon(c, white, -0.43, 0, 0, -0.79, 0.43, 0, 0, 0.79)
  c.restore()
}

// The speed, lift and spin of each shard are fixed at birth. No per-frame noise.
export function sparks(c: Pen, t: number, ink: Ink, count = 22, radius = 110) {
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4
    const reach = radius * (0.45 + ((i * 7) % 13) / 19) * ease(t)
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach * 0.82 + radius * (0.58 * t * t - 0.4 * t)
    if (i % 4 === 0) {
      glint(c, x, y, (6 + (i % 7)) * pulse(t), ink[2])
      continue
    }
    c.save()
    c.translate(x, y)
    c.rotate(angle + t * t * 5)
    const length = (12 + (i % 11)) * (1 - t) ** 2 + 2
    polygon(c, ink[i % 3], -length, 0, 1, -2, 4, 0, 1, 2)
    c.fillStyle = white
    c.fillRect(0, -1, 2, 2)
    c.restore()
  }
}

/** A light bulb over the head. `top` is how far that is above the middle of the body. */
export function bulb(c: Pen, t: number, top: number) {
  const size = t < 0.1 ? 1.3 * ease(t / 0.1) : 1 + 0.3 * (1 - ease(Math.min(1, (t - 0.1) / 0.12)))
  c.save()
  c.translate(0, -top - 24)
  c.scale(size, size)
  glow(c, '#ffcd3d', 54)
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.62
    const from = 22 + 5 * pulse(Math.min(1, t * 2))
    c.save()
    c.rotate(angle)
    polygon(c, inks.holy[2], -2, -from, 0, -from - 13, 2, -from, 0, -from + 3)
    c.restore()
  }
  c.beginPath()
  c.arc(0, -3, 15, 0, tau)
  c.fillStyle = inks.holy[0]
  c.fill()
  polygon(c, inks.holy[0], -9, 7, 9, 7, 7, 14, -7, 14)
  c.beginPath()
  c.arc(0, -3, 13, 0, tau)
  c.fillStyle = '#ffe438'
  c.fill()
  polygon(c, '#ffe438', -7, 7, 7, 7, 5, 13, -5, 13)
  c.beginPath()
  c.arc(-4, -7, 5, 0, tau)
  c.fillStyle = white
  c.fill()
  c.fillStyle = inks.steel[0]
  c.fillRect(-7, 13, 14, 9)
  c.fillStyle = inks.steel[2]
  c.fillRect(-6, 14, 12, 2)
  c.fillRect(-6, 18, 12, 2)
  c.restore()
}

// An eight-point star drawn on the ground, with a rotating band of notches.
function seal(c: Pen, t: number, ink: Ink, radius: number) {
  c.save()
  c.scale(radius / 60, radius / 135)
  glow(c, ink[1], 83)
  c.rotate(t * 1.3)
  ring(c, 60, ink[0], 6)
  ring(c, 60, ink[1], 4)
  ring(c, 60, white, 1.8)
  ring(c, 48, ink[2], 2)
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32)
    c.fillStyle = i % 4 ? ink[2] : white
    if (i % 4) c.fillRect(-1, 52, 2, 4)
    else {
      polygon(c, ink[1], -6, 59, 0, 73, 6, 59, 0, 49)
      polygon(c, white, -3, 59, 0, 69, 3, 59, 0, 53)
    }
  }
  c.strokeStyle = ink[2]
  c.lineWidth = 2
  for (let i = 0; i < 2; i++) {
    c.rotate(tau / 8)
    c.strokeRect(-33, -33, 66, 66)
  }
  c.restore()
}

export function prepare(c: Pen, t: number, enemy: boolean) {
  const ink = enemy ? inks.foe : inks.blade
  seal(c, t, ink, (enemy ? 88 : 48) * (0.48 + 0.52 * ease(t)))
  for (let i = 0; i < 12; i++) {
    const x = Math.cos(i * 2.4) * (enemy ? 72 : 35)
    const y = Math.sin(i * 2.4) * 15
    polygon(c, ink[(i % 2) + 1], x - 2, y, x, y - (12 + ((i * 9) % 47)) * pulse(t), x + 2, y)
  }
  if (!enemy) return
  c.save()
  c.translate(0, -55)
  const length = 118 * pulse(t)
  polygon(c, ink[1], -length, 0, 0, -6, length, 0, 0, 6)
  polygon(c, white, -length, 0, 0, -2, length, 0, 0, 2)
  glint(c, 0, 0, 22 * pulse(t), ink[2])
  c.restore()
}

export function trail(c: Pen, t: number, ink: Ink, dx: number, dy: number, arc: number) {
  for (let i = 6; i >= 0; i--) {
    const u = Math.max(0, t - i * 0.065)
    const x = dx * u
    const y = dy * u - arc * pulse(u)
    const r = 13 - i * 1.6
    c.save()
    c.translate(x, y)
    if (!i) glow(c, ink[1], 41)
    c.fillStyle = ink[(i % 2) + 1]
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.fill()
    if (!i) glint(c, 0, 0, 17, white)
    c.restore()
  }
}

export function impact(c: Pen, t: number, ink: Ink, heavy = false) {
  const size = 1 - t
  glow(c, ink[1], 96 * size + 35)
  ring(c, 14 + ease(t) * 68, ink[2], 4 * size)
  for (let i = 0; i < (heavy ? 22 : 12); i++) {
    c.rotate(2.4)
    const length = (i % 2 ? 80 : 125) * size * (0.7 + 0.1 * (i % 5))
    const w = (i % 2 ? 6 : 12) * size
    polygon(c, ink[1], 0, -w * 1.6, length, 0, 0, w * 1.6)
    polygon(c, i % 3 ? white : ink[2], 0, -w, length * 0.85, 0, 0, w)
  }
}

// Long, tapered streaks in the periphery carry the force beyond the sprite.
export function shockwave(c: Pen, t: number, ink: Ink) {
  c.save()
  c.scale(1, 0.64)
  c.globalAlpha *= 0.72 * pulse(t)
  for (let i = 0; i < 50; i++) {
    c.rotate(2.4)
    const start = 62 + ((i * 23) % 80) + ease(t) * 75
    const end = start + 35 + ((i * 79) % 180)
    const w = 1 + (i % 4)
    polygon(c, ink[1], start, 0, end, -w, end, w)
    polygon(c, ink[2], start + 5, 0, end, -1, end, 1)
  }
  c.restore()
}

function crescent(c: Pen, color: string, length: number, width: number) {
  c.beginPath()
  c.moveTo(-length, 18)
  c.quadraticCurveTo(-length * 0.1, -30 - width, length, 18)
  c.quadraticCurveTo(0, -30 + width, -length, 18)
  c.fillStyle = color
  c.fill()
}

export function strike(c: Pen, t: number, ink: Ink, style: AttackStyle, reverse: boolean) {
  c.save()
  if (style === 'smash') {
    c.scale(1, 0.6)
    for (let i = 0; i < 3; i++)
      ring(c, 20 + (85 - i * 18) * ease(t), ink[2 - i], (8 - i * 2) * (1 - t))
  } else if (style === 'shot' || style === 'thrust') {
    c.rotate(-0.32)
    const x = 110 + ease(t) * 52
    const w = 16 * (1 - t)
    polygon(c, ink[1], -x, 0, 42, -w, x, 0, 42, w)
    polygon(c, white, -x, 0, 42, -w * 0.52, x, 0, 42, w * 0.52)
  } else {
    const claws = style === 'claw'
    c.scale(reverse ? -1 : 1, 1)
    c.rotate((claws ? 0.84 : -0.68) + t * 0.42)
    c.translate((ease(t) - 0.65) * 44, 0)
    for (let i = claws ? -1 : 0; i <= (claws ? 1 : 0); i++) {
      c.save()
      c.translate(-i * 13, i * 19)
      const len = (claws ? 128 : 155) * (0.85 + 0.15 * pulse(t))
      const w = (claws ? 16 : 26) * (1 - t)
      crescent(c, ink[0], len, w * 1.42)
      crescent(c, ink[1], len * 0.96, w * 1.26)
      crescent(c, ink[2], len * 0.93, w)
      crescent(c, white, len * 0.87, w * 0.65)
      c.restore()
    }
    if (!claws) {
      c.translate(18, 19)
      crescent(c, ink[2], 104, 6 * (1 - t))
    }
  }
  c.restore()
}

function fire(c: Pen, t: number) {
  for (let i = 0; i < 9; i++) {
    c.save()
    const x = (i % 2 ? 1 : -1) * (8 - i) * 7 * ease(t)
    c.translate(x, 26 - Math.abs(x) * 0.45 - 42 * t)
    c.rotate(x * 0.01)
    const h = (97 + ((i * 31) % 47)) * pulse(0.12 + t * 0.88)
    const w = (16 + i) * pulse(0.25 + t * 0.75)
    for (const color of [...inks.fire, white]) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(0, -h)
      c.bezierCurveTo(-w, -h * 0.57, w * 1.2, -h * 0.65, w, -w)
      c.arc(0, -w, w, 0, Math.PI)
      c.quadraticCurveTo(-w, -h * 0.54, 0, -h)
      c.fill()
      c.translate(0, -3)
      c.scale(0.76, 0.73)
    }
    c.restore()
  }
}

function ice(c: Pen, t: number) {
  for (let i = -3; i <= 3; i++) {
    c.save()
    c.translate(i * 11, 42)
    c.rotate(i * 0.23)
    const h = (141 - 20 * Math.abs(i)) * ease(Math.min(1, t * 3))
    c.translate(0, -h * t * t * 0.43)
    const w = (16 - Math.abs(i)) * (1 - t * t)
    polygon(c, inks.ice[0], 0, 0, -w, -0.72 * h, 0, -h, w, -0.72 * h)
    polygon(c, inks.ice[1], 0, 0, -w, -0.72 * h, 0, -h)
    polygon(c, inks.ice[2], 0, -h, -w, -0.72 * h, 0, -0.58 * h, w, -0.72 * h)
    polygon(c, white, 0, -h, -w, -0.72 * h, 0, -0.6 * h)
    polygon(c, white, 0, 0, w, -0.72 * h, 0, -0.58 * h)
    c.restore()
  }
}

function lightning(c: Pen, t: number) {
  c.lineJoin = 'bevel'
  for (const branch of [-1, 1, 0]) {
    c.beginPath()
    c.moveTo(0, 0)
    for (let i = 1; i <= 16; i++) {
      const x = branch * i * 8 + Math.sin(i * 7.1 + branch + Math.floor(t * 5)) * 18
      c.lineTo(x, -i * 20)
      if (i % 2) c.lineTo(x - 15, -i * 20 + 6)
    }
    for (const [index, color] of [...inks.bolt, white].entries()) {
      c.strokeStyle = color
      c.lineWidth = (4 - index) * (branch ? 1.9 : 5) * (1 - t)
      c.stroke()
    }
  }
}

/** What an attack of a nature looks like when nobody says fire, ice, bolts, light or darkness. */
export type Look = Element | Exclude<Nature, 'physical'>
export function lookOf({ natures, element }: { natures: readonly Nature[]; element?: Element }) {
  if (element) return element
  if (natures.includes('mind')) return 'mind'
  return natures.includes('magic') ? 'magic' : undefined
}

export function spell(c: Pen, t: number, look: Look) {
  c.save()
  switch (look) {
    case 'magic': {
      // A circle of runes stands up in the air and shoots stars out of its rim.
      c.save()
      c.scale(1, 2.2)
      seal(c, t * 1.6, inks.magic, 78 * ease(Math.min(1, t * 2)) * (1 - t * t * 0.5))
      c.restore()
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10 + 2.2 * t
        const r = 34 + 84 * ease(t)
        const size = (i % 2 ? 13 : 24) * pulse(t)
        glint(c, Math.cos(a) * r, Math.sin(a) * r, size, inks.magic[i % 2 ? 1 : 2])
      }
      break
    }
    case 'mind': {
      // Waves close in on the head and shake as they go.
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.3 + i / 4) % 1
        c.save()
        c.rotate(Math.sin(t * 26 + i) * 0.14)
        c.scale(1 + 0.18 * Math.sin(t * 19 + i * 2), 0.82)
        ring(c, 118 * (1 - u) + 10, inks.mind[0], 11 * pulse(u))
        ring(c, 118 * (1 - u) + 10, inks.mind[i % 2 ? 1 : 2], 6 * pulse(u))
        c.restore()
      }
      glow(c, inks.mind[1], 74 * pulse(t))
      glint(c, 0, 0, 46 * pulse(t), inks.mind[2])
      break
    }
    case 'fire':
      fire(c, t)
      break
    case 'ice':
      ice(c, t)
      break
    case 'bolt':
      lightning(c, t)
      break
    case 'holy': {
      const w = 65 * pulse(0.2 + t * 0.8)
      for (let i = -2; i <= 2; i++) {
        c.fillStyle = i ? '#ffea5488' : white
        c.fillRect((i - 0.36) * w * 0.46, -320, w * 0.35, 357)
      }
      glint(c, 0, 0, 87 * pulse(t), inks.holy[2])
      c.translate(0, 29)
      seal(c, t, inks.holy, 85 * ease(t))
      break
    }
    case 'dark': {
      const r = 55 * pulse(0.18 + t * 0.82)
      glow(c, inks.dark[0], 120)
      c.fillStyle = '#100721'
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.fill()
      ring(c, r, inks.dark[2], 3)
      c.rotate(t * 5)
      for (let i = 0; i < 5; i++) {
        c.rotate(tau / 5)
        c.beginPath()
        c.moveTo(0, r)
        c.quadraticCurveTo(r * 1.8, r, r * 1.4, -r * 1.4)
        c.quadraticCurveTo(r * 1.1, r * 0.53, 0, r)
        c.fillStyle = inks.dark[1]
        c.fill()
        ring(c, r + 13, white, 2, 0, 0.7)
      }
      glint(c, 0, 0, 33 * pulse(t), inks.dark[2])
      break
    }
  }
  c.restore()
}

export function shield(c: Pen, t: number, ink: Ink) {
  c.save()
  c.scale(0.65 + 0.5 * ease(t), 0.65 + 0.5 * ease(t))
  glow(c, ink[1], 84)
  for (const color of [ink[0], white, ink[1]]) {
    polygon(c, color, 0, -51, 44, -34, 37, 14, 25, 31, 0, 48, -25, 31, -37, 14, -44, -34)
    c.scale(0.92, 0.92)
  }
  polygon(c, ink[0], 0, -51, 44, -34, 37, 14, 25, 31, 0, 48)
  polygon(c, ink[2], 0, -31, 8, -8, 29, -3, 8, 3, 0, 30, -8, 3, -29, -3, -8, -8)
  glint(c, 0, -3, 20, white)
  c.restore()
}

export function statusInk(id: StatusId) {
  switch (id) {
    case 'poison':
    case 'plague':
    case 'toxic':
      return inks.poison
    case 'venom':
    case 'infection':
    case 'rot':
    case 'frog':
    case 'undead':
      return inks.venom
    case 'petrify':
    case 'armor':
    case 'guard':
    case 'parry':
    case 'rampart':
    case 'sunder':
    case 'shred':
    case 'pierce':
    case 'disarm':
    case 'fracture':
      return inks.steel
    case 'charm':
    case 'drain':
    case 'link':
    case 'echo':
    case 'grace':
    case 'cadence':
    case 'prism':
      return inks.rose
    case 'sleep':
    case 'stop':
    case 'confuse':
    case 'fear':
      return inks.dusk
    case 'arcana':
    case 'mana':
    case 'magicblade':
    case 'ward':
    case 'veil':
    case 'haze':
    case 'trap':
      return inks.magic
    case 'psyche':
    case 'will':
    case 'mindblade':
    case 'composure':
    case 'shaken':
    case 'seal':
      return inks.mind
    case 'mire':
    case 'rust':
    case 'thirst':
    case 'attrition':
      return inks.earth
    case 'might':
    case 'strength':
    case 'charge':
    case 'crit':
    case 'multi':
    case 'combo':
    case 'stun':
    case 'hunt':
    case 'barrage':
    case 'momentum':
    case 'fervor':
      return inks.blade
    case 'wet':
    case 'spring':
    case 'evade':
    case 'barrier':
    case 'reflect':
    case 'shelter':
    case 'haste':
    case 'resonance':
      return inks.tide
    case 'kindling':
    case 'mine':
    case 'burn':
    case 'bomb':
      return inks.fire
    case 'shatter':
    case 'chill':
    case 'freeze':
      return inks.ice
    case 'conductor':
    case 'static':
    case 'shock':
    case 'paralyze':
      return inks.bolt
    case 'bleed':
    case 'serration':
    case 'vulnerable':
    case 'mark':
    case 'backfire':
    case 'debt':
    case 'rage':
    case 'berserk':
      return inks.foe
    case 'doom':
    case 'curse':
    case 'blight':
    case 'blind':
      return inks.dark
    case 'immunity':
    case 'cap':
    case 'truesight':
    case 'ambition':
    case 'vigor':
    case 'guilt':
      return inks.holy
    case 'regen':
    case 'antidote':
    case 'mending':
    case 'leech':
      return inks.heal
    default:
      return inks[statuses[id].kind]
  }
}

// Direct healing. Recovery caused by a status uses that status's own painting.
export function recovery(c: Pen, t: number, floor: number) {
  const ink = inks.heal
  c.save()
  c.translate(0, floor)
  seal(c, t, ink, 56 * (0.55 + 0.45 * ease(t)))
  c.restore()
  for (let i = 0; i < 8; i++) {
    const u = Math.max(0, t * 1.35 - (i % 4) * 0.12)
    if (!u || u >= 1) continue
    c.save()
    c.translate((i % 2 ? 1 : -1) * (31 + ((i * 19) % 37)), floor - (floor * 2 + 46) * u)
    c.scale(pulse(u), pulse(u))
    c.fillStyle = ink[0]
    c.fillRect(-5, -13, 10, 26)
    c.fillRect(-13, -5, 26, 10)
    c.fillStyle = white
    c.fillRect(-3, -11, 6, 22)
    c.fillRect(-11, -3, 22, 6)
    c.restore()
  }
}

export function finale(c: Pen, t: number, ink: Ink) {
  c.save()
  c.rotate(t)
  for (let i = 0; i < 16; i++) {
    c.rotate(tau / 16)
    const w = pulse(t) * (i % 2 ? 12 : 24)
    const length = ease(t) * (i % 2 ? 240 : 167)
    polygon(c, `${ink[1]}88`, 0, 0, length, -w, length, w)
    polygon(c, white, 0, 0, length * 0.72, -w * 0.24, length * 0.72, w * 0.24)
  }
  c.restore()
  glow(c, ink[2], 120 * pulse(t))
  ring(c, ease(t) * 147, ink[2], 8 * (1 - t))
  sparks(c, t, ink, 64, 204)
}
