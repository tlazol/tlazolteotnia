import {
  ease,
  glint,
  type Ink,
  inks,
  polygon,
  pulse,
  ring,
  shield,
  tau,
  white
} from './battle-art.ts'
import { emblem, type Pen, type StatusPainting } from './status-motion.ts'
import type { StatusId } from './statuses.ts'

const arrive = (t: number) => ease(Math.min(1, Math.max(0, t * 2)))
const sides = [-1, 1]

function line(c: Pen, color: string, width: number, ...points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

function bead(c: Pen, ink: Ink, x: number, y: number, r: number) {
  c.fillStyle = ink[1]
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = ink[0]
  c.stroke()
  c.fillStyle = white
  c.fillRect(x - r * 0.6, y - r * 0.6, r * 0.6, r * 0.6)
}

// Rotate around the hilt so a pair of blades can cross or fan out.
function sword(c: Pen, ink: Ink, x: number, y: number, angle: number, size = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  polygon(c, ink[0], -9, 0, -9, -56, 0, -74, 9, -56, 9, 0)
  polygon(c, ink[1], -7, 0, -7, -55, 0, -69, 7, -55, 7, 0)
  polygon(c, white, -7, 0, -7, -55, 0, -69, -1, 0)
  polygon(c, ink[2], 7, -55, 7, 0, 1, 0)
  line(c, ink[0], 9, 0, 0, 0, 19)
  line(c, ink[0], 11, -17, -3, 0, 0, 17, -3)
  line(c, ink[2], 6, -17, -4, 0, -1, 17, -4)
  bead(c, ink, 0, 0, 6)
  c.restore()
}

function cross(c: Pen, ink: Ink, x: number, y: number, r: number) {
  for (const width of [r, r * 0.6]) {
    c.fillStyle = width === r ? ink[0] : ink[2]
    c.fillRect(x - r, y - width / 2, 2 * r, width)
    c.fillRect(x - width / 2, y - r, width, 2 * r)
  }
}

function flame(c: Pen, ink: Ink, x: number, y: number, h: number, wind: number) {
  c.save()
  c.translate(x, y)
  c.scale(h / 40, h / 40)
  for (const color of ink) {
    polygon(c, color, 0, 0, -12, -11, -9, -25, -5, -19, wind, -40, 12, -15, 9, -5)
    c.scale(0.71, 0.78)
  }
  c.restore()
}

function bolt(c: Pen, ink: Ink, x: number, y: number, length: number) {
  const path = [x, y, x - 10, y + length * 0.57, x + 8, y + length * 0.44, x - 5, y + length]
  c.lineJoin = 'bevel'
  line(c, ink[0], 13, ...path)
  line(c, ink[1], 9, ...path)
  line(c, white, 4, ...path)
}

function ripple(c: Pen, ink: Ink, y: number, r: number) {
  c.save()
  c.translate(0, y)
  c.scale(1, 0.29)
  ring(c, r, ink[1], 9)
  ring(c, r, ink[2], 4)
  c.restore()
}

export const buffArt = {
  // Attack
  might(c, t, ink, floor) {
    const lift = arrive(t)
    for (const side of sides) {
      const x = side * (18 + 15 * lift)
      const y = floor + 25 - 41 * lift - 14 * t
      const angle = side * (1.2 - 0.91 * lift)
      sword(c, ink, x, y, angle, 1.17)
      glint(c, x + 80 * Math.sin(angle), y - 80 * Math.cos(angle), 17 * pulse(t), ink[2])
    }
  },
  arcana(c, t, ink, floor) {
    // Two ribbons of stardust spiral up into a wand.
    for (const side of sides) {
      for (let i = 8; i >= 0; i--) {
        const u = t - i * 0.029
        const x = side * Math.sin(8 * u) * 57
        const y = floor - (floor + 56) * u + 8 * Math.cos(u * 8)
        glint(c, x, y, i ? 11 - i : 21, i % 2 ? ink[1] : ink[2])
      }
    }
    emblem(c, 'arcana', 0, -floor - 22 * ease(t), 50, t - 0.6)
  },
  strength(c, t, ink, floor) {
    // Weight plates hoisted above the head.
    const y = floor - (floor * 2 + 20) * arrive(t) - 6 * pulse(t)
    line(c, ink[0], 9, -81, y, 81, y)
    line(c, white, 3, -81, y - 1, 81, y - 1)
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const x = s * (48 + i * 11)
        const h = 25 - i * 6
        c.fillStyle = ink[0]
        c.fillRect(x - 7, y - h, 14, h * 2)
        c.fillStyle = ink[1]
        c.fillRect(x - 5, y - h + 3, 9, h * 2 - 6)
        c.fillStyle = ink[2]
        c.fillRect(x - 5, y - h + 3, 9, 6)
      }
      emblem(c, 'strength', s * 30, y + 13, 36)
    }
  },
  charge(c, t, ink) {
    const pull = arrive(t)
    for (let i = 0; i < 14; i++) {
      c.rotate(tau / 14)
      const x = 76 - 49 * pull + 12 * Math.sin(i + t * 6)
      polygon(c, ink[1], x, 0, x + 11, 5, x + 44 * (1 - t), 0, x + 11, -5)
      glint(c, x, 0, 7, ink[2])
    }
    ring(c, 80 - 58 * pull, ink[2], 4)
    glint(c, 0, 0, 29 * pull, ink[1])
  },
  crit(c, t, ink) {
    c.rotate(-0.74)
    const size = 30 + 64 * arrive(t)
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12)
      const r = size * (i % 2 ? 0.45 : 0.71)
      polygon(c, ink[1], 20, -12, r, 0, 20, 12, 8, 0)
      polygon(c, ink[2], 12, -5, r - 6, 0, 12, 5)
    }
    const x = -110 + 112 * arrive(t)
    polygon(c, ink[0], x - size, 0, x, -11, x + size, 0, x, 11)
    polygon(c, white, x - size, 0, x, -7, x + size, 0, x, 7)
    glint(c, x, 0, 26 * pulse(t), ink[2])
  },
  multi(c, t, ink) {
    for (let i = 0; i < 3; i++) {
      const u = arrive(t - i * 0.085)
      const x = i * 37 - 51
      if (!u) continue
      const y = 33 - 69 * u
      polygon(c, ink[0], x - 10, 54, x + 23, y - 18, x + 31, y, x + 12, y + 43)
      polygon(c, ink[2], x - 10, 54, x + 23, y - 18, x + 24, y + 4)
      glint(c, x + 23, y - 18, 13 * u, ink[1])
    }
  },
  pierce(c, t, ink) {
    const x = 20 * arrive(t) + 16 * t
    for (const s of sides) {
      const y = s * (5 + 17 * ease(t))
      line(c, ink[0], 13, x, y, x + 12, y + s * 39)
      line(c, ink[2], 7, x, y, x + 12, y + s * 39)
    }
    const tip = 126 * arrive(t) - 39 + 19 * t
    const tail = -101 + 41 * t
    polygon(c, ink[0], tail, 0, tip - 42, -7, tip - 48, -18, tip, 0, tip - 48, 18, tip - 42, 7)
    polygon(
      c,
      ink[1],
      tail + 7,
      0,
      tip - 38,
      -5,
      tip - 41,
      -12,
      tip - 6,
      0,
      tip - 41,
      12,
      tip - 38,
      5
    )
    line(c, white, 3, tail + 14, 0, tip - 9, 0)
    glint(c, x, 0, 21 * pulse(t), ink[2])
  },
  truesight(c, t, ink, floor) {
    c.translate(0, -floor - 18)
    c.scale(1, 0.15 + 0.85 * arrive(t))
    polygon(c, ink[0], -61, 0, -23, -24, 23, -24, 61, 0, 23, 24, -23, 24)
    polygon(c, white, -51, 0, -20, -19, 20, -19, 51, 0, 20, 19, -20, 19)
    c.translate(-21 + 21 * arrive(t), 0)
    ring(c, 13, ink[1], 11)
    bead(c, [ink[0], ink[0], white], 0, 0, 10)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      ring(c, 61 - 28 * arrive(t), ink[2], 4, -0.43, 0.86)
    }
  },
  desperation(c, t, ink, floor) {
    const y = floor - 20 - 26 * pulse(t)
    for (const s of sides) {
      const x = s * (91 - 67 * arrive(t))
      polygon(c, ink[0], x, y, s * 89, y - 22, s * 65, y, s * 89, y + 22)
      line(c, ink[2], 4, s * 90, y, x, y)
    }
    emblem(c, 'desperation', 0, y, 55 + 16 * pulse(t))
  },
  momentum(c, t, ink, floor) {
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const y = floor - (floor + 79) * t + i * 22
        const x = s * (40 + 16 * t)
        line(c, ink[0], 14, x - 16, y, x, y - 16, x + 16, y)
        line(c, ink[2 - (i % 2)], 8, x - 16, y, x, y - 16, x + 16, y)
      }
    }
  },
  drain(c, t, ink) {
    for (const s of sides) {
      const y = -64 + 39 * arrive(t)
      polygon(c, ink[0], s * 17, y, s * 50, y, s * 24, y + 56)
      polygon(c, white, s * 20, y + 3, s * 45, y + 3, s * 25, y + 43)
      for (let i = 0; i < 4; i++) {
        const u = (1 - t) ** 2 * (i + 1)
        bead(c, ink, s * (24 + 16 * u), y + 49 - u * 14, 8 - i)
      }
    }
  },
  toxic(c, t, ink, floor) {
    sword(c, ink, -42, floor - 6, 1.4 - 0.57 * arrive(t), 1.45)
    for (let i = 0; i < 8; i++) {
      const x = i * 13 - 35
      const y = floor - i * 11 + ((i * 5) % 8) * 4 + 40 * t * t
      bead(c, ink, x, y, 5 + (i % 4))
    }
  },
  combo(c, t, ink) {
    c.rotate(-0.5)
    for (let i = -2; i <= 2; i++) {
      const x = i * (61 - 34 * arrive(t))
      c.save()
      c.translate(x, 12)
      c.scale(1, i % 2 ? 0.28 : 0.68)
      ring(c, 18, ink[0], 12)
      ring(c, 18, ink[2], 6)
      c.restore()
      if (i !== 2) glint(c, x + 14, 12, pulse(t) * 9, white)
    }
  },

  // Each enchantment handles the blade differently.
  fireblade(c, t, ink, floor) {
    const angle = -1 + 1.8 * ease(t)
    c.translate(0, floor - 3)
    c.rotate(angle)
    for (let i = 0; i < 7; i++) flame(c, ink, -14, -9 - i * 10, 38 + 17 * Math.sin(i + t * 8), -29)
    sword(c, ink, 0, 0, 0, 1.38)
  },
  iceblade(c, t, ink, floor) {
    for (let i = -2; i <= 2; i++) {
      const size = (1.31 - Math.abs(i) * 0.22) * arrive(t - Math.abs(i) * 0.03)
      sword(c, ink, i * 18, floor, i * 0.36, size)
      glint(c, i * 34, floor - 66 * size, 14 * pulse(t), ink[2])
    }
  },
  boltblade(c, t, ink, floor) {
    const tip = -13 + (floor + 13) * arrive(t)
    sword(c, ink, 0, tip - 86, Math.PI, 1.16)
    for (const s of sides) bolt(c, ink, s * (19 + 29 * ease(t)), -83, 76 + tip)
    ripple(c, ink, floor, 59 * ease(t))
  },
  holyblade(c, t, ink, floor) {
    const y = floor + 20 - 45 * ease(t)
    sword(c, ink, 0, y, 0, 1.34)
    for (let i = 0; i < 3; i++) {
      const r = 43 - i * 9
      ripple(c, ink, y - 60 * t - 20 * i, r)
      glint(c, Math.cos(7 * t + i) * r, y - 60 * t - i * 20, 11, white)
    }
  },
  darkblade(c, t, ink) {
    c.rotate(-2.5 * ease(t))
    for (const s of sides) {
      const angle = (s * tau) / 4
      ring(c, 53, ink[0], 20, angle - 1, 2.3)
      ring(c, 60, ink[2], 4, angle - 1, 2.3)
      sword(c, ink, 12 * s, -54 * s, angle, 0.87)
    }
  },

  // Defence
  guard(c, t, ink, floor) {
    c.translate(0, floor * 0.53 + 20 * (1 - arrive(t)))
    c.scale(0.79, 0.79)
    shield(c, t, ink)
    for (const s of sides) {
      const x = s * (96 - 39 * arrive(t))
      line(c, ink[2], 6, x, -36, x - s * 4, 15, x - s * 25, 40)
    }
  },
  ward(c, t, ink) {
    const r = 45 + 24 * arrive(t)
    c.rotate(t)
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6)
      const h = r * 0.866
      polygon(c, `${ink[1]}44`, -r, 0, -r / 2, h, 0, 0)
      line(c, ink[0], 7, -r, 0, -r / 2, h)
      line(c, ink[2], 3, -r, 0, -r / 2, h)
      line(c, ink[1], 3, -r, 0, r / 2, h)
      glint(c, -r, 0, 13 * pulse(t), ink[2])
    }
  },
  barrier(c, t, ink, floor) {
    // Offset courses slide in from opposite sides.
    for (let row = 0; row < 3; row++) {
      const offset = (row % 2 ? 1 : -1) * (1 - arrive(t - row * 0.055)) * 43
      const y = floor - row * 19 - 15
      for (let i = 0; i < 5 - (row % 2); i++) {
        const x = (i - 2.5 + (row % 2) * 0.5) * 29 + offset
        c.fillStyle = `${ink[1]}88`
        c.fillRect(x, y, 27, 17)
        line(c, ink[0], 3, x, y + 16, x + 26, y + 16, x + 26, y)
        line(c, ink[2], 3, x, y + 16, x, y, x + 26, y)
      }
    }
  },
  evade(c, t, ink) {
    c.rotate(-0.21)
    for (let i = 0; i < 4; i++) {
      const x = (119 + i * 12) * ease(t) - 51 - 9 * i
      const y = i * 19 - 31
      const r = i % 2 ? 11 : 18
      c.save()
      c.translate(x, y)
      ring(c, r, ink[0], 9, -Math.PI / 2, 4.6)
      ring(c, r, ink[2], 4, -Math.PI / 2, 4.6)
      polygon(c, ink[1], -22 - 94 * ease(t) + i * 7, -r, 0, -r - 5, 0, -r + 5)
      c.restore()
    }
  },
  reflect(c, t, ink) {
    const x = 36 + 7 * t
    c.translate(x, 0)
    c.save()
    c.rotate(0.29)
    c.scale(0.34 + 0.22 * pulse(t), 1)
    ring(c, 53, ink[0], 13)
    ring(c, 53, ink[2], 7)
    ring(c, 24, '#91d9ff8c', 48)
    line(c, white, 7, -32, 17, 8, -41)
    line(c, white, 4, -22, 29, 19, -33)
    c.restore()
    line(c, ink[2], 6, -117 * (1 - arrive(t)), -44 * (1 - arrive(t)), 0, 0, -128 * t, 54 * t)
    glint(c, -128 * t, 54 * t, 17, ink[1])
  },
  thorns(c, t, ink, floor) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 13
      const y = floor - i * i * 0.55
      const height = (i % 2 ? 39 : 59) * arrive(t - Math.abs(i) * 0.031)
      polygon(c, ink[0], x - 12, y, x + i * 5, y - height, x + 12, y)
      polygon(c, ink[2], x - 9, y - 3, x + i * 5, y - height, x + 1, y - 5)
      bead(c, ink, x, y, 8)
    }
  },
  cap(c, t, ink, floor) {
    c.translate(0, -floor - 47 + 43 * arrive(t))
    c.scale(0.5 + 0.5 * arrive(t), 1)
    polygon(c, ink[0], -45, -4, -26, -28, 26, -28, 45, -4, 0, 37)
    polygon(c, ink[1], -41, -5, -24, -25, 24, -25, 41, -5, 0, 33)
    polygon(c, ink[2], -16, -5, 17, -5, 0, 33)
    for (const s of sides) polygon(c, ink[2], 24 * s, -24, 16 * s, -5, 0, -24)
    line(c, white, 4, -41, -5, 41, -5)
    glint(c, -42 + 84 * t, -5, 17, ink[2])
  },
  endure(c, t, ink, floor) {
    const y = floor - 18
    for (const s of sides) {
      const x = s * (93 - 63 * arrive(t))
      line(c, ink[0], 13, x, y - 21, x, y + 21)
      line(c, ink[2], 6, x, y - 21, x, y + 21)
      glint(c, x, y + 19, 12, ink[2])
    }
    emblem(c, 'endure', 0, y, 52 + pulse(t) * 9)
    ripple(c, ink, floor + 6, 84 * ease(t))
  },
  regen(c, t, ink, floor) {
    // A sprout and a flowering heart.
    for (const s of sides) {
      const h = 52 * arrive(t)
      line(c, ink[0], 6, 0, floor, 29 * s, floor - h * 0.32, 45 * s, floor - h)
      for (let i = 0; i < 3; i++) {
        const x = s * (16 + i * 13)
        const y = floor - h * (0.2 + 0.3 * i)
        polygon(c, ink[1], x, y, x + 7 * s, y - 16, x + 27 * s, y - 18, x + 17 * s, y - 2)
        line(c, ink[2], 3, x, y, x + 17 * s, y - 11)
      }
      cross(c, ink, s * 56, floor - h - 37 * t, 14)
    }
    emblem(c, 'regen', 0, floor - 58 * ease(t), 52 * arrive(t))
  },
  immunity(c, t, ink, floor) {
    for (const s of sides) {
      c.save()
      c.scale(s, 1)
      c.translate(22, 5)
      c.rotate(0.7 - 1.15 * arrive(t))
      for (let i = 0; i < 5; i++) {
        const w = 82 - 10 * i
        const y = i * 9 - 15
        polygon(c, ink[1], 0, y, w, y - 16, w - 19, y + 4, 4, y + 10)
        polygon(c, white, 0, y, w, y - 16, w - 19, y - 3)
      }
      c.restore()
    }
    ripple(c, ink, -floor - 35 + 21 * arrive(t), 31)
  },
  rage(c, t, ink, floor) {
    for (const s of sides) {
      const x = s * (31 + 20 * arrive(t))
      flame(c, ink, x, floor, (66 + 24 * pulse(t)) * arrive(t), 13 * s)
    }
    emblem(c, 'rage', 30, -floor - 12, 40 + 31 * pulse(t), -0.45 + 0.8 * t)
  },
  link(c, t, ink, floor) {
    c.translate(0, floor - 25)
    c.rotate(0.55 * (1 - ease(t)) - 0.15)
    for (const s of sides) {
      const x = (87 - 63 * arrive(t)) * s
      c.save()
      c.translate(x, 0)
      c.scale(1, 0.8)
      ring(c, 36, ink[0], 13)
      ring(c, 36, s < 0 ? '#ff95d8' : '#87eaff', 8)
      glint(c, x > 0 ? 26 : -26, -26, 16, white)
      c.restore()
    }
  },
  haste(c, t, ink) {
    for (let i = 0; i < 3; i++) {
      const x = -121 + 155 * ease(t) + i * 28
      const h = 24 + i * 6
      line(c, ink[0], 20, x, -h, x + 23, 0, x, h)
      line(c, ink[2], 11, x, -h, x + 23, 0, x, h)
    }
    emblem(c, 'haste', -84 + 71 * ease(t), 5, 54, 0.12 - t * 0.32)
  },
  berserk(c, t, ink, floor) {
    for (const s of sides) {
      const x = s * (29 + 16 * arrive(t))
      const y = -floor + 18
      polygon(
        c,
        ink[0],
        x - 19 * s,
        y + 21,
        x + 12 * s,
        y - 6,
        x + 32 * s,
        y - 58 * arrive(t),
        x + 23 * s,
        y + 12,
        x,
        y + 41
      )
      polygon(
        c,
        ink[1],
        x,
        y + 22,
        x + 12 * s,
        y - 6,
        x + 32 * s,
        y - 58 * arrive(t),
        x + 17 * s,
        y + 9
      )
    }
    emblem(c, 'berserk', 0, 7, 43 + 29 * pulse(t))
  },
  stop(c, t, ink) {
    const time = arrive(t)
    ring(c, 62, ink[0], 8)
    ring(c, 62, ink[2], 3)
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12)
      line(c, ink[2], i % 3 ? 3 : 7, 47, 0, 56, 0)
    }
    c.rotate(tau * time)
    line(c, ink[0], 9, -27, -18, 0, 0, 0, -42)
    line(c, white, 4, -27, -18, 0, 0, 0, -42)
    emblem(c, 'stop', 30, 23, 43)
  },

  // Order, hit count and HP
  vigor(c, t, ink, floor) {
    const y = -floor - 25 * ease(t)
    for (let i = -3; i <= 3; i++) {
      c.save()
      c.translate(0, y)
      c.rotate(i * 0.61)
      polygon(c, ink[1], -6, -22, 0, -27 - pulse(t) * (i % 2 ? 13 : 27), 6, -22)
      c.restore()
    }
    emblem(c, 'vigor', 0, y, 47 + 19 * pulse(t))
  },
  hunt(c, t, ink) {
    const r = 87 - 51 * arrive(t)
    c.rotate((1 - arrive(t)) * 1.5)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      ring(c, r + 10, ink[0], 9, -0.58, 1.16)
      ring(c, r + 10, ink[1], 5, -0.58, 1.16)
      polygon(c, ink[2], r - 10, 0, r + 22, -9, r + 22, 9)
    }
    bead(c, ink, 0, 0, 9)
  },
  opening(c, t, ink, floor) {
    // Unfurl the vanguard's pennant.
    const y = floor - 99 * arrive(t)
    const tip = -41 + 101 * arrive(t)
    line(c, ink[0], 8, -44, y, -44, floor)
    line(c, white, 3, -44, y, -44, floor)
    polygon(c, ink[0], -41, y + 2, tip, y + 13 + 9 * Math.sin(7 * t), -41, y + 47)
    polygon(c, '#ff4939', -41, y + 5, tip - 11, y + 13 + 9 * Math.sin(7 * t), -41, y + 42)
    glint(c, -19, y + 22, 16 * arrive(t), '#ffdf58')
    bead(c, ink, -44, y, 7)
  },
  cadence(c, t, ink, floor) {
    c.rotate(-0.21)
    for (let i = 0; i < 5; i++) line(c, ink[1], 3, -82, -16 + i * 10, 82, -16 + i * 10)
    for (let i = -1; i <= 1; i++) {
      const beat = Math.sin(7 * t - i)
      emblem(c, 'cadence', 53 * i, -floor * 0.28 + 19 * beat, 52 - 10 * beat, beat * 0.31)
    }
  },
  ambition(c, t, ink, floor) {
    c.translate(0, -floor - 45 + 39 * arrive(t))
    c.rotate(0.27 * (1 - arrive(t)))
    polygon(c, ink[0], -43, 11, -53, -24, -22, -7, 0, -41, 22, -7, 53, -24, 43, 11)
    polygon(c, ink[1], -40, 7, -47, -16, -20, -1, 0, -34, 20, -1, 47, -16, 40, 7)
    line(c, ink[2], 6, -42, 15, 42, 15)
    for (const s of sides) glint(c, s * 51, -24, 14 * pulse(t), ink[2])
    bead(c, ['#741d4b', '#ff2153', white], 0, -6, 11)
  },
  vendetta(c, t, ink) {
    for (const s of sides) {
      const x = s * (72 - 35 * arrive(t))
      sword(c, ink, x, 31, s * (0.36 - 1.16 * arrive(t)), 1.25)
    }
    emblem(c, 'vendetta', 0, 3, 65 * arrive(t), 0.4 - 0.65 * t)
  },
  precision(c, t, ink) {
    const w = 82 - 66 * arrive(t)
    polygon(c, ink[0], 0, -82, w, 0, 0, 82, -w, 0)
    polygon(c, ink[1], 0, -76, w - 4, 0, 0, 76, 4 - w, 0)
    polygon(c, white, 0, -71, 5, 0, 0, 71, -5, 0)
    glint(c, 0, -68 + t * 136, 27, ink[2])
  },
  barrage(c, t, ink, floor) {
    for (let i = -3; i <= 3; i++) {
      const u = arrive(t - Math.abs(i) * 0.05)
      const y = floor + 21 - 71 * u
      const x = i * (7 + 13 * u)
      line(c, ink[1], 6, i * 5, floor, x, y)
      polygon(c, ink[2], x + i * 4, y - 23, x - 10, y + 5, x, y - 1, x + 10, y + 5)
    }
  },
  echo(c, t, ink) {
    for (const a of [0, Math.PI]) {
      for (let i = 0; i < 3; i++) {
        const r = 15 + 19 * i + 39 * ease(t)
        ring(c, r, ink[0], 12 - 2 * i, a - 0.82, 1.64)
        ring(c, r, ink[2], 8 - 2 * i, a - 0.82, 1.64)
      }
    }
    glint(c, 0, 0, 22 * pulse(t), ink[1])
  },

  resonance(c, t, ink, floor) {
    // Two tuning forks shake at the same pitch, and their waves meet in the middle.
    for (const s of sides) {
      const x = s * (62 - 6 * arrive(t))
      const shake = 3 * Math.sin(t * 40) * pulse(t)
      line(c, ink[0], 11, x, floor, x, floor - 34)
      line(c, ink[1], 6, x, floor, x, floor - 34)
      for (const width of [11, 6]) {
        c.beginPath()
        c.moveTo(x - 13 - shake, floor - 92)
        c.lineTo(x - 13, floor - 48)
        c.quadraticCurveTo(x, floor - 26, x + 13, floor - 48)
        c.lineTo(x + 13 + shake, floor - 92)
        c.lineWidth = width
        c.strokeStyle = width === 11 ? ink[0] : ink[2]
        c.stroke()
      }
      for (let i = 0; i < 3; i++) {
        c.save()
        c.translate(x, floor - 70)
        ring(c, 18 + 14 * i + 24 * t, ink[2], 4 * pulse(t), s > 0 ? Math.PI - 0.6 : -0.6, 1.2)
        c.restore()
      }
    }
    glint(c, 0, floor - 70, 24 * pulse(t), ink[1])
  },
  prism(c, t, ink, floor) {
    // White light falls on a prism and leaves it in the color of every element.
    const y = -floor - 26
    const reach = 96 * ease(t)
    line(c, white, 5, -88, y - 24, -88 + 78 * arrive(t), y - 24 + 20 * arrive(t))
    const rays = [inks.fire, inks.bolt, inks.holy, inks.ice, inks.dark]
    for (const [i, ray] of rays.entries()) {
      const a = -0.12 + i * 0.27
      const [x, end] = [Math.cos(a) * reach, y + Math.sin(a) * reach]
      polygon(c, ray[1], 0, y - 2, x + 4, end - 9, x, end + 9, 0, y + 2)
      glint(c, x, end, 13 * pulse(t), ray[2])
    }
    polygon(c, ink[0], 0, y - 31, 32, y + 25, -32, y + 25)
    polygon(c, white, 0, y - 24, 25, y + 21, -25, y + 21)
    polygon(c, ink[2], 0, y - 24, 25, y + 21, 0, y + 21)
  },

  // Elemental power
  ember(c, t, ink, floor) {
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9 + t * 3
      const x = Math.cos(a) * (26 + 39 * ease(t))
      flame(c, ink, x, floor + 16 * Math.sin(a) - 41 * t, 28 + (i % 3) * 9, 8 * Math.cos(a))
    }
  },
  sleet(c, t, ink, floor) {
    for (let i = 0; i < 16; i++) {
      const u = (t + (i % 4) * 0.25) % 1
      const x = ((i * 47) % 119) - 57 - 21 * u
      const y = -87 + (floor + 87) * u
      polygon(c, ink[0], x - 7, y, x + 4, y - 16, x + 7, y, x - 4, y + 12)
      polygon(c, ink[2], x - 6, y, x + 4, y - 16, x, y, x - 4, y + 9)
    }
    ripple(c, ink, floor, 73 * ease(t))
  },
  spark(c, t, ink) {
    c.rotate(2.7 * t)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      const x = 67 - 29 * ease(t)
      bolt(c, ink, x, -35, 63)
      bead(c, ink, x, -35, 9)
    }
  },
  radiance(c, t, ink) {
    for (let i = 0; i < 16; i++) {
      c.rotate(tau / 16)
      const r = 37 + 15 * ease(t)
      const length = r + (i % 2 ? 15 : 35) * pulse(t)
      polygon(c, ink[1], r - 7, -8, length, 0, r - 7, 8)
      polygon(c, ink[2], r - 7, -4, length, 0, r - 7, 4)
    }
    glint(c, 0, 0, 34 * pulse(t), ink[2])
  },
  abyss(c, t, ink, floor) {
    c.translate(0, floor)
    c.scale(1, 0.46)
    ring(c, 31 * arrive(t), ink[0], 57 * arrive(t) + 1)
    c.rotate(-6 * t)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      ring(c, 59, ink[1], 12, 0, 1.3)
      ring(c, 68, ink[2], 4, -0.26, 1.3)
      glint(c, 56, 0, 12, ink[2])
    }
  },

  // Reactions and defences
  shred(c, t, ink, floor) {
    for (const s of sides) {
      const y = floor - 19 - 59 * ease(t)
      sword(c, ink, s * 54, y, s * 2.91, 0.77)
      for (let i = 0; i < 5; i++) {
        const x = s * (41 + (i % 2) * 33 * t)
        const h = y + i * 13
        polygon(c, ink[2], x, h, x + 11, h + 4, x - 5, h + 12)
      }
    }
  },
  serration(c, t, ink) {
    c.rotate(4.1 * t)
    const r = 47 + 16 * ease(t)
    ring(c, r, ink[0], 16)
    ring(c, r, ink[2], 9)
    for (let i = 0; i < 17; i++) {
      c.rotate(tau / 17)
      polygon(c, ink[1], r, 9, r + 24, 9, r, -11)
      polygon(c, white, r + 5, 9, r + 24, 9, r + 6, 4)
    }
  },
  bolster(c, t, ink, floor) {
    ripple(c, ink, floor, 58)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + 4 * t
      const depth = Math.sin(a)
      emblem(
        c,
        'guard',
        61 * Math.cos(a),
        floor - 23 + 24 * depth - 19 * t,
        47 + 13 * depth,
        0.33 * Math.cos(a)
      )
    }
  },
  fervor(c, t, ink, floor) {
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const x = (39 + 17 * i) * s
        c.beginPath()
        c.moveTo(x, floor - 8)
        for (let j = 1; j <= 12; j++)
          c.lineTo(x + 9 * Math.sin(j * 0.69 + i + 7 * t), floor - 7 - j * (4 + 6 * t))
        c.strokeStyle = ink[(i % 2) + 1]
        c.lineWidth = 8 - i * 2
        c.stroke()
      }
    }
  },
  armor(c, t, ink, floor) {
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const x = s * (99 - 54 * arrive(t - i * 0.041))
        const y = floor - 11 - i * 16
        polygon(c, ink[0], x - 16, y - 13, x + 16, y - 13, x + 14, y + 6, x, y + 15, x - 14, y + 6)
        polygon(c, ink[1], x - 12, y - 11, x + 12, y - 11, x + 11, y + 4, x, y + 10, x - 11, y + 4)
        line(c, ink[2], 4, x - 12, y + 3, x, y + 10, x + 12, y + 3)
      }
    }
  },
  parry(c, t, ink) {
    const angle = -0.14 + 1.12 * arrive(t)
    sword(c, ink, -23, 32, angle, 1.27)
    const tip = 73 - 58 * arrive(t) + 36 * t * t
    polygon(c, ink[1], tip, -7, tip + 29, -19, 110, -7, tip + 29, 5)
    glint(c, 19, -7, 24 * pulse(t), '#ffde45')
  },
  veil(c, t, ink, floor) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 21
      const y = floor - (floor + 66 - 6 * Math.abs(i)) * arrive(t)
      const end = y + 38 + 6 * Math.sin(6 * t + i)
      polygon(c, `${ink[1]}88`, x - 10, y, x + 10, y, x + 9, end, x, end + 18, x - 9, end)
      line(c, ink[2], 3, x - 9, end, x, end + 18, x + 9, end)
      glint(c, x, end + 18, 10, ink[2])
    }
  },
  shelter(c, t, ink, floor) {
    const y = -floor - 42 * ease(t)
    const w = 84 * arrive(t)
    polygon(c, ink[0], -w, y + 36, -w * 0.6, y + 9, 0, y, w * 0.6, y + 9, w, y + 36)
    for (let i = -2; i <= 2; i++) {
      const x = (w * i) / 2.5
      polygon(c, i % 2 ? ink[1] : ink[2], 0, y, x - w / 5, y + 36, x, y + 44, x + w / 5, y + 36)
    }
    for (const s of sides) bead(c, ink, s * w, y + 36 + 51 * t * t, 8)
  },
  counter(c, t, ink) {
    c.rotate(0.48 - 0.77 * ease(t))
    const span = Math.PI * arrive(t)
    ring(c, 41, ink[0], 19, -Math.PI / 2, span)
    ring(c, 41, ink[2], 10, -Math.PI / 2, span)
    line(c, ink[2], 10, 0, -41, -61, -41)
    c.rotate(span)
    const x = 63 * t
    line(c, ink[2], 10, 0, -41, x, -41)
    polygon(c, ink[1], x + 24, -41, x - 7, -62, x - 7, -20)
  },
  grace(c, t, ink, floor) {
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + t
      const x = Math.cos(a) * 57
      const y = Math.sin(a) * 29 - floor - 41 + 68 * t
      cross(c, ink, x, y, i % 2 ? 7 : 12)
    }
    emblem(c, 'grace', 0, -floor - 20 + 26 * t, 61)
  },
  mending(c, t, ink, floor) {
    const x = -68 + 95 * ease(t)
    sword(c, ink, x, floor - 2, 0.45 - 0.85 * t, 1.16)
    for (let i = 0; i < 5; i++)
      cross(c, ink, x - 18 - i * 12, floor - 31 - 19 * Math.sin(i + t * 5), 14 - i)
  },
  rampart(c, t, ink, floor) {
    for (const s of sides) {
      const x = 54 * s
      const h = 72 * arrive(t)
      c.fillStyle = ink[0]
      c.fillRect(x - 20, floor - h, 40, h)
      c.fillStyle = ink[1]
      c.fillRect(x - 18, floor - h, 29, h)
      for (let i = -1; i <= 1; i++) {
        c.fillStyle = ink[2]
        c.fillRect(x + i * 17 - 6, floor - h - 11, 12, 13)
      }
      line(c, ink[2], 7, x - 23, floor - h + 3, x + 23, floor - h + 3)
      line(c, ink[0], 9, x, floor - h * 0.71, x, floor - h * 0.42)
    }
    line(c, ink[2], 8, -36, floor - 19 * arrive(t), 36, floor - 19 * arrive(t))
  },
  antidote(c, t, ink, floor) {
    const x = 38 * arrive(t)
    const y = floor - 74 + 24 * t
    for (let i = 0; i < 5; i++) {
      const u = Math.max(0, t * 1.25 - i * 0.11)
      bead(c, ink, x - 24 - 72 * u, y + 59 * u * u, 5 + i)
    }
    emblem(c, 'antidote', x, y, 65, (-tau * arrive(t)) / 3)
  },
  focus(c, t, ink) {
    c.rotate(tau / 8 + (tau / 4) * arrive(t))
    for (let i = 0; i < 3; i++) {
      const w = 71 - 58 * arrive(t - i * 0.12) + i * 9
      c.strokeStyle = ink[2 - i]
      c.lineWidth = 6 - i
      c.strokeRect(-w, -w, w * 2, w * 2)
    }
    c.rotate(-tau / 8)
    glint(c, 0, 0, 27 * arrive(t), ink[1])
  },
  spring(c, t, ink, floor) {
    const reach = ease(t)
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const radius = 32 + 22 * i
        const height = 91 - 18 * i
        c.beginPath()
        for (let j = 0; j <= 16; j++) {
          const u = (j * reach) / 16
          c.lineTo(s * radius * u, floor - height * 4 * u * (1 - u))
        }
        c.strokeStyle = ink[(i % 2) + 1]
        c.lineWidth = 6 - i
        c.stroke()
        bead(c, ink, s * radius * reach, floor - height * 4 * reach * (1 - reach), 6)
      }
    }
    ripple(c, ink, floor, 79 * reach)
  }
} satisfies Partial<Record<StatusId, StatusPainting>>
