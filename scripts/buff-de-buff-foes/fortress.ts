import { bone, glow, goldLeaf, metal, pit, ring, skull, spike, stone, strands } from './kit.ts'
import {
  box,
  cone,
  ellipsoid,
  Figure,
  lathe,
  type Material,
  plate,
  ramp,
  type Scene,
  torus,
  tube,
  type V3
} from './sculpt.ts'

function cannon(): Scene {
  const f = new Figure()
  const iron = metal(258, 0.045, 0.52)
  const brass = goldLeaf()
  const black = metal(276, 0.024, 0.6, { high: 0.54 })
  f.add(black, box([0, 51, -1], [33, 17, 39], 7))
  f.both((s) => {
    for (const z of [-23, 23]) {
      const x = s * 43
      f.add(iron, cone([s * 28, 53, z], [x, 29, z * 1.12], 12, 8))
      f.add(brass, ellipsoid([x, 29, z * 1.12], 11))
      f.add(black, cone([x, 29, z * 1.12], [x, 10, z * 1.26], 8, 10))
      f.add(iron, box([x, 7, z * 1.26], [13, 7, 17], 3))
      for (const t of [-6, 6]) f.add(brass, box([x + t, 7, z * 1.26 + 12], [3, 7, 7], 1))
    }
    f.add(iron, box([s * 25, 71, 0], [9, 27, 28], 6))
    f.add(brass, torus([s * 33, 76, 1], 15, 3, { y: 90 }))
    f.add(black, ellipsoid([s * 35, 76, 1], [6, 11, 11]))
    f.add(glow(20, 0.82), box([s * 15, 52, 38], [10, 3, 3], 1, { z: s * 16 }))
    // Flared chimneys vent sparks behind the breech.
    f.add(
      iron,
      lathe(
        [s * 19, 60, -30],
        [
          [8, 0],
          [7, 38],
          [10, 42],
          [10, 48]
        ]
      )
    )
    f.add(glow(32, 0.68), ellipsoid([s * 19, 108, -30], [7, 1, 7]))
    for (let i = 0; i < 4; i++)
      f.add(
        glow(47, 0.8),
        ellipsoid([s * (17 + Math.sin(i) * 7), 116 + i * 5, -32 - i * 3], 2 - 0.35 * i)
      )
  })
  const at: V3 = [0, 87, 0]
  f.add(
    iron,
    lathe(
      at,
      [
        [16, -24],
        [22, -17],
        [22, 8],
        [16, 54],
        [20, 58],
        [20, 70]
      ],
      { turn: { x: 90 } }
    )
  )
  for (const [z, r] of [
    [5, 22],
    [34, 19],
    [58, 20],
    [69, 20]
  ])
    f.add(brass, torus([0, 87, z], r, 2.5))
  f.cut(pit, ellipsoid([0, 87, 72], [15, 15, 28]))
  f.add(glow(28, 0.58), ellipsoid([0, 87, 50], 9))
  return { figure: f, width: 197, height: 154, yaw: -47, pitch: 11, rim: [238, 132, 85] }
}

function lantern(): Scene {
  const f = new Figure()
  const iron = metal(279, 0.055, 0.42, { high: 0.63 })
  const bronze = metal(63, 0.115)
  const flame: Material = {
    ramp: ramp(28, 0.195, { low: 0.23, high: 0.99, dark: 350, light: 96, turn: 0.95 }),
    glow: 0.67
  }
  f.add(iron, torus([0, 135, 0], 16, 4))
  f.add(
    bronze,
    lathe(
      [0, 105, 0],
      [
        [39, 0],
        [38, 4],
        [17, 15],
        [8, 18],
        [7, 26]
      ]
    )
  )
  f.add(
    iron,
    lathe(
      [0, 12, 0],
      [
        [6, 0],
        [8, 10],
        [27, 14],
        [35, 22],
        [35, 27]
      ]
    )
  )
  f.add(bronze, torus([0, 37, 0], 35, 3, { x: 90 }))
  f.add(iron, torus([0, 105, 0], 39, 3, { x: 90 }))
  for (const [x, , z] of ring([0, 0, 0], 32, 6)) {
    f.add(iron, cone([x, 38, z], [x * 1.13, 105, z * 1.13], 3, 3))
    f.add(bronze, ellipsoid([x, 44, z], 4))
    f.add(bronze, ellipsoid([x * 1.12, 99, z * 1.12], 4))
  }
  f.add(flame, ellipsoid([0, 63, 1], [28, 30, 28]))
  f.add(
    flame,
    spike(
      [
        [0, 74, 0],
        [10, 89, 0],
        [3, 108, 0]
      ],
      18
    )
  )
  f.both((s) => {
    f.add(pit, ellipsoid([s * 11, 69, 25], [10, 7, 5], { z: s * 25 }))
    f.add(glow(89, 0.99), ellipsoid([s * 10, 69, 29], [5, 5, 3]))
    f.add(
      flame,
      spike(
        [
          [s * 19, 59, -6],
          [s * 49, 57, 1],
          [s * 58, 82, 6],
          [s * 50, 106, 6]
        ],
        14
      )
    )
    f.add(
      flame,
      spike(
        [
          [s * 51, 65, 2],
          [s * 68, 74, 2],
          [s * 73, 98, 6]
        ],
        9
      )
    )
    f.add(
      glow(69, 0.92),
      spike(
        [
          [s * 48, 60, 9],
          [s * 58, 76, 12],
          [s * 54, 92, 10]
        ],
        6
      )
    )
  })
  f.add(pit, ellipsoid([0, 52, 26], [14, 6, 3]))
  for (let i = -2; i <= 2; i++)
    f.add(glow(72), cone([i * 5, 57, 28], [i * 5, 51 + (i % 2), 29], 2, 0.5))
  return { figure: f, width: 166, height: 164, yaw: -12, pitch: 7, rim: [233, 63, 27] }
}

function rook(): Scene {
  const f = new Figure()
  const ivory = stone(90, 0.044, 15, { low: 0.26, high: 0.99 })
  const shade = metal(268, 0.05, 0.5, { high: 0.64 })
  const gold = goldLeaf()
  // Like a chess rook with an all-seeing eye inside the parapet.
  f.add(
    ivory,
    lathe(
      [0, 0, 0],
      [
        [43, 2],
        [42, 10],
        [36, 14],
        [34, 25],
        [27, 32],
        [19, 67],
        [20, 85],
        [29, 94],
        [29, 101],
        [39, 109],
        [39, 123]
      ]
    )
  )
  for (const [y, r] of [
    [8, 43],
    [24, 33],
    [90, 26],
    [99, 30],
    [112, 39]
  ])
    f.add(gold, torus([0, y, 0], r, 3, { x: 90 }))
  for (const [i, [x, , z]] of ring([0, 0, 0], 32, 8).entries())
    f.add(ivory, box([x, 129, z], [7, 10, 8], 1, { y: -45 * i }))
  f.add(shade, ellipsoid([0, 70, 16], 27))
  f.add(gold, torus([0, 70, 32], 24, 3))
  f.add(glow(183, 0.77), ellipsoid([0, 70, 37], [19, 18, 12]))
  f.add(pit, ellipsoid([0, 70, 47], [6, 15, 4]))
  f.add(bone, ellipsoid([-6, 78, 49], 3))
  f.both((s) => {
    f.add(shade, cone([s * 18, 76, 10], [s * 39, 86, 0], 9, 5))
    for (const i of [0, 1, 2]) {
      const x = s * (48 + 10 * i)
      f.add(
        ivory,
        spike(
          [
            [x, 56 + i * 9, 4],
            [x + s * 5, 89 + i * 9, 0],
            [x + s * 2, 114 + i * 9, -5]
          ],
          8
        )
      )
      f.add(gold, cone([x, 62 + i * 9, 6], [x + s * 3, 84 + i * 9, 5], 4, 2))
    }
  })
  return { figure: f, width: 163, height: 151, yaw: -22, pitch: 8, rim: [93, 211, 239] }
}

function axe(): Scene {
  const f = new Figure()
  const iron = metal()
  const rust = metal(20, 0.14, 0.47)
  const gold = goldLeaf()
  const leather = strands(16, 0.085, { high: 0.63 })
  f.add(leather, cone([0, 6, 0], [0, 160, 0], 5, 6))
  for (let y = 11; y < 75; y += 7) f.add(rust, torus([0, y, 0], 5, 1.6, { x: 80 }))
  f.add(gold, ellipsoid([0, 7, 0], 7))
  f.add(gold, cone([0, 145, 0], [0, 185, 0], 9, 0.4))
  f.add(rust, box([0, 118, 0], [17, 24, 11], 3))
  f.both((s) => {
    for (const [m, scale, depth] of [
      [iron, 1, 4],
      [rust, 0.85, 6]
    ] as const) {
      const edge = [
        [8, -14],
        [41, -17],
        [57, -33],
        [62, -51],
        [77, -28],
        [81, 0],
        [77, 28],
        [62, 51],
        [57, 33],
        [41, 17],
        [8, 14]
      ] as const
      f.add(
        m,
        plate(
          [0, 118, 0],
          edge.map(([x, y]) => [s * x * scale, y * scale]),
          depth,
          { round: 1.5 }
        )
      )
    }
    f.add(
      gold,
      plate(
        [s * 42, 118, 7],
        [
          [-14, 0],
          [0, 8],
          [14, 0],
          [0, -8]
        ],
        2
      )
    )
    f.add(glow(27, 0.76), ellipsoid([s * 42, 118, 9], 4))
    f.add(
      gold,
      spike(
        [
          [s * 9, 137, 7],
          [s * 25, 156, 2],
          [s * 49, 167, -4]
        ],
        6
      )
    )
    f.add(
      rust,
      spike(
        [
          [s * 8, 88, 1],
          [s * 24, 71, 6],
          [s * 22, 54, 16]
        ],
        5
      )
    )
  })
  skull(f, [0, 117, 19], 21, glow(17))
  f.add(gold, torus([0, 85, 0], 12, 4, { x: 90 }))
  return { figure: f, width: 182, height: 196, yaw: -16, pitch: 5, rim: [230, 113, 115] }
}

function cauldron(): Scene {
  const f = new Figure()
  const iron = metal(302, 0.068, 0.51)
  const brass = goldLeaf()
  const brew: Material = { ramp: ramp(135, 0.19, { low: 0.22, high: 0.97 }), gloss: 1, thin: 0.62 }
  f.add(
    iron,
    lathe(
      [0, 10, 0],
      [
        [24, 0],
        [43, 10],
        [55, 34],
        [54, 49],
        [44, 66],
        [45, 75]
      ]
    )
  )
  f.add(brass, torus([0, 84, 0], 45, 5, { x: 90 }))
  f.add(brew, ellipsoid([0, 85, 0], [44, 5, 44]))
  for (const [i, [x, , z]] of ring([0, 0, 0], 42, 7).entries()) {
    f.add(iron, cone([x * 0.7, 23, z * 0.7], [x, 5, z], 8, 5))
    f.add(brass, ellipsoid([x * 1.28, 51, z * 1.28], 3))
    const high = Math.sin(i * 3.6)
    f.add(brew, ellipsoid([x * 0.73, 87, z * 0.73], 7 + high * 4))
    f.add(brew, ellipsoid([x * 0.8, 122 + high * 17, z * 0.8], 6 + high * 2))
  }
  f.both((s) => {
    f.add(brass, torus([s * 52, 60, 0], 16, 4))
    f.add(brass, ellipsoid([s * 16, 50, 50], [11, 7, 5], { z: s * 22 }))
    f.add(pit, ellipsoid([s * 16, 50, 53], [9, 5, 4], { z: s * 22 }))
    f.add(glow(129), ellipsoid([s * 16, 50, 57], 3))
    f.add(
      brew,
      spike(
        [
          [s * 22, 86, 30],
          [s * 32, 85, 42],
          [s * 34, 63, 44],
          [s * 38, 41, 45]
        ],
        7
      )
    )
  })
  f.add(strands(38, 0.08), cone([4, 89, 0], [51, 138, -15], 4, 5))
  f.add(brass, torus([56, 143, -17], 7, 3))
  f.add(
    brew,
    spike(
      [
        [0, 89, -7],
        [-16, 110, -7],
        [1, 133, -6],
        [0, 150, -9]
      ],
      18
    )
  )
  f.add(pit, ellipsoid([0, 31, 46], [18, 7, 5]))
  for (let i = -2; i <= 2; i++)
    f.add(bone, cone([i * 6, 36, 49], [i * 6, 31 - (i % 2) * 3, 52], 2, 0.4))
  return { figure: f, width: 158, height: 173, yaw: -19, pitch: 15, rim: [139, 241, 104] }
}

function gargoyle(): Scene {
  const f = new Figure()
  const rock = stone(227, 0.047)
  const slate = stone(264, 0.065, 7, { high: 0.64 })
  const tooth = stone(87, 0.03)
  f.add(slate, box([0, 7, 7], [55, 7, 40], 2))
  f.add(rock, ellipsoid([0, 58, -5], [22, 36, 22]))
  f.add(rock, ellipsoid([0, 85, 6], [33, 25, 22]), 5)
  f.add(rock, ellipsoid([0, 111, 17], [26, 24, 23]), 6)
  f.add(rock, ellipsoid([0, 105, 35], [16, 12, 16]), 4)
  f.add(pit, ellipsoid([0, 98, 46], [13, 5, 5]))
  f.both((s) => {
    f.add(rock, ellipsoid([s * 27, 42, 3], [17, 23, 26], { x: 32 }))
    f.add(rock, cone([s * 27, 43, 21], [s * 37, 21, 1], 13, 8))
    f.add(rock, ellipsoid([s * 37, 20, 12], [12, 6, 18]))
    f.add(rock, cone([s * 28, 87, 14], [s * 40, 57, 19], 12, 8), 3)
    f.add(rock, cone([s * 40, 57, 19], [s * 21, 24, 42], 10, 6))
    for (let i = -1; i <= 1; i++)
      f.add(
        tooth,
        spike(
          [
            [s * 21 + i * 5, 24, 42],
            [s * 21 + i * 6, 21, 53],
            [s * 21 + i * 7, 13, 56]
          ],
          4
        )
      )
    f.add(
      slate,
      spike(
        [
          [s * 15, 123, 12],
          [s * 30, 138, 5],
          [s * 26, 158, -5]
        ],
        9
      )
    )
    f.add(
      rock,
      spike(
        [
          [s * 17, 113, 13],
          [s * 32, 118, 14],
          [s * 42, 130, 8]
        ],
        9
      )
    )
    f.add(pit, ellipsoid([s * 12, 115, 36], [8, 7, 5]))
    f.add(glow(28, 0.78), ellipsoid([s * 12, 115, 40], [7, 3, 4], { z: s * 28 }))
    f.add(rock, cone([s * 4, 118, 41], [s * 23, 127, 30], 3, 6))
    f.add(tooth, cone([s * 8, 102, 50], [s * 9, 90, 50], 3, 0.2))
    f.add(pit, ellipsoid([s * 4, 109, 50], 2.3))
    const wing = [
      [12, 83],
      [58, 133],
      [88, 132],
      [104, 100],
      [99, 60],
      [85, 76],
      [69, 68],
      [65, 48],
      [52, 60],
      [36, 49]
    ] as const
    f.add(
      slate,
      plate(
        [0, 0, -22],
        wing.map(([x, y]) => [s * x, y]),
        4
      )
    )
    f.add(rock, cone([s * 17, 72, -12], [s * 60, 134, -20], 10, 6))
    for (const [x, y] of [
      [36, 49],
      [65, 48],
      [99, 60]
    ])
      f.add(
        rock,
        spike(
          [
            [s * 60, 134, -18],
            [s * (x * 0.7 + 25), 113, -15],
            [s * x, y, -16]
          ],
          6
        )
      )
  })
  return { figure: f, width: 226, height: 175, yaw: -19, pitch: 8, rim: [225, 153, 102] }
}

function phoenix(): Scene {
  const f = new Figure()
  const scarlet = { ...strands(25, 0.19, { dark: 350 }), thin: 0.3 }
  const gold = goldLeaf(0.32)
  const fire = { ...strands(55, 0.175, { dark: 13, light: 100 }), thin: 0.64 }
  f.add(scarlet, ellipsoid([0, 90, 0], [21, 32, 22]))
  f.add(gold, ellipsoid([0, 91, 12], [13, 24, 14]))
  f.add(
    scarlet,
    tube(
      [
        [0, 102, 3],
        [3, 124, 13],
        [0, 133, 27]
      ],
      (t) => 14 - 5 * t
    )
  )
  f.add(fire, ellipsoid([0, 133, 29], [13, 14, 16]))
  f.add(
    gold,
    spike(
      [
        [0, 132, 39],
        [0, 129, 55],
        [0, 119, 59]
      ],
      7
    )
  )
  f.both((s) => {
    f.add(pit, ellipsoid([s * 9, 136, 39], 5))
    f.add(glow(84), ellipsoid([s * 10, 136, 42], 3))
    f.add(
      scarlet,
      spike(
        [
          [s * 6, 141, 30],
          [s * 11, 156, 13],
          [s * 7, 173, 7]
        ],
        5
      )
    )
    f.add(scarlet, cone([s * 11, 104, -2], [s * 48, 124, -5], 15, 9))
    for (let i = 0; i < 8; i++) {
      const x = 67 + 8 * i - 1.35 * i * i
      const y = 187 - 16 * i
      f.add(
        i % 2 ? scarlet : fire,
        spike(
          [
            [s * (47 - i * 4), 123 - i * 4, -4],
            [s * x, y * 0.68 + 40, -11],
            [s * (x + 24), y, -10]
          ],
          10
        )
      )
      f.add(
        gold,
        spike(
          [
            [s * (46 - i * 4), 120 - i * 4, 2],
            [s * (x - 7), y * 0.55 + 50, -2],
            [s * (x + 6), y * 0.76 + 27, -3]
          ],
          6
        )
      )
    }
    f.add(gold, cone([s * 11, 78, 6], [s * 16, 62, 24], 4, 3))
    for (let i = -1; i <= 1; i++)
      f.add(
        gold,
        spike(
          [
            [s * 16 + i * 4, 62, 24],
            [s * 16 + i * 6, 62, 31],
            [s * 16 + i * 6, 54, 32]
          ],
          2
        )
      )
    for (let i = 0; i < 3; i++)
      f.add(
        i % 2 ? scarlet : fire,
        spike(
          [
            [s * 6, 75, -9],
            [s * (10 + i * 9), 39 + i * 9, -25],
            [s * (30 + i * 13), 16 + i * 8, -20],
            [s * (43 + i * 14), 4 + i * 17, -2]
          ],
          9
        )
      )
  })
  return { figure: f, width: 243, height: 205, yaw: -21, pitch: 5, rim: [255, 198, 51] }
}

export const fortress: Record<string, () => Scene> = {
  cannon,
  lantern,
  rook,
  axe,
  cauldron,
  gargoyle,
  phoenix
}
