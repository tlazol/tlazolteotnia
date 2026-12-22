import { ink, Pixels, type Ramp, type Rgb, ramp, rgb } from './pixels.ts'

// Enemies face left, toward the line. Their feet rest on the bottom row.

type Painter = (p: Pixels) => void
type Entry = { size: readonly [number, number]; paint: Painter }

const steel = ramp('9aa6bc')
const gold = ramp('e0b040')
const bone = ramp('e8dfc4')
const wood = ramp('7a5232')
const dark = ramp('3a3350')
const white = rgb('fdf9ec')
const red = rgb('e2402c')
const glow = rgb('ffd84a')

function eye(p: Pixels, x: number, y: number, size = 2, color: Rgb = white) {
  p.rect(x, y, size + 1, size + 1, color)
  p.rect(x, y + 1, Math.max(1, size - 1), size, ink)
}
/** A narrow, lit eye. */
function glare(p: Pixels, x: number, y: number, w = 4, color: Rgb = glow) {
  p.rect(x, y, w, 2, color)
  p.set(x + w - 1, y - 1, color)
  p.rect(x + 1, y + 1, 1, 1, white)
}
function teeth(p: Pixels, x: number, y: number, n: number, step = 3, down = true) {
  for (let i = 0; i < n; i++) {
    p.rect(x + i * step, y, 2, 1, white)
    p.set(x + i * step, y + (down ? 1 : -1), white)
  }
}

const slime: Painter = (p) => {
  const r = ramp('58b8a0')
  p.ball(26, 25, 22, 16, r)
  p.ball(26, 33, 25, 8, r)
  p.ball(16, 17, 4, 3, [r[3], r[3], white, white])
  eye(p, 11, 24, 3)
  eye(p, 23, 24, 3)
  p.line(15, 32, 22, 32, r[0], 2)
}
const imp: Painter = (p) => {
  const r = ramp('c8503a')
  p.limb(30, 40, 30, 53, 3.4, 3, r)
  p.limb(20, 40, 18, 53, 3.4, 3, r)
  p.ball(25, 35, 10, 10, r)
  p.poly(
    [
      [14, 38],
      [36, 38],
      [34, 47],
      [16, 47]
    ],
    ramp('6a5a34')
  )
  p.limb(33, 30, 40, 38, 3, 2.6, r)
  p.ball(23, 18, 14, 12.5, r)
  p.limb(15, 8, 11, 1, 2.6, 0.7, bone)
  p.limb(31, 8, 36, 1, 2.6, 0.7, bone)
  p.poly(
    [
      [35, 14],
      [47, 10],
      [37, 22]
    ],
    r
  )
  eye(p, 12, 16, 3, glow)
  eye(p, 22, 16, 3, glow)
  p.line(12, 25, 27, 25, ink, 2)
  teeth(p, 14, 25, 3, 5)
  p.limb(15, 34, 8, 30, 3, 2.6, r)
  p.limb(7, 34, 3, 12, 2, 4, wood)
}
const armor: Painter = (p) => {
  const r = ramp('6d84a8')
  p.poly(
    [
      [14, 44],
      [23, 44],
      [22, 58],
      [12, 58]
    ],
    steel
  )
  p.poly(
    [
      [28, 44],
      [37, 44],
      [40, 58],
      [30, 58]
    ],
    steel
  )
  p.poly(
    [
      [11, 24],
      [41, 24],
      [38, 46],
      [14, 46]
    ],
    r
  )
  p.ball(26, 32, 11, 9, steel)
  p.ball(10, 27, 7, 6, r)
  p.ball(42, 27, 7, 6, r)
  p.ball(25, 14, 11, 12, steel)
  p.rect(13, 13, 20, 3, ink)
  p.rect(17, 13, 2, 2, red)
  p.rect(25, 13, 2, 2, red)
  p.rect(20, 5, 2, 20, steel[0])
  p.limb(26, 3, 42, 6, 3, 1.4, ramp('b83a3a'))
  p.limb(7, 32, 8, 42, 3.4, 3.4, steel)
  p.line(8, 44, 3, 8, steel[3], 3)
  p.rect(2, 39, 12, 2, gold[2])
}
const mushroom: Painter = (p) => {
  p.ball(28, 42, 12, 13, bone)
  p.ball(28, 20, 27, 17, ramp('b84a68'))
  p.poly(
    [
      [1, 22],
      [55, 22],
      [50, 30],
      [7, 30]
    ],
    ramp('d8a0a0')
  )
  for (const [x, y, r] of [
    [16, 12, 5],
    [34, 8, 4],
    [45, 18, 3.4],
    [26, 20, 3]
  ])
    p.ball(x, y, r, r * 0.8, bone)
  eye(p, 20, 38, 2)
  eye(p, 29, 38, 2)
  p.line(22, 46, 30, 45, ink)
}
function giant(p: Pixels, skin: Ramp, cloth: Ramp, rock = false) {
  p.limb(24, 56, 22, 74, 7, 7, skin)
  p.limb(46, 56, 50, 74, 7, 7, skin)
  p.ball(35, 42, 21, 20, skin)
  p.poly(
    [
      [14, 52],
      [56, 52],
      [54, 66],
      [16, 66]
    ],
    cloth
  )
  p.limb(54, 32, 64, 52, 7, 6, skin)
  p.ball(64, 57, 7, 6.6, skin)
  p.ball(30, 17, 14, 13, skin)
  p.limb(16, 34, 8, 50, 7, 6, skin)
  p.ball(8, 55, 7, 6.6, skin)
  if (rock)
    for (const [x, y] of [
      [28, 34],
      [44, 40],
      [36, 50],
      [12, 44],
      [60, 44]
    ]) {
      p.line(x, y, x + 5, y + 4, skin[0])
      p.line(x + 5, y + 4, x + 3, y + 8, skin[0])
    }
}
const ogre: Painter = (p) => {
  const skin = ramp('6f9a5a')
  giant(p, skin, wood)
  p.limb(20, 24, 17, 18, 2, 0.8, bone)
  p.limb(32, 25, 35, 19, 2, 0.8, bone)
  glare(p, 19, 13, 5)
  glare(p, 29, 13, 5)
  p.rect(18, 25, 18, 2, ink)
  p.limb(24, 5, 24, -2, 3, 1, bone)
  p.limb(6, 58, 2, 24, 3, 6, wood)
  for (const [x, y] of [
    [0, 26],
    [6, 30],
    [1, 35]
  ])
    p.set(x, y, white)
}
const colossus: Painter = (p) => {
  const skin = ramp('8a8478')
  giant(p, skin, ramp('5a6a4a'), true)
  p.poly(
    [
      [18, 8],
      [30, 0],
      [44, 10],
      [40, 14]
    ],
    ramp('5f8a4a')
  )
  p.rect(18, 15, 7, 4, ink)
  p.rect(29, 15, 7, 4, ink)
  p.rect(20, 16, 3, 2, rgb('7ff0ff'))
  p.rect(31, 16, 3, 2, rgb('7ff0ff'))
  p.rect(20, 25, 14, 2, ink)
  p.ball(52, 26, 6, 4, ramp('5f8a4a'))
}
const wolf: Painter = (p) => {
  const r = ramp('5d6684')
  for (const [x, f] of [
    [20, 18],
    [27, 29],
    [48, 46],
    [55, 57]
  ])
    p.limb(x, 36, f, 50, 4, 2.6, r)
  p.ball(38, 30, 22, 11, r)
  p.limb(58, 26, 72, 14, 5, 2, r)
  p.ball(20, 24, 11, 11, ramp('8a92ac'))
  p.ball(17, 17, 10, 9, r)
  p.poly(
    [
      [12, 14],
      [0, 21],
      [2, 26],
      [16, 25]
    ],
    r
  )
  p.poly(
    [
      [13, 11],
      [15, 0],
      [22, 10]
    ],
    r
  )
  p.poly(
    [
      [21, 10],
      [27, 1],
      [28, 14]
    ],
    r
  )
  glare(p, 11, 15, 5, red)
  p.rect(0, 20, 3, 2, ink)
  p.line(3, 25, 14, 25, ink)
  teeth(p, 4, 26, 4, 3)
}
const scarecrow: Painter = (p) => {
  p.rect(27, 30, 4, 32, wood[1])
  p.rect(5, 27, 46, 3, wood[2])
  p.poly(
    [
      [17, 24],
      [40, 24],
      [45, 50],
      [12, 50]
    ],
    ramp('4d6a8a')
  )
  p.rect(12, 38, 33, 2, ramp('b04a3a')[2])
  p.ball(28, 14, 11, 11, ramp('d8b878'))
  p.poly(
    [
      [28, -4],
      [45, 9],
      [11, 9]
    ],
    ramp('8a5a3a')
  )
  p.rect(9, 8, 38, 2, ramp('8a5a3a')[1])
  p.line(20, 12, 24, 16, ink, 1)
  p.line(24, 12, 20, 16, ink, 1)
  p.ball(33, 14, 2.4, 2.4, ramp('c84a3a'))
  p.line(20, 20, 34, 20, ink)
  for (const x of [22, 26, 30]) p.line(x, 19, x, 21, ink)
  for (const x of [3, 5, 50, 52]) p.line(x, 26, x + (x < 20 ? -2 : 2), 33, ramp('d8b050')[2])
  p.ball(6, 34, 6, 6, steel)
  for (let a = 0; a < 8; a++)
    p.rect(
      Math.round(6 + Math.cos(a * 0.785) * 7),
      Math.round(34 + Math.sin(a * 0.785) * 7),
      2,
      2,
      steel[3]
    )
}
const ghost: Painter = (p) => {
  const r = ramp('b8c4ee')
  p.ball(28, 20, 19, 18, r)
  p.poly(
    [
      [9, 20],
      [47, 20],
      [58, 54],
      [44, 46],
      [36, 54],
      [27, 46],
      [18, 54]
    ],
    r,
    0.25
  )
  p.limb(12, 28, 3, 34, 4, 2.4, r)
  p.ball(20, 19, 3.4, 5, dark)
  p.ball(33, 19, 3.4, 5, dark)
  p.set(19, 18, rgb('8fe8ff'))
  p.set(32, 18, rgb('8fe8ff'))
  p.ball(26, 31, 3, 4, dark)
}
const golem: Painter = (p) => {
  const g = ramp('d2a33c')
  p.poly(
    [
      [16, 52],
      [30, 52],
      [30, 72],
      [12, 72]
    ],
    g
  )
  p.poly(
    [
      [38, 52],
      [52, 52],
      [58, 72],
      [40, 72]
    ],
    g
  )
  p.poly(
    [
      [12, 26],
      [56, 26],
      [52, 56],
      [16, 56]
    ],
    g
  )
  p.poly(
    [
      [1, 26],
      [14, 24],
      [13, 56],
      [0, 56]
    ],
    g
  )
  p.poly(
    [
      [55, 24],
      [68, 26],
      [69, 56],
      [56, 56]
    ],
    g
  )
  p.poly(
    [
      [21, 4],
      [47, 4],
      [50, 26],
      [19, 26]
    ],
    g,
    0.12
  )
  p.poly(
    [
      [26, 32],
      [34, 28],
      [42, 32],
      [34, 46]
    ],
    ramp('d8483b')
  )
  glare(p, 23, 13, 7, rgb('7ff0ff'))
  glare(p, 36, 13, 7, rgb('7ff0ff'))
  p.rect(26, 21, 16, 2, g[0])
  for (const y of [33, 41, 49]) {
    p.rect(1, y, 12, 1, g[0])
    p.rect(57, y, 11, 1, g[0])
  }
}
const king: Painter = (p) => {
  const robe = ramp('8a2f4a')
  p.poly(
    [
      [17, 26],
      [41, 26],
      [56, 68],
      [4, 68]
    ],
    robe
  )
  p.poly(
    [
      [24, 28],
      [33, 28],
      [37, 68],
      [20, 68]
    ],
    ramp('e8dcc0')
  )
  for (let y = 34; y < 66; y += 7) p.set(27, y, ink)
  p.poly(
    [
      [10, 25],
      [47, 25],
      [50, 34],
      [7, 34]
    ],
    bone
  )
  p.ball(28, 17, 11, 10.5, ramp('d8b090'))
  p.poly(
    [
      [17, 20],
      [39, 20],
      [30, 38],
      [24, 38]
    ],
    ramp('d8d4cc')
  )
  p.rect(17, 5, 23, 6, gold[2])
  for (const x of [17, 23, 28, 33, 38])
    p.poly(
      [
        [x - 2, 6],
        [x + 3, 6],
        [x + 1, -2]
      ],
      gold
    )
  p.set(28, 7, red)
  glare(p, 20, 15, 4)
  glare(p, 30, 15, 4)
  p.limb(12, 34, 6, 42, 4, 3, robe)
  p.line(8, 54, 2, 12, steel[3], 3)
  p.rect(0, 40, 14, 3, gold[2])
}
const toad: Painter = (p) => {
  const r = ramp('6f8a3f')
  p.ball(36, 34, 31, 18, r)
  p.ball(24, 40, 22, 11, ramp('d0c88a'))
  p.ball(18, 15, 8, 8, r)
  p.ball(38, 14, 8, 8, r)
  p.ball(16, 15, 5, 5, ramp('f0c040'))
  p.ball(36, 14, 5, 5, ramp('f0c040'))
  p.rect(12, 14, 8, 2, ink)
  p.rect(32, 13, 8, 2, ink)
  p.line(4, 33, 44, 32, ink, 2)
  p.limb(14, 46, 4, 52, 5, 3, r)
  p.limb(56, 44, 64, 52, 8, 3, r)
  for (const [x, y] of [
    [52, 22],
    [58, 30],
    [47, 24],
    [62, 37]
  ])
    p.ball(x, y, 2.6, 2.4, ramp('a85a9a'))
}
const mask: Painter = (p) => {
  const r = ramp('e8dcc8')
  p.poly(
    [
      [30, 6],
      [58, 0],
      [64, 40],
      [40, 60]
    ],
    dark
  )
  p.ball(26, 28, 21, 25, r)
  p.limb(14, 8, 8, -2, 3.4, 0.8, gold)
  p.limb(36, 7, 43, -3, 3.4, 0.8, gold)
  p.poly(
    [
      [9, 19],
      [21, 23],
      [20, 28],
      [9, 25]
    ],
    dark
  )
  p.poly(
    [
      [27, 23],
      [40, 18],
      [40, 25],
      [28, 28]
    ],
    dark
  )
  p.rect(13, 23, 3, 2, red)
  p.rect(32, 23, 3, 2, red)
  p.poly(
    [
      [11, 38],
      [40, 36],
      [35, 48],
      [16, 48]
    ],
    dark
  )
  teeth(p, 14, 39, 7, 3)
  teeth(p, 17, 46, 5, 3, false)
  p.line(12, 15, 21, 19, red, 2)
  p.line(27, 19, 39, 14, red, 2)
}
const dullahan: Painter = (p) => {
  const horse = ramp('3f3a58')
  for (const [x, f] of [
    [24, 20],
    [32, 34],
    [54, 52],
    [62, 66]
  ])
    p.limb(x, 54, f, 74, 4, 3, horse)
  p.ball(43, 48, 24, 11, horse)
  p.limb(26, 44, 14, 28, 8, 5, horse)
  p.limb(14, 27, 4, 33, 5, 3.4, horse)
  glare(p, 9, 26, 4, rgb('7fffd0'))
  p.limb(66, 44, 74, 60, 4, 1.4, ramp('5fd0b0'))
  for (let i = 0; i < 6; i++)
    p.limb(18 + i * 2, 24 + i * 3, 25 + i * 3, 18 + i * 3, 2, 0.8, ramp('5fd0b0'))
  p.poly(
    [
      [34, 20],
      [54, 20],
      [57, 44],
      [32, 44]
    ],
    steel
  )
  p.ball(33, 23, 5, 4.6, steel)
  p.ball(55, 23, 5, 4.6, steel)
  p.poly(
    [
      [42, 20],
      [48, 20],
      [52, 4],
      [45, 11],
      [39, 3]
    ],
    ramp('5fd0b0'),
    0.2
  )
  p.limb(33, 28, 25, 36, 3.4, 3, steel)
  p.ball(23, 33, 6, 6, steel)
  p.rect(18, 32, 8, 2, rgb('7fffd0'))
  p.line(60, 40, 50, -2, steel[3], 3)
}
const lizard: Painter = (p) => {
  const r = ramp('8f7a5c')
  p.limb(48, 34, 74, 40, 9, 2, r)
  for (const [x, f] of [
    [18, 12],
    [44, 50]
  ])
    p.limb(x, 38, f, 47, 5, 4, r)
  p.ball(36, 30, 21, 12, r)
  p.ball(13, 25, 12, 9, r)
  for (const [x, y, s] of [
    [20, 13, 8],
    [30, 9, 10],
    [42, 11, 9],
    [53, 18, 7]
  ])
    p.poly(
      [
        [x - s / 2, y + s],
        [x, y - s / 2],
        [x + s / 2, y + s]
      ],
      ramp('6a6f80')
    )
  glare(p, 7, 21, 4)
  p.line(1, 29, 16, 30, ink)
  teeth(p, 3, 30, 4, 3)
}
const treant: Painter = (p) => {
  for (const [x, y, r] of [
    [18, 16, 15],
    [48, 14, 16],
    [33, 9, 14],
    [60, 26, 11],
    [8, 27, 9]
  ])
    p.ball(x, y, r, r * 0.8, ramp('4f8f4a'))
  p.poly(
    [
      [22, 24],
      [46, 24],
      [50, 60],
      [58, 74],
      [10, 74],
      [20, 60]
    ],
    wood
  )
  p.limb(20, 40, 5, 34, 4, 2, wood)
  p.limb(48, 40, 64, 46, 4, 2, wood)
  p.ball(27, 42, 3.4, 4.4, dark)
  p.ball(40, 42, 3.4, 4.4, dark)
  p.rect(26, 41, 2, 2, glow)
  p.rect(39, 41, 2, 2, glow)
  p.poly(
    [
      [25, 53],
      [43, 52],
      [39, 60],
      [29, 60]
    ],
    dark
  )
  for (const [x, y] of [
    [14, 14],
    [40, 6],
    [52, 18],
    [25, 18]
  ])
    p.ball(x, y, 2, 2, ramp('e87a8a'))
}
const spider: Painter = (p) => {
  const leg = ramp('8a6a38')
  for (const [x0, x1, x2, h] of [
    [26, 10, 2, 14],
    [28, 16, 12, 8],
    [44, 60, 68, 10],
    [42, 56, 60, 6]
  ]) {
    p.limb(x0, 32, x1, h, 2, 1.8, leg)
    p.limb(x1, h, x2, 52, 1.8, 1, leg)
  }
  p.ball(46, 27, 17, 14, ramp('6a4f8a'))
  p.ball(46, 27, 8, 8, gold)
  p.ball(46, 27, 6, 6, bone)
  p.line(46, 27, 46, 22, ink)
  p.line(46, 27, 50, 29, ink)
  p.ball(22, 32, 11, 9, ramp('4a3a66'))
  for (const [x, y] of [
    [13, 29],
    [18, 27],
    [16, 33],
    [22, 31]
  ])
    p.rect(x, y, 2, 2, red)
  p.limb(15, 39, 13, 45, 1.8, 0.8, bone)
  p.limb(22, 40, 22, 46, 1.8, 0.8, bone)
}
function mirrorBody(p: Pixels, cx: number, cy: number, rx: number, ry: number, frame: Ramp) {
  p.ball(cx, cy, rx + 4, ry + 4, frame)
  p.ball(cx, cy, rx, ry, ramp('9fd0e8'))
  p.line(cx - rx * 0.5, cy + ry * 0.2, cx + rx * 0.1, cy - ry * 0.7, white, 2)
  p.line(cx - rx * 0.1, cy + ry * 0.4, cx + rx * 0.5, cy - ry * 0.4, white)
}
const mirror: Painter = (p) => {
  p.limb(28, 58, 28, 70, 4, 9, gold)
  mirrorBody(p, 28, 31, 18, 25, gold)
  glare(p, 17, 28, 7, red)
  glare(p, 30, 28, 7, red)
  p.line(20, 42, 36, 42, ink, 2)
  teeth(p, 21, 42, 5, 3)
  p.ball(28, 3, 5, 4, ramp('c8433f'))
}
const clam: Painter = (p) => {
  const shell = ramp('b87aa8')
  p.ball(34, 42, 32, 13, shell)
  p.ball(32, 33, 25, 7, dark)
  p.ball(33, 32, 9, 8, ramp('f4f0ff'))
  glare(p, 26, 30, 4, red)
  glare(p, 34, 30, 4, red)
  p.ball(36, 14, 31, 14, shell)
  for (let i = -3; i <= 3; i++) {
    p.line(36, 2, 36 + i * 9, 24, shell[0])
    p.line(34, 53, 34 + i * 9, 40, shell[0])
  }
  teeth(p, 10, 27, 17, 3)
}
function serpent(p: Pixels, r: Ramp, belly: Ramp, crown: Painter) {
  p.limb(52, 72, 60, 46, 11, 10, r)
  p.limb(60, 46, 42, 26, 10, 9, r)
  p.limb(50, 72, 53, 48, 5, 5, belly)
  p.ball(28, 20, 17, 12, r)
  p.poly(
    [
      [26, 14],
      [2, 21],
      [3, 28],
      [28, 31]
    ],
    r
  )
  p.poly(
    [
      [4, 27],
      [28, 30],
      [24, 37],
      [8, 33]
    ],
    belly
  )
  crown(p)
  p.line(3, 27, 26, 30, ink)
  teeth(p, 5, 28, 6, 4)
  p.rect(4, 21, 2, 1, ink)
}
const hydraStone: Painter = (p) =>
  serpent(p, ramp('8a8c96'), ramp('b8b4a8'), () => {
    p.poly(
      [
        [24, 11],
        [30, -2],
        [36, 11]
      ],
      steel
    )
    p.poly(
      [
        [36, 12],
        [44, 2],
        [47, 16]
      ],
      steel
    )
    glare(p, 17, 15, 6)
  })
const hydraFire: Painter = (p) =>
  serpent(p, ramp('d0502c'), ramp('f0c060'), () => {
    for (const [x, y] of [
      [26, 0],
      [35, -2],
      [44, 4]
    ])
      p.limb(x + 2, 12, x, y, 4, 1, ramp('ffb030'))
    glare(p, 17, 15, 6, white)
  })
const hydraKing: Painter = (p) =>
  serpent(p, ramp('5a3f8a'), ramp('d8b0d8'), () => {
    p.rect(22, 6, 22, 5, gold[2])
    for (const x of [22, 29, 36, 42])
      p.poly(
        [
          [x - 2, 7],
          [x + 4, 7],
          [x + 1, -2]
        ],
        gold
      )
    glare(p, 17, 16, 6, red)
  })
const lich: Painter = (p) => {
  const robe = ramp('43356e')
  p.poly(
    [
      [18, 26],
      [42, 26],
      [60, 72],
      [2, 72]
    ],
    robe
  )
  p.poly(
    [
      [26, 28],
      [34, 28],
      [38, 72],
      [22, 72]
    ],
    ramp('241c40')
  )
  p.poly(
    [
      [6, 72],
      [18, 40],
      [22, 72]
    ],
    ramp('6a54a0')
  )
  p.ball(29, 16, 11, 11, bone)
  p.rect(22, 24, 13, 5, bone[2])
  for (const x of [24, 27, 30, 33]) p.line(x, 25, x, 28, ink)
  p.ball(24, 16, 3, 3.4, dark)
  p.ball(33, 16, 3, 3.4, dark)
  p.rect(23, 16, 2, 2, rgb('c07aff'))
  p.rect(32, 16, 2, 2, rgb('c07aff'))
  p.poly(
    [
      [17, 9],
      [41, 9],
      [44, -2],
      [35, 4],
      [29, -4],
      [23, 4],
      [14, -2]
    ],
    ramp('b8a0e8')
  )
  p.limb(18, 34, 8, 40, 4, 2.4, robe)
  p.line(7, 72, 6, 14, steel[1], 2)
  p.ball(6, 11, 5, 5, ramp('c07aff'))
  p.ball(56, 16, 4, 4, ramp('ffe8a0'))
  p.ball(58, 14, 4, 4, robe)
}
const castle: Painter = (p) => {
  const s = ramp('8f8aa0')
  for (const [x, f] of [
    [18, 12],
    [34, 34],
    [54, 60]
  ])
    p.limb(x, 60, f, 76, 6, 5, wood)
  p.poly(
    [
      [6, 30],
      [68, 30],
      [70, 64],
      [4, 64]
    ],
    s
  )
  p.poly(
    [
      [8, 10],
      [24, 10],
      [24, 34],
      [8, 34]
    ],
    s
  )
  p.poly(
    [
      [50, 10],
      [66, 10],
      [66, 34],
      [50, 34]
    ],
    s
  )
  p.poly(
    [
      [28, 16],
      [46, 16],
      [46, 34],
      [28, 34]
    ],
    s
  )
  for (const x of [7, 14, 21, 49, 56, 63]) p.rect(x, 7, 4, 4, s[2])
  p.poly(
    [
      [37, -2],
      [50, 17],
      [24, 17]
    ],
    ramp('a8433a')
  )
  p.rect(13, 18, 5, 7, ink)
  p.rect(55, 18, 5, 7, ink)
  p.rect(14, 20, 3, 3, glow)
  p.rect(56, 20, 3, 3, glow)
  p.poly(
    [
      [24, 46],
      [48, 46],
      [48, 64],
      [24, 64]
    ],
    dark
  )
  teeth(p, 25, 46, 8, 3)
  teeth(p, 25, 63, 8, 3, false)
  for (let y = 38; y < 62; y += 6)
    for (let x = 8 + (y % 12); x < 66; x += 12) if (x < 20 || x > 51) p.line(x, y, x + 5, y, s[0])
}
function dragonBody(p: Pixels, r: Ramp, belly: Ramp, wing: Ramp, awake: boolean) {
  p.poly(
    [
      [52, 40],
      [58, awake ? -2 : 14],
      [94, awake ? 2 : 22],
      [84, 22],
      [92, 34],
      [76, 36],
      [78, 48]
    ],
    wing
  )
  p.line(56, 40, 60, awake ? 0 : 16, r[1], 3)
  p.line(56, 40, 90, awake ? 4 : 24, r[0], 2)
  p.limb(72, 64, 94, 74, 9, 2, r)
  p.limb(44, 66, 38, 80, 7, 6, r)
  p.limb(68, 66, 72, 80, 8, 6, r)
  p.ball(56, 56, 24, 17, r)
  p.ball(45, 60, 13, 13, belly)
  p.limb(42, 48, 30, 26, 11, 7, r)
  p.ball(24, 20, 13, 10, r)
  p.poly(
    [
      [22, 14],
      [0, 22],
      [1, 28],
      [24, 29]
    ],
    r
  )
  p.poly(
    [
      [3, 27],
      [25, 28],
      [22, 35],
      [8, awake ? 37 : 32]
    ],
    belly
  )
  p.limb(28, 12, 42, 3, 3, 0.8, bone)
  p.limb(23, 11, 32, -2, 3, 0.8, bone)
  p.line(1, 27, 22, 28, ink)
  teeth(p, 3, 28, 6, 3)
  glare(p, 13, 16, 6, awake ? white : glow)
  for (const [x, y] of [
    [40, 28],
    [47, 37],
    [58, 38],
    [70, 44]
  ])
    p.poly(
      [
        [x - 3, y + 5],
        [x + 2, y - 5],
        [x + 5, y + 5]
      ],
      bone
    )
  for (const x of [34, 39, 68, 74]) p.set(x, 85, white)
}
const dragon: Painter = (p) => dragonBody(p, ramp('7d7f88'), ramp('b8b0a0'), ramp('585a6e'), false)
const dragonAwake: Painter = (p) =>
  dragonBody(p, ramp('c23a28'), ramp('f2b84a'), ramp('7a2038'), true)

// ---- The five faces of the last boss: one body, seen through five masks.
function throne(p: Pixels, r: Ramp) {
  p.poly(
    [
      [24, 40],
      [72, 40],
      [90, 92],
      [6, 92]
    ],
    r
  )
}
const omegaShell: Painter = (p) => {
  const s = ramp('c79a34')
  p.ball(48, 52, 42, 38, s)
  for (const [x, y] of [
    [20, 24],
    [48, 14],
    [76, 26],
    [88, 54],
    [8, 52],
    [30, 40],
    [64, 42],
    [48, 66]
  ]) {
    p.poly(
      [
        [x - 7, y + 4],
        [x, y - 10],
        [x + 7, y + 4]
      ],
      ramp('f0d070')
    )
  }
  p.poly(
    [
      [20, 58],
      [48, 50],
      [44, 74],
      [22, 72]
    ],
    dark
  )
  glare(p, 27, 61, 10, red)
  p.poly(
    [
      [4, 80],
      [92, 80],
      [84, 92],
      [12, 92]
    ],
    s
  )
}
const omegaMirror: Painter = (p) => {
  throne(p, ramp('4a5a9a'))
  for (const [x, y] of [
    [12, 30],
    [84, 32],
    [20, 66],
    [78, 68]
  ])
    mirrorBody(p, x, y, 6, 9, gold)
  mirrorBody(p, 48, 36, 21, 27, ramp('d8dcf0'))
  glare(p, 36, 32, 8, red)
  glare(p, 51, 32, 8, red)
  p.ball(48, 3, 6, 5, gold)
}
const omegaMist: Painter = (p) => {
  const m = ramp('9a8fd0')
  for (const [x, y, rx, ry] of [
    [26, 74, 24, 14],
    [68, 76, 26, 14],
    [48, 58, 28, 20],
    [18, 48, 14, 11],
    [80, 46, 14, 12]
  ])
    p.ball(x, y, rx, ry, m)
  p.ball(46, 30, 22, 22, ramp('c4bcf0'))
  p.ball(37, 29, 5, 7, dark)
  p.ball(54, 29, 5, 7, dark)
  p.rect(35, 28, 3, 3, rgb('8fffe8'))
  p.rect(52, 28, 3, 3, rgb('8fffe8'))
  p.ball(45, 44, 5, 3, dark)
  for (const x of [2, 8, 14]) p.limb(16, 50, x, 66, 3, 0.8, bone)
}
const omegaRoot: Painter = (p) => {
  for (const [x, y] of [
    [4, 92],
    [20, 93],
    [40, 94],
    [62, 94],
    [80, 93],
    [93, 90]
  ])
    p.limb(48, 62, x, y, 10, 3, wood)
  p.poly(
    [
      [30, 24],
      [66, 24],
      [72, 74],
      [24, 74]
    ],
    wood
  )
  for (const [x0, y0, x1, y1] of [
    [34, 28, 10, 4],
    [44, 24, 36, -2],
    [56, 24, 64, -2],
    [62, 30, 90, 8],
    [12, 6, 2, 18],
    [88, 10, 94, 26]
  ])
    p.limb(x0, y0, x1, y1, 4.6, 1.6, wood)
  for (const [x, y] of [
    [8, 4],
    [36, 2],
    [64, 2],
    [90, 8],
    [3, 20],
    [93, 27]
  ])
    p.ball(x, y, 5, 4, ramp('c8385a'))
  p.poly(
    [
      [34, 38],
      [46, 42],
      [45, 49],
      [34, 46]
    ],
    dark
  )
  p.poly(
    [
      [52, 42],
      [64, 38],
      [64, 46],
      [53, 49]
    ],
    dark
  )
  p.rect(38, 42, 4, 3, glow)
  p.rect(56, 42, 4, 3, glow)
  p.poly(
    [
      [36, 58],
      [62, 58],
      [56, 70],
      [42, 70]
    ],
    dark
  )
  teeth(p, 38, 58, 8, 3)
}
const omega: Painter = (p) => {
  // A golden disc of masks behind a crowned, six-armed figure.
  for (let a = 0; a < 16; a++) {
    const t = (a * Math.PI) / 8
    p.limb(
      48 + Math.cos(t) * 26,
      34 + Math.sin(t) * 26,
      48 + Math.cos(t) * 44,
      34 + Math.sin(t) * 44,
      3,
      0.8,
      gold
    )
  }
  p.ball(48, 34, 30, 30, ramp('a83232'))
  throne(p, ramp('2f2650'))
  p.poly(
    [
      [38, 42],
      [58, 42],
      [66, 92],
      [30, 92]
    ],
    ramp('b8322f')
  )
  p.rect(30, 62, 37, 4, gold[2])
  const skin = ramp('6f5fc0')
  for (const [x, y] of [
    [8, 28],
    [4, 52],
    [14, 72],
    [88, 28],
    [92, 52],
    [82, 72]
  ]) {
    p.limb(x < 48 ? 34 : 62, 48, x, y, 5, 3.4, skin)
    p.ball(x, y, 4, 4, skin)
  }
  p.ball(4, 47, 4, 4, ramp('ff7a3a'))
  p.ball(92, 47, 4, 4, ramp('5fc8f0'))
  p.line(8, 26, 3, 4, steel[3], 3)
  p.line(88, 26, 93, 4, steel[3], 3)
  p.ball(14, 68, 4, 4, ramp('7ed957'))
  p.ball(82, 68, 4, 4, ramp('ffe070'))
  p.ball(48, 28, 15, 15, ramp('f0e4d0'))
  p.poly(
    [
      [34, 18],
      [63, 18],
      [66, 2],
      [57, 10],
      [48, -3],
      [40, 10],
      [31, 2]
    ],
    gold
  )
  p.ball(48, 12, 3, 3, ramp('e2402c'))
  glare(p, 37, 27, 7, red)
  glare(p, 51, 27, 7, red)
  p.poly(
    [
      [40, 36],
      [57, 36],
      [53, 42],
      [43, 42]
    ],
    dark
  )
  teeth(p, 41, 36, 5, 3)
  p.rect(47, 20, 3, 6, red)
}

const entries: Record<string, Entry> = {
  slime: { size: [52, 42], paint: slime },
  imp: { size: [50, 56], paint: imp },
  armor: { size: [52, 60], paint: armor },
  mushroom: { size: [58, 56], paint: mushroom },
  ogre: { size: [72, 80], paint: ogre },
  wolf: { size: [76, 54], paint: wolf },
  scarecrow: { size: [58, 62], paint: scarecrow },
  ghost: { size: [60, 56], paint: ghost },
  golem: { size: [70, 74], paint: golem },
  king: { size: [58, 70], paint: king },
  toad: { size: [70, 56], paint: toad },
  mask: { size: [66, 62], paint: mask },
  dullahan: { size: [78, 78], paint: dullahan },
  lizard: { size: [76, 52], paint: lizard },
  treant: { size: [74, 76], paint: treant },
  spider: { size: [72, 54], paint: spider },
  mirror: { size: [58, 76], paint: mirror },
  clam: { size: [70, 56], paint: clam },
  'hydra-stone': { size: [74, 82], paint: hydraStone },
  'hydra-fire': { size: [74, 82], paint: hydraFire },
  'hydra-king': { size: [74, 82], paint: hydraKing },
  colossus: { size: [72, 80], paint: colossus },
  lich: { size: [64, 74], paint: lich },
  castle: { size: [74, 82], paint: castle },
  dragon: { size: [98, 88], paint: dragon },
  'dragon-awake': { size: [98, 88], paint: dragonAwake },
  'omega-shell': { size: [98, 94], paint: omegaShell },
  'omega-mirror': { size: [98, 94], paint: omegaMirror },
  'omega-mist': { size: [98, 94], paint: omegaMist },
  'omega-root': { size: [98, 96], paint: omegaRoot },
  omega: { size: [98, 94], paint: omega }
}
export const enemyArts = Object.keys(entries)

export function paintEnemy(art: string) {
  const { size, paint } = entries[art]
  const p = new Pixels(size[0] + 2, size[1] + 6)
  const view = Object.create(p) as Pixels
  view.set = (x, y, color, alpha) => p.set(x + 1, y + 5, color, alpha)
  view.filled = (x, y) => p.filled(x + 1, y + 5)
  view.clear = (x, y) => p.clear(x + 1, y + 5)
  paint(view)
  return p.outline(ink)
}
