import { ink, mix, Pixels, type Ramp, ramp, rgb } from './pixels.ts'
import type { Look, Unit } from './units.ts'

export const UNIT_SIZE = 32

const steel = ramp('b9c3d4')
const gold = ramp('e0b040')
const wood = ramp('8a5a32')
const bone = ramp('e8e0c8')
const leather = ramp('7a4c30')
const white = rgb('fbf7ea')
const red = rgb('d8402f')
const skins = ['f6cfa6', 'eebd92', 'd99c6c', 'f9dcc0', 'b87a50']

type Paint = (p: Pixels, main: Ramp, sub: Ramp, hair: Ramp, skin: Ramp) => void

// Everyone stands with their feet on row 30 and faces right, toward the enemy.
const bodies: Record<string, Paint> = {
  tunic(p, main, sub) {
    legs(p, sub)
    p.poly(
      [
        [10, 18],
        [20, 18],
        [21, 27],
        [9, 27]
      ],
      main
    )
    p.rect(9, 24, 12, 1, sub[0])
    p.rect(17, 24, 2, 1, gold[3])
  },
  armor(p, main, sub) {
    legs(p, steel)
    p.poly(
      [
        [10, 18],
        [20, 18],
        [21, 27],
        [9, 27]
      ],
      main
    )
    p.ball(15, 21, 5, 4, sub)
    p.rect(9, 25, 12, 1, gold[1])
    p.ball(9, 19, 2.6, 2.4, sub)
    p.ball(21, 19, 2.4, 2.2, sub)
  },
  robe(p, main, sub) {
    p.poly(
      [
        [11, 18],
        [19, 18],
        [23, 31],
        [7, 31]
      ],
      main
    )
    p.rect(15, 18, 2, 12, sub[2])
    p.rect(17, 19, 1, 11, sub[1])
    p.rect(7, 29, 16, 1, sub[2])
  },
  dress(p, main, sub, _hair, skin) {
    p.rect(12, 28, 2, 3, skin[1])
    p.rect(17, 28, 2, 3, skin[2])
    p.poly(
      [
        [11, 18],
        [19, 18],
        [20, 22],
        [24, 29],
        [6, 29],
        [10, 22]
      ],
      main
    )
    p.rect(10, 22, 10, 1, sub[2])
    p.rect(7, 28, 17, 1, sub[3])
  },
  kimono(p, main, sub) {
    p.poly(
      [
        [10, 18],
        [20, 18],
        [21, 31],
        [9, 31]
      ],
      main
    )
    p.line(12, 18, 17, 23, sub[3])
    p.line(19, 18, 15, 22, sub[2])
    p.rect(9, 23, 12, 3, sub[1])
    p.rect(9, 23, 12, 1, sub[2])
  },
  coat(p, main, sub) {
    legs(p, sub)
    p.poly(
      [
        [10, 18],
        [20, 18],
        [22, 29],
        [8, 29]
      ],
      main
    )
    p.rect(15, 19, 3, 10, sub[2])
    p.rect(15, 19, 1, 10, main[0])
    for (const y of [20, 23, 26]) p.set(13, y, gold[3])
  },
  bare(p, main, sub, _hair, skin) {
    legs(p, main)
    p.poly(
      [
        [10, 18],
        [20, 18],
        [20, 25],
        [10, 25]
      ],
      skin
    )
    p.line(12, 21, 18, 21, skin[1])
    p.poly(
      [
        [9, 24],
        [21, 24],
        [21, 28],
        [9, 28]
      ],
      main
    )
    p.line(11, 18, 18, 24, sub[1], 2)
  },
  cloak(p, main, sub) {
    legs(p, sub)
    p.poly(
      [
        [9, 17],
        [18, 17],
        [18, 29],
        [4, 30]
      ],
      main
    )
    p.poly(
      [
        [13, 18],
        [20, 18],
        [21, 27],
        [13, 27]
      ],
      sub
    )
    p.set(17, 18, gold[3])
    p.set(18, 18, gold[2])
  },
  apron(p, main, sub) {
    legs(p, leather)
    p.poly(
      [
        [10, 18],
        [20, 18],
        [21, 27],
        [9, 27]
      ],
      sub
    )
    p.poly(
      [
        [13, 19],
        [20, 19],
        [21, 29],
        [12, 29]
      ],
      main
    )
    p.rect(9, 23, 12, 1, main[0])
  }
}

function legs(p: Pixels, r: Ramp) {
  p.rect(11, 26, 3, 5, r[1])
  p.rect(16, 26, 3, 5, r[2])
  p.rect(11, 29, 4, 2, leather[0])
  p.rect(16, 29, 4, 2, leather[1])
}

function head(p: Pixels, hair: Ramp, skin: Ramp) {
  p.ball(15, 11, 7, 6.6, skin)
  // Hair: the back of the head and a fringe, leaving the face to the right.
  for (let y = 4; y < 17; y++)
    for (let x = 7; x < 23; x++) {
      const inside = ((x - 15) / 7.4) ** 2 + ((y - 10.6) / 7) ** 2 <= 1
      if (!inside) continue
      if (y < 8 || x < 11 - (y > 13 ? 1 : 0) || (y < 9 && x < 21 && (x + y) % 3))
        p.set(x, y, y < 6 ? hair[3] : x < 9 ? hair[0] : hair[y < 8 ? 2 : 1])
    }
  p.rect(15, 11, 1, 3, ink)
  p.rect(20, 11, 1, 3, ink)
  p.set(15, 11, white)
  p.set(20, 11, white)
  p.rect(13, 14, 1, 1, mix(skin[2], red, 0.35))
  p.rect(18, 15, 1, 1, skin[0])
}

const hats: Record<string, Paint> = {
  none() {},
  helm(p, main) {
    dome(p, steel, 9)
    p.rect(8, 8, 14, 1, steel[0])
    p.rect(19, 9, 1, 5, steel[1])
    p.limb(15, 4, 9, 2, 1.6, 1, main)
  },
  fullhelm(p, main) {
    p.ball(15, 10.5, 7.6, 7.4, steel)
    p.rect(14, 10, 8, 2, ink)
    p.rect(18, 8, 1, 9, steel[1])
    p.limb(15, 3, 8, 3, 2, 1, main)
  },
  crest(p, main) {
    dome(p, gold, 9)
    p.rect(8, 8, 14, 1, gold[0])
    for (let i = 0; i < 9; i++)
      p.rect(8 + i, 2 - (i > 2 && i < 7 ? 1 : 0), 1, 3, main[i % 2 ? 2 : 3])
  },
  horned(p) {
    dome(p, leather, 8)
    p.limb(9, 6, 5, 0, 1.8, 0.6, bone)
    p.limb(21, 6, 25, 0, 1.8, 0.6, bone)
  },
  dragon(p, main, sub) {
    dome(p, main, 9)
    p.limb(10, 5, 4, 2, 1.8, 0.6, sub)
    p.poly(
      [
        [18, 5],
        [26, 8],
        [19, 9]
      ],
      main
    )
    p.set(20, 7, rgb('ffdf5f'))
  },
  thorn(p, main) {
    dome(p, ramp('4a7a4a'), 9)
    for (const x of [8, 12, 16, 20]) p.line(x, 4, x + 1, 1, ramp('4a7a4a')[3])
    p.ball(10, 6, 2, 2, main)
  },
  band(p, main) {
    p.rect(8, 7, 14, 2, main[2])
    p.rect(8, 8, 14, 1, main[1])
    p.line(8, 8, 3, 11, main[2])
    p.line(8, 8, 4, 13, main[1])
  },
  bandana(p, main) {
    dome(p, main, 8)
    p.line(8, 8, 4, 12, main[1], 2)
    for (const [x, y] of [
      [12, 5],
      [16, 4],
      [19, 7]
    ])
      p.set(x, y, white)
  },
  tricorn(p, main) {
    p.poly(
      [
        [6, 7],
        [15, 0],
        [25, 7],
        [15, 9]
      ],
      main
    )
    p.line(6, 7, 25, 7, gold[2])
    p.rect(14, 3, 3, 2, white)
  },
  topknot(p, _main, _sub, hair) {
    p.ball(12, 3, 2.6, 2, hair)
    p.rect(11, 4, 4, 1, red)
  },
  mask(p, main, sub) {
    dome(p, main, 9)
    p.poly(
      [
        [12, 13],
        [23, 13],
        [21, 18],
        [11, 18]
      ],
      main
    )
    p.rect(8, 8, 14, 1, sub[2])
    p.line(8, 8, 3, 6, sub[2])
  },
  hood(p, main) {
    hood(p, main)
  },
  skull(p, main) {
    hood(p, main)
    p.ball(16, 5, 3.4, 3, bone)
    p.set(15, 5, ink)
    p.set(18, 5, ink)
  },
  fur(p) {
    dome(p, leather, 8)
    for (let x = 7; x < 23; x++) p.rect(x, 7 + (x % 2), 1, 2, bone[1 + (x % 3)])
    p.ball(9, 4, 1.8, 1.8, leather)
    p.ball(20, 4, 1.8, 1.8, leather)
  },
  hunting(p, main) {
    dome(p, main, 7)
    p.poly(
      [
        [7, 7],
        [26, 8],
        [22, 9],
        [7, 9]
      ],
      main
    )
    p.line(10, 5, 5, 0, red)
  },
  feather(p, main, sub) {
    dome(p, main, 7)
    p.rect(6, 7, 18, 2, main[1])
    p.line(10, 6, 4, 0, sub[3], 2)
  },
  cap(p, main, sub) {
    dome(p, main, 8)
    p.rect(17, 7, 8, 2, sub[2])
    p.rect(17, 8, 8, 1, sub[0])
  },
  cowboy(p, main) {
    p.poly(
      [
        [10, 1],
        [20, 1],
        [21, 7],
        [9, 7]
      ],
      main
    )
    p.poly(
      [
        [3, 5],
        [27, 5],
        [24, 9],
        [6, 9]
      ],
      main
    )
    p.rect(9, 5, 12, 1, main[0])
  },
  sack(p, main) {
    p.ball(15, 9.5, 8, 7.4, main)
    p.poly(
      [
        [12, 3],
        [8, -1],
        [18, 3]
      ],
      main
    )
    p.rect(15, 11, 2, 2, white)
    p.rect(20, 11, 2, 2, white)
  },
  wizard(p, main, sub) {
    p.poly(
      [
        [9, 7],
        [22, 7],
        [9, -2]
      ],
      main
    )
    p.poly(
      [
        [4, 6],
        [27, 6],
        [23, 10],
        [7, 10]
      ],
      main
    )
    p.rect(9, 6, 13, 1, sub[2])
    p.set(15, 3, sub[3])
  },
  crown(p, _main, sub) {
    p.rect(9, 5, 12, 3, sub[2])
    for (const x of [9, 12, 15, 18, 20]) p.line(x, 5, x, x === 15 ? 0 : 2, sub[3])
  },
  circlet(p, main) {
    p.rect(8, 7, 14, 1, gold[2])
    p.rect(18, 6, 2, 3, main[3])
  },
  spiky(p, _main, _sub, hair) {
    for (const [x, y] of [
      [7, 1],
      [11, -1],
      [16, -1],
      [21, 1],
      [4, 7]
    ])
      p.poly(
        [
          [x, y],
          [x + 7, 7],
          [x + 1, 9]
        ],
        hair
      )
  },
  veil(p, main, sub) {
    p.poly(
      [
        [8, 4],
        [21, 4],
        [23, 8],
        [7, 8]
      ],
      sub
    )
    p.poly(
      [
        [7, 7],
        [11, 7],
        [10, 21],
        [4, 20]
      ],
      main
    )
    p.set(17, 5, gold[3])
  },
  cloth(p, main) {
    dome(p, ramp('f2ead6'), 8)
    p.rect(8, 7, 14, 1, main[1])
  },
  beard(p, _main, _sub, hair) {
    p.poly(
      [
        [13, 14],
        [23, 13],
        [20, 23],
        [14, 21]
      ],
      hair
    )
    p.rect(17, 15, 3, 1, hair[0])
  },
  mitre(p, main, sub) {
    p.poly(
      [
        [9, 8],
        [21, 8],
        [22, 3],
        [15, -2],
        [8, 3]
      ],
      main
    )
    p.rect(9, 7, 13, 1, sub[2])
    p.rect(15, 1, 2, 6, sub[2])
    p.rect(13, 3, 6, 1, sub[2])
  },
  antlers(p) {
    for (const s of [-1, 1]) {
      p.line(15 + s * 4, 5, 15 + s * 8, -1, wood[3])
      p.line(15 + s * 6, 2, 15 + s * 10, 3, wood[2])
    }
  },
  flower(p, _main, sub) {
    for (const [x, y] of [
      [9, 5],
      [13, 3],
      [18, 4],
      [21, 7]
    ]) {
      p.ball(x, y, 1.9, 1.9, sub)
      p.set(x, y, gold[3])
    }
  },
  halo(p, _main, sub) {
    for (let a = 0; a < 40; a++)
      p.set(
        15 + Math.cos((a * Math.PI) / 20) * 7,
        1 + Math.sin((a * Math.PI) / 20) * 1.8,
        sub[a % 3 ? 2 : 3]
      )
  },
  goggles(p, _main, sub) {
    p.rect(8, 6, 14, 2, leather[0])
    p.ball(14, 7, 2.2, 2, sub)
    p.ball(20, 7, 2.2, 2, sub)
    p.set(13, 6, white)
    p.set(19, 6, white)
  },
  slick(p, _main, _sub, hair) {
    p.poly(
      [
        [8, 9],
        [15, 3],
        [22, 6],
        [18, 9]
      ],
      hair
    )
    p.set(18, 16, white)
  },
  turban(p, main, sub) {
    p.ball(15, 5, 8, 4.4, main)
    p.line(8, 7, 20, 3, main[0])
    p.line(11, 8, 22, 5, main[3])
    p.ball(18, 5, 1.6, 1.6, sub)
  },
  beak(p, main) {
    hood(p, main)
    p.poly(
      [
        [16, 10],
        [29, 14],
        [16, 16]
      ],
      bone
    )
    p.rect(17, 11, 2, 2, red)
  },
  sprout(p, main) {
    p.line(15, 4, 15, 1, main[1])
    p.ball(12, 1, 2.6, 1.6, main)
    p.ball(19, 1, 2.6, 1.6, main)
  },
  net(p, main) {
    p.poly(
      [
        [4, 5],
        [26, 5],
        [22, 8],
        [8, 8]
      ],
      main
    )
    p.poly(
      [
        [10, 1],
        [20, 1],
        [20, 5],
        [10, 5]
      ],
      main
    )
    for (let y = 8; y < 18; y += 2)
      for (let x = 8 + (y % 4) / 2; x < 23; x += 3) p.set(x, y, main[0])
  },
  gasmask(p, main) {
    dome(p, main, 9)
    p.ball(20, 15, 3, 2.6, steel)
    p.rect(14, 10, 3, 3, rgb('9fe0c0'))
    p.rect(19, 10, 3, 3, rgb('9fe0c0'))
  },
  mandarin(p, main, sub) {
    p.poly(
      [
        [9, 1],
        [20, 1],
        [21, 7],
        [8, 7]
      ],
      main
    )
    p.rect(8, 6, 13, 1, sub[2])
    p.rect(14, 2, 2, 2, gold[3])
  },
  bow(p, main) {
    p.poly(
      [
        [4, 1],
        [11, 4],
        [4, 9]
      ],
      main
    )
    p.poly(
      [
        [18, 1],
        [11, 4],
        [18, 8]
      ],
      main
    )
    p.ball(11, 5, 1.6, 1.6, main)
  },
  beret(p, main) {
    p.ball(13, 5, 8, 3.8, main)
    p.set(13, 1, main[0])
  },
  jester(p, main, sub) {
    p.limb(12, 6, 4, 3, 3, 1.4, main)
    p.limb(17, 5, 25, 2, 3, 1.4, sub)
    p.ball(3, 5, 1.6, 1.6, gold)
    p.ball(26, 4, 1.6, 1.6, gold)
  },
  tophat(p, main, sub) {
    p.poly(
      [
        [10, -1],
        [21, -1],
        [20, 7],
        [10, 7]
      ],
      main
    )
    p.rect(6, 6, 19, 2, main[1])
    p.rect(10, 4, 11, 2, sub[2])
  },
  chef(p, main) {
    p.ball(11, 2, 3.6, 3, main)
    p.ball(18, 2, 4, 3, main)
    p.rect(9, 4, 12, 4, main[2])
    p.rect(9, 7, 12, 1, main[0])
  },
  straw(p) {
    const s = ramp('d8b060')
    p.poly(
      [
        [15, -1],
        [28, 8],
        [2, 8]
      ],
      s
    )
    p.line(15, 0, 8, 7, s[0])
    p.line(15, 0, 21, 7, s[0])
  },
  bald(p, _main, _sub, hair, skin) {
    p.ball(15, 8, 6.6, 5, skin)
    p.rect(8, 9, 3, 4, hair[1])
    p.set(12, 5, white)
  },
  eboshi(p) {
    const s = ramp('2a2436')
    p.poly(
      [
        [9, 7],
        [20, 7],
        [17, 2],
        [8, -2]
      ],
      s
    )
    p.rect(8, 7, 14, 1, s[0])
  },
  plume(p, main, sub) {
    for (const [x, y, r] of [
      [5, 2, main],
      [9, -1, sub],
      [14, -2, main]
    ] as const)
      p.limb(13, 6, x, y, 2, 1, r)
  },
  snakes(p) {
    const s = ramp('5a9a6a')
    for (const [x, y] of [
      [4, 4],
      [8, 0],
      [14, -1],
      [21, 1],
      [3, 11]
    ]) {
      p.limb(13, 7, x, y + 1, 2, 1.4, s)
      p.set(x, y, red)
    }
  },
  bun(p, _main, sub, hair) {
    p.ball(9, 4, 3.4, 3, hair)
    p.line(4, 1, 14, 6, sub[3])
  },
  glasses(p) {
    p.rect(13, 10, 5, 1, ink)
    p.rect(19, 10, 4, 1, ink)
    p.rect(13, 14, 5, 1, ink)
    p.rect(19, 14, 4, 1, ink)
    p.rect(13, 10, 1, 5, ink)
    p.rect(22, 10, 1, 5, ink)
  },
  antenna(p, _main, sub) {
    p.line(12, 4, 8, -1, sub[1])
    p.line(18, 4, 22, -1, sub[1])
    p.ball(8, 0, 1.4, 1.4, gold)
    p.ball(22, 0, 1.4, 1.4, gold)
    // Wings sit behind the shoulders.
    p.ball(5, 18, 4, 4.6, sub)
    p.ball(6, 24, 3, 3, sub)
  },
  oni(p, main) {
    p.limb(11, 5, 9, 0, 2, 0.6, gold)
    p.limb(19, 5, 21, 0, 2, 0.6, gold)
    p.rect(13, 14, 1, 1, main[2])
  },
  ears(p, _main, _sub, hair) {
    p.poly(
      [
        [7, 7],
        [7, -1],
        [13, 5]
      ],
      hair
    )
    p.poly(
      [
        [17, 5],
        [22, -1],
        [23, 7]
      ],
      hair
    )
    p.line(9, 3, 9, 5, rgb('f2a6b8'))
    p.line(21, 3, 21, 5, rgb('f2a6b8'))
  }
}

function dome(p: Pixels, r: Ramp, bottom: number) {
  for (let y = 2; y < bottom; y++)
    for (let x = 6; x < 25; x++) {
      const d = ((x - 15) / 7.8) ** 2 + ((y - 9.6) / 7.8) ** 2
      if (d <= 1) p.set(x, y, x < 10 ? r[1] : y < 5 && x < 17 ? r[3] : x > 19 ? r[1] : r[2])
    }
}

function hood(p: Pixels, r: Ramp) {
  for (let y = 2; y < 19; y++)
    for (let x = 5; x < 25; x++) {
      const outer = ((x - 14.6) / 8.4) ** 2 + ((y - 10.4) / 8.2) ** 2 <= 1
      const face = ((x - 17.5) / 5.4) ** 2 + ((y - 12) / 5) ** 2 <= 1
      if (outer && !face) p.set(x, y, x < 9 ? r[0] : y < 5 ? r[3] : x > 20 ? r[1] : r[2])
      else if (outer && y < 9) p.set(x, y, r[0])
    }
}

// Weapons sit in the front hand, around (23, 22).
const weapons: Record<string, Paint> = {
  none() {},
  sword(p) {
    blade(p, 24, 21, 29, 8, 2)
    p.line(21, 19, 27, 22, gold[2], 1)
  },
  twin(p) {
    blade(p, 24, 21, 30, 11, 1)
    blade(p, 7, 23, 1, 12, 1)
  },
  greatsword(p) {
    blade(p, 24, 22, 30, 3, 3)
    p.line(20, 19, 28, 23, gold[2], 1)
  },
  katana(p, _main, sub) {
    p.line(23, 22, 27, 14, steel[3])
    p.line(27, 14, 29, 5, steel[3])
    p.line(24, 22, 28, 14, steel[1])
    p.line(22, 26, 23, 22, sub[1], 2)
    p.rect(22, 21, 4, 1, gold[2])
  },
  rapier(p) {
    p.line(23, 21, 31, 9, steel[3])
    p.ball(23, 21, 2, 2, gold)
  },
  cutlass(p) {
    p.line(23, 22, 28, 16, steel[2], 2)
    p.line(28, 16, 29, 9, steel[3], 2)
    p.ball(23, 22, 2, 1.6, gold)
  },
  dagger(p) {
    blade(p, 24, 21, 28, 14, 1)
    p.line(22, 20, 26, 22, gold[1])
  },
  fists(p, main) {
    p.ball(24, 21, 2.8, 2.6, main)
    p.ball(8, 22, 2.6, 2.4, main)
  },
  spear(p) {
    p.line(19, 31, 28, 6, wood[2])
    p.poly(
      [
        [26, 8],
        [30, 8],
        [30, 0]
      ],
      steel
    )
  },
  lance(p, _main, sub) {
    p.line(17, 29, 30, 3, sub[2], 2)
    p.poly(
      [
        [25, 9],
        [31, 10],
        [31, -1]
      ],
      steel
    )
  },
  axe(p) {
    p.line(21, 28, 27, 9, wood[2])
    p.poly(
      [
        [25, 9],
        [31, 6],
        [32, 15],
        [26, 14]
      ],
      steel
    )
  },
  greataxe(p) {
    p.line(20, 30, 27, 4, wood[2], 2)
    p.poly(
      [
        [26, 4],
        [32, 1],
        [32, 14],
        [26, 11]
      ],
      steel
    )
    p.poly(
      [
        [25, 4],
        [20, 2],
        [19, 11],
        [24, 11]
      ],
      steel
    )
  },
  bow(p) {
    for (let i = -9; i <= 9; i++) p.set(28 - (i * i) / 18, 19 + i, wood[i < 0 ? 3 : 1])
    p.line(23.5, 10, 23.5, 28, white)
    p.line(20, 19, 30, 19, steel[2])
  },
  shield(p, main) {
    p.poly(
      [
        [20, 14],
        [30, 14],
        [30, 23],
        [25, 29],
        [20, 23]
      ],
      main
    )
    p.line(20, 14, 30, 14, steel[3])
    p.rect(24, 16, 2, 9, gold[2])
    p.rect(22, 19, 6, 2, gold[2])
  },
  tower(p, main) {
    p.poly(
      [
        [18, 11],
        [30, 11],
        [30, 30],
        [18, 30]
      ],
      main
    )
    p.rect(18, 11, 12, 1, steel[3])
    p.rect(18, 29, 12, 1, steel[0])
    p.ball(24, 20, 3, 3, gold)
  },
  flail(p) {
    p.line(22, 22, 26, 14, wood[2])
    p.line(26, 14, 28, 19, steel[1])
    p.ball(28, 21, 3.4, 3.4, ramp('6a7284'))
    p.set(27, 19, white)
  },
  boomerang(p, main) {
    p.line(24, 21, 30, 15, main[2], 2)
    p.line(24, 14, 30, 15, main[3], 2)
  },
  gun(p) {
    p.rect(21, 18, 10, 2, steel[1])
    p.rect(21, 17, 10, 1, steel[3])
    p.line(22, 20, 21, 24, wood[2], 2)
  },
  staff(p, main, sub) {
    p.line(24, 30, 26, 9, wood[2])
    p.ball(26, 7, 3, 3, sub)
    p.set(25, 5, white)
    void main
  },
  wand(p, _main, sub) {
    p.line(23, 22, 28, 14, sub[1])
    p.stamp(26, 10, ['  a  ', ' aaa ', 'aawaa', ' aaa ', '  a  '], { a: gold[3], w: white })
  },
  torch(p) {
    p.line(23, 25, 26, 15, wood[2], 2)
    p.ball(26, 11, 3, 4, ramp('f07a2c'))
    p.ball(26, 12, 1.6, 2.2, ramp('ffe070'))
  },
  orb(p, _main, sub) {
    p.ball(26, 18, 4, 4, sub)
    p.set(24, 16, white)
    p.set(25, 15, white)
  },
  book(p, main) {
    p.poly(
      [
        [20, 18],
        [31, 16],
        [31, 24],
        [20, 26]
      ],
      main
    )
    p.line(21, 19, 30, 17, white)
    p.line(25, 18, 25, 25, gold[2])
  },
  jar(p, _main, sub) {
    p.ball(26, 22, 4, 4.4, sub)
    p.rect(24, 16, 4, 2, sub[3])
    p.rect(24, 18, 4, 1, sub[0])
  },
  flask(p, _main, sub) {
    p.ball(26, 21, 3.4, 3.2, sub)
    p.rect(25, 14, 2, 4, rgb('dff0f0'))
    p.rect(24, 13, 4, 1, wood[2])
    p.set(25, 20, white)
  },
  fan(p, main, sub) {
    p.poly(
      [
        [22, 23],
        [22, 12],
        [28, 12],
        [32, 18]
      ],
      sub
    )
    for (const [x, y] of [
      [23, 13],
      [27, 13],
      [31, 18]
    ])
      p.line(22, 23, x, y, main[1])
  },
  feathers(p, _main, sub) {
    p.line(22, 24, 25, 19, wood[1])
    for (const x of [22, 25, 28, 30]) p.limb(25, 19, x, 10 + Math.abs(x - 25), 1.2, 1.6, sub)
  },
  hammer(p) {
    p.line(22, 27, 26, 13, wood[2])
    p.poly(
      [
        [21, 9],
        [31, 11],
        [30, 16],
        [20, 14]
      ],
      steel
    )
  },
  wrench(p) {
    p.line(22, 26, 27, 14, steel[2], 2)
    p.ball(28, 12, 2.6, 2.6, steel)
    p.clear(29, 10)
    p.clear(29, 11)
  },
  snake(p) {
    const s = ramp('4fa05a')
    p.limb(22, 26, 27, 21, 1.8, 1.8, s)
    p.limb(27, 21, 23, 16, 1.8, 1.6, s)
    p.limb(23, 16, 28, 11, 1.6, 2.2, s)
    p.set(29, 10, red)
  },
  bomb(p) {
    p.ball(26, 20, 4, 4, ramp('3c3c4a'))
    p.line(26, 16, 29, 12, wood[3])
    p.ball(29, 11, 1.6, 1.6, ramp('ffb030'))
  },
  clock(p) {
    p.ball(26, 19, 5, 5, gold)
    p.ball(26, 19, 3.6, 3.6, ramp('f6f0dc'))
    p.line(26, 19, 26, 16, ink)
    p.line(26, 19, 28, 20, ink)
  },
  cane(p) {
    p.line(24, 30, 25, 16, wood[2])
    p.line(25, 16, 28, 16, wood[3])
  },
  ladle(p) {
    p.line(23, 25, 27, 12, steel[2])
    p.ball(28, 11, 2.8, 2.2, steel)
  },
  lantern(p) {
    p.line(22, 18, 28, 14, wood[1])
    p.ball(28, 20, 3, 3.8, ramp('ffc850'))
    p.rect(26, 15, 5, 1, ink)
    p.rect(26, 24, 5, 1, ink)
  },
  whip(p) {
    for (let i = 0; i < 26; i++) p.set(23 + Math.sin(i / 4) * 4 + i / 6, 24 - i * 0.6, leather[2])
  },
  needle(p) {
    for (const [x, y] of [
      [27, 12],
      [30, 15],
      [31, 19]
    ])
      p.line(23, 21, x, y, steel[3])
  },
  scythe(p) {
    p.line(20, 31, 27, 3, wood[1])
    p.line(27, 3, 14, 2, steel[3], 2)
    p.line(14, 2, 9, 7, steel[2])
  },
  lute(p) {
    p.ball(21, 23, 4.4, 3.6, wood)
    p.line(24, 21, 30, 13, wood[3], 2)
    p.set(21, 23, ink)
    p.rect(29, 11, 3, 2, wood[0])
  },
  flag(p, main) {
    p.line(23, 31, 25, 0, wood[2])
    p.poly(
      [
        [25, 0],
        [32, 2],
        [32, 11],
        [25, 10]
      ],
      main
    )
    p.ball(29, 6, 1.8, 1.8, gold)
  },
  drum(p, main) {
    p.poly(
      [
        [18, 20],
        [30, 20],
        [29, 29],
        [19, 29]
      ],
      main
    )
    p.ball(24, 20, 6, 2.4, bone)
    p.line(24, 18, 29, 12, wood[3])
  },
  falcon(p) {
    const f = ramp('8a6238')
    p.ball(26, 14, 3, 4, f)
    p.ball(27, 9, 2.2, 2, bone)
    p.set(29, 9, gold[2])
    p.set(27, 8, ink)
    p.poly(
      [
        [23, 11],
        [18, 5],
        [25, 14]
      ],
      f
    )
  },
  key(p) {
    p.line(23, 25, 28, 13, gold[2], 2)
    p.ball(29, 11, 3, 3, gold)
    p.clear(29, 11)
    p.line(23, 25, 26, 26, gold[3])
  },
  cards(p, main) {
    for (const [x, y] of [
      [22, 13],
      [25, 14],
      [28, 16]
    ]) {
      p.rect(x, y, 4, 6, white)
      p.rect(x + 1, y + 2, 2, 2, main[2])
      p.rect(x, y, 1, 6, bone[1])
    }
  },
  talisman(p) {
    p.rect(24, 10, 5, 12, white)
    p.rect(24, 10, 5, 1, bone[1])
    p.line(26, 12, 26, 19, red)
    p.line(25, 13, 28, 13, red)
    p.line(25, 16, 28, 16, red)
  },
  mirror(p) {
    p.ball(27, 16, 4.6, 5.4, gold)
    p.ball(27, 16, 3.2, 4, ramp('bfe6f5'))
    p.line(25, 17, 28, 13, white)
    p.line(24, 27, 26, 21, gold[1], 2)
  },
  doll(p, main) {
    p.ball(26, 16, 2.6, 2.4, ramp('f2dcc0'))
    p.poly(
      [
        [24, 18],
        [28, 18],
        [30, 25],
        [22, 25]
      ],
      main
    )
    p.line(26, 6, 24, 14, bone[2])
    p.line(28, 6, 28, 14, bone[2])
    p.set(25, 16, ink)
    p.set(28, 16, ink)
  },
  bell(p) {
    p.poly(
      [
        [25, 12],
        [28, 12],
        [31, 21],
        [22, 21]
      ],
      gold
    )
    p.ball(26.5, 22, 1.4, 1.4, gold)
  },
  pendulum(p) {
    p.line(24, 17, 29, 25, bone[2])
    p.ball(29, 26, 2, 2, gold)
  },
  cauldron(p) {
    p.ball(26, 24, 5, 4.4, ramp('3a3a4a'))
    p.rect(21, 20, 11, 2, ramp('3a3a4a')[3])
    p.rect(22, 19, 9, 2, rgb('9ade5a'))
    p.set(25, 16, rgb('c8f28a'))
    p.set(28, 14, rgb('9ade5a'))
  },
  club(p) {
    const iron = ramp('5a5f70')
    p.line(22, 27, 24, 21, wood[2], 2)
    p.limb(24, 20, 29, 8, 2.4, 3.2, iron)
    for (const [x, y] of [
      [25, 14],
      [29, 13],
      [27, 9],
      [30, 7]
    ])
      p.set(x, y, white)
  }
}

function blade(p: Pixels, x0: number, y0: number, x1: number, y1: number, width: number) {
  p.line(x0, y0, x1, y1, steel[2], width)
  p.line(x0 - (width > 1 ? 1 : 0), y0, x1 - (width > 1 ? 1 : 0), y1, steel[3])
}

export function paintUnit(unit: Unit, index: number) {
  const [hat, weapon, body, hair, main, sub] = unit.look as Look
  const p = new Pixels(UNIT_SIZE + 2, UNIT_SIZE + 4)
  const inner = new Pixels(UNIT_SIZE + 2, UNIT_SIZE + 4)
  // Room above the head for tall hats.
  const shifted = offset(inner, 1, 3)
  const colors = [
    ramp(main),
    ramp(sub),
    ramp(hair),
    ramp(skins[(index * 7) % skins.length])
  ] as const
  bodies[body](shifted, ...colors)
  // The back arm goes behind the head but over the body.
  shifted.limb(10, 20, 8, 23, 1.6, 1.4, body === 'bare' ? colors[3] : colors[0])
  head(shifted, colors[2], colors[3])
  hats[hat](shifted, ...colors)
  weapons[weapon](shifted, ...colors)
  shifted.limb(19, 20, 22, 21, 1.6, 1.3, body === 'bare' ? colors[3] : colors[0])
  shifted.ball(23, 21.5, 1.5, 1.5, colors[3])
  p.data.set(inner.data)
  return p.outline(ink)
}

/** The same canvas, drawn on with a shifted origin. */
function offset(target: Pixels, dx: number, dy: number) {
  const view = Object.create(target) as Pixels
  view.set = (x, y, color, alpha) => target.set(x + dx, y + dy, color, alpha)
  view.filled = (x, y) => target.filled(x + dx, y + dy)
  view.clear = (x, y) => target.clear(x + dx, y + dy)
  return view
}
