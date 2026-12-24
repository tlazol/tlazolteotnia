import { ease, glint, type Ink, inks, polygon, pulse, ring, tau, white } from './battle-art.ts'
import { emblem, type Pen, type StatusPainting } from './status-motion.ts'
import type { StatusId } from './statuses.ts'

const edge = '#181331'
const steel = '#90a4c4'
const gold = '#ffdb54'
const red = '#ff3858'
const acid = '#bdff53'
const sides = [-1, 1]
const arrive = (t: number) => ease(Math.min(1, t * 2.6))

/** Give thin lines a dark edge so they also read on the snow and sand stages. */
function line(c: Pen, color: string, width: number, ...points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.lineJoin = 'bevel'
  c.strokeStyle = edge
  c.lineWidth = width + 3
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function oval(c: Pen, color: string, x: number, y: number, w: number, h = w) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fill()
}

function drop(c: Pen, color: string, x: number, y: number, r: number) {
  polygon(c, edge, x - r - 1, y, x, y - r * 2.5, x + r + 1, y)
  oval(c, edge, x, y, r + 1)
  polygon(c, color, x - r, y, x, y - r * 2, x + r, y)
  oval(c, color, x, y, r)
  oval(c, white, x - r * 0.35, y - r * 0.35, r * 0.24)
}

function ripple(c: Pen, color: string, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(1, 0.34)
  ring(c, size, color, 4)
  c.restore()
}

function chain(c: Pen, x: number, y: number, angle: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  for (let i = -4; i <= 4; i++) {
    const h = i % 2 ? 3 : 10
    c.lineWidth = 7
    c.strokeStyle = edge
    c.strokeRect(i * 16 - 10, -h / 2, 20, h)
    c.lineWidth = 4
    c.strokeStyle = color
    c.strokeRect(i * 16 - 10, -h / 2, 20, h)
  }
  c.restore()
}

function shard(c: Pen, ink: Ink, x: number, y: number, angle: number, h: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  const w = h * 0.45
  polygon(c, ink[0], -w, 0, 0, -h, w, 0, 0, h)
  polygon(c, ink[1], -w, 0, 0, -h, 0, h)
  polygon(c, ink[2], -w, 0, 0, -h, w, 0, 0, -h * 0.26)
  c.restore()
}

function flame(c: Pen, x: number, y: number, h: number, wind: number) {
  c.save()
  c.translate(x, y)
  c.scale(h / 60, h / 60)
  for (const color of inks.fire) {
    polygon(c, color, 0, 0, -16, -15, -10, -39, -6, -28, wind, -60, 10, -33, 16, -17, 9, -4)
    c.scale(0.74, 0.73)
  }
  c.restore()
}

export const debuffArt = {
  // Damage and defence
  weak(c, t) {
    // The tip snaps off a falling sword.
    const fall = t * t * 66
    c.save()
    c.translate(-10, fall - 6)
    c.rotate(0.4 + 0.68 * t)
    line(c, '#d3434e', 10, 0, 17, 0, 44)
    line(c, gold, 8, -23, 20, 23, 20)
    polygon(c, steel, -10, 16, -10, -6, 2, -13, 0, -5, 10, -10, 10, 16)
    c.translate(arrive(t) * 10, -12 - 19 * pulse(t))
    c.rotate(t * 1.6)
    polygon(c, white, -10, 4, -10, -25, 0, -37, 10, -25, 10, 0, 0, 4, 2, -3)
    c.restore()
    for (const s of sides) {
      const x = s * 61
      const y = fall - 22
      line(c, red, 6, x - 12, y, x, y + 12, x + 12, y)
    }
  },
  blind(c, t, ink, floor) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + t * 4
      const r = 76 - arrive(t) * 31
      const x = Math.cos(a) * r
      const y = Math.sin(a) * 18 - floor * 0.56
      oval(c, ink[0], x, y, 17 + 5 * pulse(t))
      oval(c, '#170d31', x, y + 5, 16)
    }
    emblem(c, 'blind', 0, -floor * 0.56, 58)
  },
  vulnerable(c, t) {
    // Two halves of a red shield wrench apart along a jagged seam.
    for (const s of sides) {
      c.save()
      c.translate(s * 27 * ease(t), 42 * t * t)
      c.rotate(s * t * 0.72)
      c.scale(s, 1)
      polygon(c, edge, 0, -52, 43, -35, 38, 15, 0, 49, -8, 16, 4, 2, -7, -13)
      polygon(c, steel, 2, -49, 40, -33, 35, 14, 2, 44, -5, 17, 7, 2, -4, -13)
      polygon(c, s > 0 ? '#a51544' : red, 5, -41, 34, -29, 29, 11, 4, 33, -1, 18, 11, 2, 0, -13)
      line(c, gold, 3, 1, -48, -5, -13, 5, 2, -7, 16, 0, 46)
      c.restore()
      glint(c, s * 76 * ease(t), -34 * s * t, 14 * pulse(t), gold)
    }
  },
  sunder(c, t) {
    const strike = arrive(t)
    emblem(c, 'sunder', 42 * (1 - strike), -78 + strike * 76, 90, 1 - strike)
    for (let i = 0; i < 10; i++) {
      const r = ease(t) * 88
      shard(
        c,
        [edge, steel, white],
        Math.cos(i * 2.4) * r,
        14 + Math.sin(i * 2.4) * r * 0.56 + 55 * t * t,
        i + t * 5,
        10
      )
    }
  },
  expose(c, t, ink) {
    // Peel back the five elemental facets to uncover the weak spot.
    const colors = [inks.fire, inks.ice, inks.bolt, inks.holy, inks.dark]
    const open = arrive(t)
    for (const [i, facet] of colors.entries()) {
      const angle = (i * tau) / 5 + ease(t)
      const r = 22 + open * 38
      shard(c, facet, Math.sin(angle) * r, -Math.cos(angle) * r, angle + open * 1.2, 30)
    }
    ring(c, 25 * open, ink[1], 6)
    glint(c, 0, 0, 26 * open, gold)
  },
  wet(c, t, ink, floor) {
    for (let i = 0; i < 12; i++) {
      const x = ((i * 47) % 125) - 62
      const h = floor + 11 * Math.sin(i * 2.4)
      const u = (2 * t + i / 12) % 1
      if (u < 0.72) drop(c, ink[1], x, h - (0.72 - u) * 196, 5 + (i % 4))
      else ripple(c, ink[2], x, h, 88 * (u - 0.72))
    }
  },
  oil(c, t, _ink, floor) {
    emblem(c, 'oil', -49, -floor - 8, 60, 0.3 + 0.9 * pulse(t))
    for (let i = 0; i < 11; i++) {
      const u = (i / 11 + t * 1.6) % 1
      drop(c, '#553456', -26 + 54 * u, -floor + 2 * floor * u * u, 6 + 3 * u)
    }
    oval(c, '#221739', 11, floor, 62 * ease(t), 12)
    oval(c, '#b08ced', -9, floor - 4, 26 * ease(t), 2)
    oval(c, gold, 32, floor + 3, 17 * ease(t), 2)
  },
  mini(c, t, ink, floor) {
    const gap = 85 - 61 * arrive(t)
    for (const s of sides)
      for (const d of sides) {
        c.save()
        c.translate(0, floor * ease(t) * 0.55)
        c.scale(s, d)
        line(c, ink[2], 6, gap + 21, gap + 21, gap, gap)
        line(c, ink[2], 6, gap, gap + 21, gap, gap, gap + 21, gap)
        c.restore()
      }
    emblem(c, 'mini', 0, floor * ease(t) * 0.55, 88 - 54 * arrive(t))
  },

  // Ongoing damage
  poison(c, t, ink, floor) {
    for (let i = 0; i < 13; i++) {
      const u = (t + i / 13) % 1
      const x = 49 * Math.sin(i * 2.4) + 6 * Math.sin(7 * t + i)
      const y = floor - 128 * u
      const r = (9 + (i % 7)) * pulse(u)
      oval(c, ink[0], x, y, r + 1)
      oval(c, ink[1], x, y, r * 0.85)
      oval(c, white, x - r * 0.3, y - r * 0.34, r * 0.24)
      oval(c, ink[2], x + r * 0.35, y + r * 0.4, r * 0.16)
    }
  },
  venom(c, t, ink) {
    for (const s of sides) {
      const x = 68 - 26 * arrive(t)
      const y = -76 + 55 * arrive(t)
      polygon(c, ink[0], s * x, y, s * (x + 23), y - 14, s * (x + 9), y + 52)
      polygon(c, acid, s * (x + 3), y + 2, s * (x + 20), y - 9, s * (x + 9), y + 44)
      drop(c, acid, s * (x + 9), y + 47 + 45 * t * t, 6)
    }
    emblem(c, 'venom', 0, 20 - 43 * t, 84 * arrive(t))
  },
  burn(c, t, _ink, floor) {
    for (let i = -3; i <= 3; i++) {
      const wave = Math.sin(10 * t + i * 4)
      const h = (i === 0 ? 52 : 88) + wave * 18
      flame(c, i * 16, floor - 13 * t, h * pulse(0.22 + 0.78 * t), 14 * wave)
      oval(c, gold, i * 18 + 5 * wave, floor - 75 - 50 * t, 3, 5)
    }
  },
  bleed(c, t, ink) {
    const r = 62 * arrive(t)
    polygon(c, ink[0], -r, r * 0.54, 7, -10, r, -r * 0.54, -6, 12)
    polygon(c, red, -r, r * 0.54, 0, -6, r, -r * 0.54, 0, 6)
    for (let i = -2; i <= 2; i++) {
      const x = i * r * 0.35
      drop(c, red, x, -x * 0.54 + t * t * (52 + 20 * Math.cos(i * 4)), 9 - Math.abs(i))
    }
  },
  shock(c, t, ink) {
    for (const s of sides) {
      const x = s * (50 + 22 * ease(t))
      line(c, ink[2], 5, 0, 0, x * 0.5, -12, x * 0.4, 13, x, -12 * s - 22 * t)
    }
    emblem(c, 'shock', 0, -42 + 42 * arrive(t), 114, 0.2 - t * 0.4)
  },
  leech(c, t, _ink, floor) {
    for (const s of sides) {
      const x = s * (85 - 60 * arrive(t) + 28 * t)
      const y = s * floor * 0.5 + 10 * Math.sin(t * 8)
      line(c, '#de3976', 9, x, y, x + s * 26, y - 24, x + s * 38, y - 4, x + s * 60, y - 26)
      emblem(c, 'leech', x, y, 57, s * 0.6)
      drop(c, red, x, y + 21 + 24 * t, 6)
    }
  },
  plague(c, t, ink) {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + t * 2.5
      const x = 54 * Math.cos(a)
      const y = 45 * Math.sin(a) - 18 * t
      oval(c, ink[0], x, y, 18)
      emblem(c, 'plague', x, y, 38 + 6 * Math.sin(i + t * 9), i - t * 4)
    }
  },
  bomb(c, t, _ink, floor) {
    const y = floor - 32 - 62 * (1 - arrive(t)) - Math.abs(Math.sin(t * 9)) * 23 * (1 - t)
    emblem(c, 'bomb', 0, y, 82)
    glint(c, 26, y - 27, 12 + 5 * pulse(t), gold)
    for (let i = 0; i < 7; i++) {
      const r = ((1 + i / 7 + t * 2) % 1) * 39
      oval(c, i % 2 ? red : gold, 26 + r * Math.cos(i), y - 27 + r * Math.sin(i), 3)
    }
  },
  doom(c, t, ink) {
    // The scythe sweeps across the dial toward midnight.
    const angle = -2.6 * (1 - ease(t))
    ring(c, 60, ink[0], 11)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      ring(c, 60, i ? ink[2] : red, i ? 6 : 12, a - 0.05, 0.1)
    }
    ring(c, 68, ink[1], 4, angle - 2.9, 1.34)
    emblem(c, 'doom', 0, 0, 108, angle)
  },
  noheal(c, t) {
    const span = 51 * arrive(t)
    for (const color of [edge, '#46ee96']) {
      const w = color === edge ? 14 : 10
      c.fillStyle = color
      c.fillRect(-w, -w - 22, w * 2, w * 2 + 44)
      c.fillRect(-w - 22, -w, w * 2 + 44, w * 2)
    }
    ring(c, 47, edge, 11)
    ring(c, 47, red, 7)
    line(c, red, 9, -span, span, span, -span)
  },
  undead(c, t, _ink, floor) {
    for (let i = -1; i <= 1; i++) {
      const x = 48 * i
      const y = floor - (i === 0 ? 4 : 14)
      oval(c, edge, x, y, 30, 8)
      const h = arrive(t) * (i === 0 ? 62 : 42)
      line(c, '#189f93', 16, x, y, x, y - h * 0.5)
      emblem(c, 'undead', x, y - h * 0.7, 65, 0.28 * i + 0.15 * Math.sin(t * 9))
    }
  },

  // Interruptions and changes of behaviour
  stun(c, t, _ink, floor) {
    const y = -floor - 4
    ripple(c, '#7ff8ff', 0, y, 58)
    for (let i = 0; i < 3; i++) {
      const a = t * tau + (i * tau) / 3
      const x = Math.cos(a) * 58
      const h = y + Math.sin(a) * 18
      const r = 16 + Math.sin(a) * 4
      c.save()
      c.translate(x, h)
      c.rotate(t * tau + i)
      const points: number[] = []
      for (let j = 0; j < 10; j++) {
        const length = j % 2 ? r * 0.48 : r
        points.push(Math.sin((j * tau) / 10) * length, -Math.cos((j * tau) / 10) * length)
      }
      polygon(c, edge, ...points)
      c.scale(0.8, 0.8)
      polygon(c, gold, ...points)
      glint(c, -2, -3, 5, white)
      c.restore()
    }
  },
  freeze(c, t, ink, floor) {
    // Raise a translucent block from its base. The front seam stays off the face.
    const base = floor + 6
    const top = base - (2 * floor + 21) * arrive(t)
    const w = floor * 0.45 + 33
    polygon(
      c,
      '#50ceff45',
      -w,
      base - 22,
      -w,
      top,
      w - 20,
      top,
      w,
      top + 20,
      w,
      base,
      -w + 20,
      base
    )
    polygon(c, '#5ae9ff88', -w, top, w - 20, top, w, top + 20, -w + 20, top + 20)
    polygon(c, '#368edaaa', -w, top, -w + 20, top + 20, -w + 20, base, -w, base - 22)
    line(
      c,
      ink[2],
      4,
      -w,
      base - 22,
      -w,
      top,
      w - 20,
      top,
      w,
      top + 20,
      w,
      base,
      -w + 20,
      base,
      -w,
      base - 22
    )
    line(c, white, 3, -w, top, -w + 20, top + 20, w, top + 20)
    line(c, white, 3, -w + 20, base, -w + 20, top + 20)
    for (const s of sides) {
      shard(c, ink, s * w, base - 27, s * 0.42, 37 * arrive(t))
      glint(c, s * (w - 12), s < 0 ? top + 15 : base - 9, 13 * pulse(t), ink[2])
    }
  },
  sleep(c, t, _ink, floor) {
    emblem(c, 'sleep', -40, -floor - 10 * t, 56, -t * 0.55)
    for (let i = 0; i < 3; i++) {
      const u = (i / 3 + t * 0.67) % 1
      const y = -floor * 0.4 - 72 * u
      const x = 21 + 40 * u + 9 * Math.sin(8 * u)
      const r = 7 + 8 * u
      line(c, i % 2 ? white : '#85eaff', 5, x - r, y - r, x + r, y - r, x - r, y + r, x + r, y + r)
    }
  },
  paralyze(c, t, ink, floor) {
    // Pin both sides between jagged prongs.
    for (const s of sides) {
      for (let i = 0; i < 2; i++) {
        const x = s * (30 + 24 * i + 5 * Math.sin(21 * t))
        const h = floor + 24 - i * 14
        line(
          c,
          ink[2 - i],
          6,
          x,
          -h,
          x - 12,
          -h * 0.4,
          x + 9,
          -h * 0.49,
          x - 8,
          5,
          x + 11,
          1,
          x - 7,
          h * 0.65,
          x + 10,
          h * 0.5,
          x,
          h
        )
      }
    }
  },
  petrify(c, t, _ink, floor) {
    for (let i = -3; i <= 3; i++) {
      const x = 16 * i
      const y = floor - (16 + (3 - Math.abs(i)) * 10) * arrive(t)
      polygon(c, edge, x - 9, floor, x - 10, y, x - 4, y - 8, x + 9, y, x + 9, floor)
      polygon(c, steel, x - 7, floor - 2, x - 8, y, x - 4, y - 6, x + 7, y, x + 7, floor - 2)
      polygon(c, '#50607d', x + 1, floor - 2, x - 4, y - 6, x + 7, y, x + 7, floor - 2)
      shard(c, [edge, steel, white], x * 1.45, floor - 44 * pulse(t) - i * i * 2, i + t * 3, 8)
    }
    emblem(c, 'petrify', 0, -44 + 28 * arrive(t), 61)
  },
  confuse(c, t, ink, floor) {
    const y = -floor - 8
    const spiral: number[] = []
    for (let i = 0; i < 55; i++) {
      const angle = 0.32 * i - t * 7
      spiral.push(Math.cos(angle) * i * 0.67, y + Math.sin(angle) * i * 0.53)
    }
    line(c, ink[2], 5, ...spiral)
    for (const s of sides) {
      const x = 50 * s + 6 * Math.cos(t * 8)
      const h = y + 17 * Math.sin(t * 7) * s
      line(
        c,
        gold,
        6,
        x - 10,
        h - 6,
        x - 8,
        h - 13,
        x + 7,
        h - 13,
        x + 11,
        h - 3,
        x,
        h + 4,
        x,
        h + 10
      )
      oval(c, gold, x, h + 18, 4)
    }
  },
  charm(c, t, _ink, floor) {
    for (let i = 0; i < 7; i++) {
      const u = (t * 0.85 + i / 7) % 1
      const a = u * 4 + i * 2.4
      const x = Math.sin(a) * (42 + u * 15)
      const y = floor - (floor * 2 + 77) * u
      emblem(c, 'charm', x, y, 19 + 30 * pulse(u), Math.sin(a) * 0.4)
    }
  },
  silence(c, t, ink, floor) {
    // Squeeze a pair of sound waves down to a flat line.
    for (const s of sides)
      for (let i = 0; i < 7; i++) {
        const x = s * (31 + i * 8)
        const h = 3 + (1 - ease(t)) * (24 + 21 * Math.cos(i * 2 + t * 8))
        line(c, ink[2], 4, x, -h, x, h)
      }
    emblem(c, 'silence', 0, -floor * 0.4, 74 * arrive(t))
  },
  frog(c, t, _ink, floor) {
    const hop = Math.abs(Math.sin(t * tau)) * (1 - t)
    const y = floor - 33 - 62 * hop
    oval(c, '#44984f', 0, floor, 49, 12)
    oval(c, '#9fec62', 0, floor - 4, 44, 9)
    ripple(c, '#67ffe2', 0, floor, 54 + 23 * t)
    for (const s of sides) drop(c, '#79e9ff', s * (36 + 34 * t), floor - 48 * hop, 6)
    emblem(c, 'frog', 0, y, 77 + 14 * hop, 0.14 * Math.sin(t * tau))
  },
  fear(c, t, ink, floor) {
    for (const s of sides) {
      const x = s * (88 - 44 * arrive(t) + 3 * Math.sin(t * 19))
      const y = -floor + 17 * Math.sin(t * 5) * s
      emblem(c, 'fear', x, y, 60, 0.33 * s)
      for (let i = 0; i < 3; i++) {
        const h = y + 27 + 12 * i
        line(c, ink[2], 4, x - 13, h, x + 5, h + 5, x + 16, h - 4)
      }
    }
  },

  // Elemental weaknesses, armour, and traps
  frostbite(c, t, ink) {
    c.save()
    c.rotate(ease(t) * 1.3)
    const r = 69 * arrive(t)
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6)
      line(c, ink[2], 5, 0, -9, 0, -r)
      line(c, white, 4, -14, -r + 6, 0, -r + 22, 14, -r + 6)
      shard(c, ink, 0, -r, 0, 12)
    }
    c.restore()
  },
  eclipse(c, t) {
    const y = -30
    const x = -82 + 107 * ease(t)
    oval(c, gold, 0, y, 37)
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14 + t
      shard(c, inks.fire, Math.sin(a) * 51, y - Math.cos(a) * 51, a, 14 - 7 * t)
    }
    oval(c, '#1d1236', x, y, 35)
    glint(c, -26, y + 24, 13 * pulse(t), gold)
  },
  judgment(c, t, _ink, floor) {
    const y = floor - 123 + 95 * arrive(t)
    ripple(c, gold, 0, y - 50, 51)
    for (const i of [-2, -1, 1, 2]) {
      const x = 27 * i
      polygon(c, '#ffde6388', x - 6, y - 47, x + 6, y - 47, x, floor)
    }
    emblem(c, 'judgment', 0, y, 92)
  },
  conductor(c, t, ink, floor) {
    const y = floor - 71 * arrive(t)
    line(c, steel, 7, 0, floor, 0, y)
    line(c, steel, 6, -23, floor, 0, floor - 17, 23, floor)
    oval(c, white, 0, y, 10)
    for (const s of sides) {
      const x = s * (65 + 12 * Math.sin(t * 12))
      line(c, ink[2], 5, x, y - 54, x * 0.48, y - 15, x * 0.76, y - 12, 0, y)
    }
    glint(c, 0, y, 20 * pulse(t), gold)
  },
  brittle(c, t, ink) {
    // Cracks propagate through a thin shell, then stop at the edge.
    const r = 65 * arrive(t)
    for (let i = 0; i < 6; i++) {
      c.save()
      c.rotate((i * tau) / 6)
      line(c, ink[2], 3, 0, 0, -9, -r * 0.34, 7, -r * 0.61, -5, -r)
      line(c, white, 2, 7, -r * 0.61, 25, -r * 0.65, 31, -r * 0.81)
      c.restore()
    }
    ring(c, 64, steel, 2)
  },
  fracture(c, t) {
    for (let i = 0; i < 16; i++) {
      const a = 2.4 * i
      const r = (46 + ((i * 31) % 46)) * ease(t)
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r + 56 * t * t
      shard(c, [edge, steel, white], x, y, a + 4 * t, 9 + (i % 9))
    }
    for (const s of sides) {
      const r = 53 * arrive(t)
      polygon(c, gold, 0, -10, s * r, 4, 0, 11, -s * 8, 42 * t)
    }
  },
  mark(c, t) {
    const radius = 90 - 54 * arrive(t)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + t * 0.6
      ring(c, radius, edge, 9, a + 0.2, 1.15)
      ring(c, radius, red, 5, a + 0.2, 1.15)
      const x = Math.cos(a)
      const y = Math.sin(a)
      line(c, red, 5, x * (radius + 22), y * (radius + 22), x * (radius - 20), y * (radius - 20))
    }
    oval(c, white, 0, 0, 5)
  },
  mine(c, t, _ink, floor) {
    const y = floor + 41 - 56 * arrive(t)
    ripple(c, red, 0, floor, 76 - 38 * t)
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      shard(c, inks.foe, 65 * Math.cos(a), floor + 15 * Math.sin(a), a, 9 * arrive(t))
    }
    emblem(c, 'mine', 0, y, 77)
  },
  trap(c, t, ink) {
    for (const s of sides) {
      const y = s * (85 - 53 * arrive(t))
      line(c, ink[1], 6, -58, y, 58, y)
      for (let i = -3; i <= 3; i++) {
        const x = i * 16 + s * 4
        polygon(c, ink[2], x - 7, y, x, y - s * 22, x + 7, y)
      }
    }
    emblem(c, 'trap', 0, 0, 57, 1.8 * ease(t))
  },
  kindling(c, t, _ink, floor) {
    const x = 62 - 104 * ease(t)
    line(c, '#bc6738', 8, x - 26, floor, x, 0)
    flame(c, x, 7, 57 * arrive(t), 12 * Math.sin(8 * t))
    for (let i = 0; i < 14; i++) {
      const u = (t + i / 14) % 1
      glint(c, x + 71 * u, -62 * u + 8 * Math.sin(i), 7 * pulse(u), gold)
    }
  },
  shatter(c, t, ink, floor) {
    for (let i = 0; i < 11; i++) {
      const x = i * 12 - 60
      const y = floor - (i % 3) * 17
      const hit = Math.min(1, t * (2 + (i % 4) * 0.45))
      shard(c, ink, x, y - 119 * (1 - hit * hit), 0, 32 - hit * hit * 16)
      if (hit === 1) {
        for (const s of sides) shard(c, ink, x + s * t * 18, y - pulse(t) * 33, t * s * 3, 10)
      }
    }
  },
  static(c, t, ink) {
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7 + t * 3
      const x = Math.cos(a) * 63
      const y = Math.sin(a) * 48
      const k = 0.4 + 0.15 * Math.sin(i + 14 * t)
      line(c, ink[2], 3, x, y, x * 0.66 - y * 0.15, y * 0.66 + x * 0.15, x * k, y * k)
      oval(c, ink[1], x, y, 8)
      glint(c, x, y, 8, white)
    }
  },

  // Penalties and seals
  attrition(c, t, ink, floor) {
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const y = floor - 18 * i
        const x = s * 46
        const lost = Math.max(0, 5 * t - 4 + i)
        if (lost > 0) {
          shard(c, ink, x + s * lost * 9, y + lost * lost * 9, lost * 2, 10)
        } else {
          line(c, ink[1], 10, x - 13, y, x + 13, y)
        }
      }
    }
    emblem(c, 'attrition', 0, 58 * t - 27, 62)
  },
  haze(c, t, ink, floor) {
    for (let i = 0; i < 6; i++) {
      const y = floor - 16 * i
      const x = 25 * Math.sin(i * 3 + 5 * t)
      for (let j = -3; j <= 3; j++) {
        oval(
          c,
          `${ink[i % 2]}99`,
          x + 18 * j,
          y + 3 * Math.cos(j + t * 9),
          22,
          6 + 3 * Math.cos(i + j)
        )
      }
    }
    emblem(c, 'haze', -21 * Math.sin(t * 5), -16, 52)
  },
  backfire(c, t, ink) {
    // A short shot doubles back on the caster.
    const x = 72 * pulse(Math.min(1, t * 1.7))
    const y = -46 * pulse(t)
    const r = 33 * arrive(t)
    line(c, ink[1], 6, 0, 17, x, 17, x + 13, 0, x, y, 0, y)
    polygon(c, gold, -13, y, 10, y - 13, 10, y + 13)
    flame(c, 0, 10, 2 * r, 14)
  },
  disarm(c, t, ink) {
    const x = 82 - 62 * arrive(t)
    for (const s of sides) {
      emblem(c, 'might', s * x, 38 * t, 74, s * (0.56 + t) - 0.79)
      const y = 44 - 48 * arrive(t)
      chain(c, 0, s * y, s * 0.62, ink[1])
    }
    glint(c, 0, 0, 14 * pulse(t), red)
  },
  seal(c, t, ink) {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + 1.1 * ease(t)
      const r = 86 - 58 * arrive(t)
      shard(c, ink, Math.cos(a) * r, Math.sin(a) * r, a, 25 - 10 * t)
      ring(c, r + 8, ink[1], 4, a, 1.14)
    }
    emblem(c, 'seal', 0, 0, 68)
  },
  curse(c, t, ink) {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + t
      ring(c, 77 - 27 * arrive(t), ink[1], 7, a, 1.84)
      for (let j = 0; j < 4; j++) {
        const b = a + j * 0.48
        shard(c, ink, 49 * Math.sin(b), -49 * Math.cos(b), b + 0.35, 23 * arrive(t))
      }
    }
    emblem(c, 'curse', 0, 0, 71)
  },
  insomnia(c, t, ink, floor) {
    const y = -floor * 0.79
    const h = 26 * arrive(t)
    polygon(c, edge, -59, y, -21, y - h - 4, 21, y - h - 4, 59, y, 21, y + h + 4, -21, y + h + 4)
    polygon(c, '#ffdfed', -49, y, -20, y - h, 20, y - h, 49, y, 20, y + h, -20, y + h)
    const x = Math.sin(10 * t) * 17
    oval(c, ink[1], x, y, 21, h)
    oval(c, edge, x, y, 12, h * 0.76)
    oval(c, white, x - 6, y - 8, 4)
    for (let i = -2; i <= 2; i++) {
      line(c, ink[2], 4, i * 15, y - h + 3, i * 22, y - h - 12)
    }
  },
  countdown(c, t, _ink) {
    const d = (1 - arrive(t)) * 53
    for (const s of sides) chain(c, s * d, 0, s * 0.75, steel)
    emblem(c, 'countdown', 0, 0, 65, Math.PI * arrive(t))
  },

  // Gradual decay
  rust(c, t, ink, floor) {
    emblem(c, 'rust', 0, 0, 92, t * 0.65)
    for (let i = 0; i < 18; i++) {
      const u = (i / 18 + t) % 1
      const x = Math.sin(i * 2.4) * (30 + 44 * u)
      const y = (floor + 33) * u * u - (i % 5) * 9
      c.fillStyle = ink[i % 3]
      c.fillRect(x, y, 6 + (i % 5), 5)
    }
  },
  rot(c, t, ink, floor) {
    const width = 61 - 24 * ease(t)
    line(c, steel, 10, -width, floor, width, floor)
    for (let i = -1; i <= 1; i++) {
      const u = (t * 1.65 + i / 3 + 1) % 1
      const x = i * 34
      const y = floor - (1 - u * u) * 92
      drop(c, ink[1], x, y, 10)
      oval(c, acid, x, floor, 18 * ease(t), 6)
      oval(c, '#b8fc6599', x + 7, floor - 40 * u, 8 * pulse(u))
    }
  },
  infection(c, t, ink) {
    // One cell becomes two, then four.
    const split = arrive(t)
    const divide = arrive(Math.max(0, t - 0.28))
    for (const s of sides)
      for (const d of sides) {
        const x = s * 39 * split
        const y = d * 32 * divide
        const r = 36 - 15 * split - 5 * divide
        oval(c, ink[0], x, y, r + 3)
        oval(c, ink[1], x, y, r)
        oval(c, ink[0], x + s * 4, y + d * 5, r * 0.46)
        oval(c, white, x - r * 0.42, y - r * 0.46, r * 0.19)
      }
  },
  blight(c, t, ink, floor) {
    for (let i = -2; i <= 2; i++) {
      const x = 26 * i
      const y = -floor - 51 + 43 * arrive(t)
      const tip = y + (80 - 9 * Math.abs(i)) * arrive(t)
      polygon(c, ink[0], x - 13, y, x, y - 19, x + 13, y, x, tip)
      polygon(c, ink[1], x - 8, y, x, y - 13, x, y + 42)
      glint(c, x, y, 9, ink[2])
    }
    emblem(c, 'blight', 0, -floor + 34 * t, 62)
  },
  chill(c, t, ink, floor) {
    for (const s of sides)
      for (let i = 0; i < 3; i++) {
        const path: number[] = []
        for (let j = 0; j < 18; j++) {
          const x = s * (31 + i * 16 + 5 * Math.sin(j * 1.4 + t * 14))
          path.push(x, floor - j * 6 - 28 * t)
        }
        line(c, i === 1 ? white : ink[2], 3, ...path)
      }
  },
  debt(c, t) {
    const y = -55 + 49 * arrive(t)
    emblem(c, 'debt', 0, y, 93, 0.28 - 0.4 * ease(t))
    drop(c, red, 22, y + 15 + 52 * t * t, 11)
    for (const s of sides) {
      const x = s * 46
      line(c, red, 4, x - 14, y + 20 * t, x, y + 11 + 20 * t, x + 14, y + 20 * t)
    }
  },
  peril(c, t, ink) {
    for (let i = 0; i < 3; i++) {
      const r = 64 + ((i * 13 + 38 * t) % 39)
      line(c, i === 1 ? gold : ink[1], 4, 0, -r, r, r * 0.7, -r, r * 0.7, 0, -r)
    }
    emblem(c, 'peril', 0, 0, 72 + 21 * pulse(t))
  },
  thirst(c, t, _ink, floor) {
    // The pool evaporates, leaving cracked earth.
    oval(c, '#4ed5fb', 0, floor, 74 * (1 - ease(t)), 14 * (1 - ease(t)))
    for (let i = -2; i <= 2; i++) {
      const x = i * 28
      line(c, '#aa6531', 4, x, floor, x + 15 * ease(t), floor + 7, x + 22 * ease(t), floor - 7)
      drop(c, '#66d9ff', x, floor - (69 + i * 12) * t, 11 * (1 - t))
    }
    emblem(c, 'thirst', 0, 0, 62)
  },
  mire(c, t, ink, floor) {
    oval(c, ink[0], 0, floor, 79 * arrive(t), 18)
    for (let i = -4; i <= 4; i++) {
      const x = 15 * i
      const h = 22 + 14 * Math.sin(i * 3 + t * 6)
      const y = floor - h * arrive(t)
      polygon(c, ink[1], x - 13, floor, x - 8, y, x + 8, y, x + 12, floor)
      oval(c, ink[1], x, y, 8)
      oval(c, ink[2], x - 2, y - 4, 5, 2)
    }
    ripple(c, ink[2], 0, floor, 48 + 27 * t)
  }
} satisfies Partial<Record<StatusId, StatusPainting>>
