import { inks, polygon, pulse, tau, white } from './battle-art.ts'
import { buffArt } from './buff-art.ts'
import { debuffArt } from './debuff-art.ts'
import type { StatusAmounts } from './engine.ts'
import { emblem, type Pen, type StatusPainting } from './status-motion.ts'
import { type StatusId, statuses, statusIds } from './statuses.ts'

export const statusArt: Record<StatusId, StatusPainting> = { ...buffArt, ...debuffArt }

// Recolor the sprite by luminance, keeping the outline and the shading intact.
// The last channel is the fraction to replace. Hits can still flash over it.
function tint(s: StatusAmounts) {
  if (s.petrify) return [0.72, 0.84, 1, 1]
  if (s.freeze) return [0.09, 1.35, 2.5, 0.8]
  if (s.undead) return [0.2, 1.5, 0.85, 0.72]
  if (s.blind) return [0.18, 0.08, 0.48, 0.76]
  if (s.venom) return [1.24, 1.95, 0.02, 0.44]
  if (s.poison) return [1.55, 0.07, 2, 0.45]
  if (s.burn) return [2.4, 0.42, 0.02, 0.46]
  return [0, 0, 0, 0]
}

// Compact, looping signs on the target. A poison bubble must still be visible
// while another skill lands. Do not replay the full application animation here.
type Sign = (c: Pen, time: number, floor: number, radius: number) => void
const signs: Partial<Record<StatusId, Sign>> = {
  stun(c, time, floor, radius) {
    const k = radius / 58
    c.scale(k, k * 0.78)
    debuffArt.stun(c, (time * 0.46) % 1, inks.blade, floor / (k * 0.78))
  },
  sleep(c, time, floor, radius) {
    for (let i = 0; i < 3; i++) {
      const u = (time * 0.58 + i / 3) % 1
      const r = 3 + u * 5
      const x = radius - 14 + u * 30
      const y = -floor * (0.32 + u * 0.92)
      c.beginPath()
      c.moveTo(x - r, y - r)
      c.lineTo(x + r, y - r)
      c.lineTo(x - r, y + r)
      c.lineTo(x + r, y + r)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      for (const color of ['#181331', white]) {
        c.lineWidth = color === white ? 3 : 6
        c.strokeStyle = color
        c.stroke()
      }
    }
  },
  freeze(c, time, floor, radius) {
    c.scale(radius / (floor * 0.45 + 33), 1)
    debuffArt.freeze(c, 0.66 + 0.2 * Math.sin(time * 3), inks.ice, floor)
  },
  paralyze(c, time, floor, radius) {
    for (const side of [-1, 1]) {
      const x = side * (radius + 3 * Math.sin(time * 8))
      const y = -floor * 0.75
      polygon(
        c,
        '#48205b',
        x + 3,
        y - 3,
        x - 14,
        0,
        x - 2,
        0,
        x - 8,
        -y,
        x + 14,
        -10,
        x + 3,
        -9,
        x + 11,
        y - 3
      )
      polygon(
        c,
        '#fff051',
        x + 5,
        y,
        x - 10,
        -3,
        x + 2,
        -3,
        x - 4,
        -y - 11,
        x + 10,
        -7,
        x,
        -6,
        x + 8,
        y
      )
    }
  },
  poison(c, time, floor, radius) {
    for (let i = 0; i < 6; i++) {
      const u = (time * 0.72 + i / 6) % 1
      const x = (i % 2 ? 1 : -1) * (radius * 0.84 + Math.sin(u * 9 + i) * 8)
      const y = floor * (0.84 - 2.4 * u)
      const r = (6 + (i % 4)) * pulse(u)
      c.fillStyle = inks.poison[1]
      c.strokeStyle = inks.poison[0]
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, y, r, 0, tau)
      c.fill()
      c.stroke()
      c.fillStyle = white
      c.fillRect(x - 0.5 * r, y - 0.55 * r, 0.54 * r, 0.46 * r)
    }
  },
  burn(c, time, floor, radius) {
    for (let i = -2; i <= 2; i++) {
      const wave = Math.sin(time * 7 + i * 4)
      const h = 24 + 9 * wave
      emblem(c, 'burn', i * radius * 0.43, floor - h / 3, h, wave * 0.18)
    }
  },
  bleed(c, time, floor, radius) {
    for (let i = 0; i < 3; i++) {
      const u = (time * 0.83 + i / 3) % 1
      emblem(c, 'bleed', (i - 1) * radius * 0.6, (1.56 * u * u - 0.47) * floor, 20 * pulse(u))
    }
  }
}

/** Compute once per contact. Keep the face clear and the HUD authoritative for
 * amounts. Action penalties have priority when many icons share a shoulder. */
export function statusLook(amounts: StatusAmounts) {
  const loops: [StatusId, Sign][] = []
  const marks: StatusId[] = []
  for (const id of statusIds) {
    if (!amounts[id]) continue
    const sign = signs[id]
    if (sign) loops.push([id, sign])
    else if (statuses[id].family === '行動') marks.unshift(id)
    else marks.push(id)
  }
  return {
    combo: amounts.combo ?? 0,
    tint: tint(amounts),
    scale: amounts.mini ? 0.55 : 1,
    still: !!(amounts.petrify || amounts.freeze),
    visible: loops.length > 0 || marks.length > 0,
    draw(
      c: Pen,
      time: number,
      floor: number,
      radius: number,
      enemy: boolean,
      applying: ReadonlyMap<StatusId, number>
    ) {
      for (const [id, sign] of loops) {
        c.save()
        c.globalAlpha = applying.get(id) ?? 1
        sign(c, time, floor, radius)
        c.restore()
      }
      const count = Math.min(4, marks.length)
      const size = Math.min(30, Math.max(24, floor * 0.55))
      for (let i = 0; i < count; i++) {
        const id = marks[i]
        const corner = (enemy ? 1 : -1) * (i < 2 ? 1 : -1)
        const y = -floor + (i % 2) * size
        const wave = Math.sin(time * 3 + i * 2)
        const x = corner * (radius + size * 0.36)
        const angle = id === 'confuse' ? time * 2 : wave * 0.1
        const zoom = id === 'charm' ? 1 + 0.16 * wave : 1
        c.globalAlpha = applying.get(id) ?? 1
        emblem(c, id, x, y + wave * 3, size * zoom, angle)
      }
    }
  }
}
