import { prism } from './beasts.ts'
import {
  bone,
  flesh,
  glow,
  goldLeaf,
  gum,
  metal,
  mossy,
  pit,
  ring,
  scales,
  skin,
  spike,
  strands
} from './kit.ts'
import {
  box,
  cone,
  ellipsoid,
  Figure,
  type Material,
  plate,
  ramp,
  type Scene,
  torus,
  tube,
  type V3
} from './sculpt.ts'

function hare(): Scene {
  const f = new Figure()
  const fur = strands(76, 0.038, { low: 0.31, high: 0.99 }, { along: 'z' })
  const mane = strands(52, 0.09)
  const rose = flesh(3, 0.145)
  f.add(mane, ellipsoid([0, 29, -6], [21, 24, 29]))
  f.add(fur, ellipsoid([0, 30, 9], [17, 20, 19]), 4)
  f.add(fur, ellipsoid([0, 38, -35], 11), 2)
  f.add(fur, ellipsoid([0, 51, 20], [22, 19, 21]), 4)
  f.both((s) => {
    f.add(mane, ellipsoid([s * 17, 21, -11], [12, 20, 19]), 4)
    f.add(fur, ellipsoid([s * 19, 6, 1], [9, 6, 20]))
    f.add(fur, cone([s * 10, 29, 18], [s * 13, 8, 22], 7, 5), 3)
    f.add(fur, ellipsoid([s * 13, 5, 28], [7, 5, 10]), 2)
    for (const t of [-3, 3]) f.cut(mane, ellipsoid([s * 13 + t, 6, 38], [0.7, 4, 4]))
    // Ears swept back at different angles.
    const turn = { z: -s * 15, x: -33 - s * 13 }
    f.add(mane, ellipsoid([s * 14, 78, 2], [9, 30, 6], turn), 2)
    f.add(rose, ellipsoid([s * 14, 81, 6], [5, 23, 3], turn))
    f.add(fur, ellipsoid([s * 6, 46, 38], [8, 6, 7]), 2)
    f.add(pit, ellipsoid([s * 14, 54, 34], [5, 6, 4], { z: -s * 24 }))
    f.add(glow(15, 0.62), ellipsoid([s * 14, 54, 36], [3, 4, 3]))
    f.add(bone, ellipsoid([s * 14 - 1, 56, 38], 1.4))
    f.add(fur, cone([s * 8, 57, 37], [s * 21, 62, 27], 2, 4), 1)
    f.add(bone, box([s * 2, 41, 43], [1.8, 3, 1], 0.5))
  })
  f.add(rose, ellipsoid([0, 49, 44], [3, 2, 2]))
  f.add(goldLeaf(), cone([0, 65, 32], [0, 81, 57], 5, 0.4))
  return { width: 130, height: 120, figure: f, yaw: -47, pitch: 8 }
}

function wasp(): Scene {
  const f = new Figure()
  const amber = metal(77, 0.16, 0.25)
  const dark = metal(280, 0.065, 0.45, { high: 0.6 })
  const wing = { ...metal(211, 0.07, 0.3, { low: 0.3 }), thin: 0.45 }
  f.add(dark, ellipsoid([0, 60, -5], [19, 20, 23]))
  f.add(
    { ...amber, over: { ramp: dark.ramp, where: (_, y) => Math.sin(y * 0.48) } },
    ellipsoid([0, 37, -23], [16, 28, 16], { x: -13 })
  )
  f.add(dark, cone([0, 17, -18], [0, 1, -9], 6, 0.2))
  f.add(amber, ellipsoid([0, 69, 16], [19, 16, 16]))
  f.both((s) => {
    f.add(glow(26, 0.68), ellipsoid([s * 11, 71, 27], [8, 10, 5], { z: -s * 25 }))
    f.add(
      dark,
      spike(
        [
          [s * 10, 61, 24],
          [s * 13, 52, 32],
          [s * 3, 50, 41]
        ],
        5
      )
    )
    f.add(
      dark,
      spike(
        [
          [s * 8, 79, 23],
          [s * 13, 95, 31],
          [s * 23, 97, 36]
        ],
        2
      )
    )
    for (const i of [0, 1]) {
      f.add(
        wing,
        ellipsoid([s * (34 + i * 4), 92 - 24 * i, -15], [13, 39, 3], {
          z: -s * (42 + i * 36),
          x: -20
        })
      )
      f.add(dark, cone([s * 7, 67, -8], [s * 52, 116 - i * 42, -28], 2, 0.6))
      f.add(
        dark,
        spike(
          [
            [s * 10, 56, -8 * i],
            [s * (23 + 9 * i), 42, -6 * i],
            [s * (21 + 10 * i), 21, -13 * i],
            [s * (25 + 11 * i), 19, -9 * i]
          ],
          3.5
        )
      )
    }
    // Each forelimb folds into a gold lance.
    f.add(dark, cone([s * 12, 61, 5], [s * 31, 40, 12], 5, 4))
    f.add(amber, cone([s * 31, 40, 12], [s * 34, 45, 32], 5, 7))
    f.add(dark, ellipsoid([s * 34, 45, 32], [10, 10, 4]))
    f.add(amber, cone([s * 34, 45, 34], [s * 36, 54, 80], 7, 0.3))
  })
  return { width: 166, height: 133, figure: f, yaw: -34, pitch: 6 }
}

function snail(): Scene {
  const f = new Figure()
  const hide = skin(160, 0.12)
  const shell = metal(243, 0.08)
  const bronze = metal(62, 0.11)
  f.add(hide, ellipsoid([0, 13, -2], [22, 13, 61]), 3)
  f.add(
    hide,
    tube(
      [
        [0, 14, 21],
        [0, 18, 43],
        [0, 45, 51]
      ],
      (t) => 19 - 4 * t
    ),
    5
  )
  f.add(hide, ellipsoid([0, 47, 52], [18, 16, 16]), 3)
  f.add(gum, ellipsoid([0, 40, 66], [9, 3, 2]))
  f.both((s) => {
    f.add(hide, cone([s * 8, 51, 51], [s * 16, 76, 58], 5, 3), 2)
    f.add(hide, ellipsoid([s * 16, 76, 58], 8))
    f.add(pit, ellipsoid([s * 16, 76, 64], 5))
    f.add(glow(72), ellipsoid([s * 16, 76, 67], 3))
    f.add(
      hide,
      spike(
        [
          [s * 10, 44, 55],
          [s * 21, 39, 64],
          [s * 24, 47, 68]
        ],
        4
      )
    )
  })
  f.add(shell, ellipsoid([0, 47, -11], [28, 38, 39]))
  for (const i of [-1, 0, 1]) f.add(bronze, torus([i * 12, 47, -11], i ? 34 : 38, 2.3, { y: 90 }))
  // Spiral seam follows the near side of the shell.
  const seam: V3[] = []
  for (let i = 0; i <= 26; i++) {
    const r = 3 + 1.22 * i
    seam.push([
      28 * Math.sqrt(1 - (r / 38) ** 2),
      47 + Math.sin(i * 0.4) * r,
      -11 + Math.cos(i * 0.4) * r
    ])
  }
  f.add(
    bronze,
    tube(seam, () => 2.1, 2)
  )
  for (let i = 0; i <= 7; i++) {
    const p = (r: number): V3 => [0, 47 + Math.sin(i * 0.47) * r, -11 + Math.cos(i * 0.47) * r]
    f.add(shell, cone(p(38), p(53), 5, 0.4))
  }
  return { width: 147, height: 112, figure: f, yaw: -61, pitch: 9 }
}

function owl(): Scene {
  const f = new Figure()
  const dark = strands(310, 0.055, { high: 0.56 })
  const copper = strands(45, 0.11)
  const pale = strands(85, 0.055, { low: 0.26, high: 0.99 })
  const amber = goldLeaf()
  f.add(mossy(strands(53, 0.08, {}, { along: 'x' })), cone([-51, 7, 3], [48, 11, -1], 9, 11))
  f.add(copper, ellipsoid([0, 52, -1], [31, 39, 28]))
  f.add(pale, ellipsoid([0, 51, 11], [25, 32, 20]))
  for (let i = 0; i < 4; i++) {
    const y = 37 + i * 8
    for (const t of [-1, 0, 1]) {
      const x = t * 11 + (i % 2) * 4 - 2
      const z = 11 + 20 * Math.sqrt(1 - (x / 25) ** 2 - ((y - 51) / 32) ** 2)
      f.add(copper, cone([x - 3, y + 2, z], [x, y - 1, z], 1.5, 1))
      f.add(copper, cone([x + 3, y + 2, z], [x, y - 1, z], 1.5, 1))
    }
  }
  f.add(copper, ellipsoid([0, 90, 8], [38, 28, 27]))
  f.both((s) => {
    for (let i = -1; i <= 1; i++) {
      const x = s * 14 + 5 * i
      f.add(
        amber,
        spike(
          [
            [x, 24, 9],
            [x, 20, 14],
            [x, 12, 16]
          ],
          3
        )
      )
    }
    f.add(dark, ellipsoid([s * 29, 53, -5], [11, 33, 20], { x: 26, z: s * 8 }))
    for (let i = 0; i < 6; i++)
      f.add(
        i % 2 ? copper : dark,
        ellipsoid([s * (27 + 1.6 * i), 50, 8 - i * 4], [5, 30 - i, 8], { x: 24 })
      )
    f.add(
      dark,
      spike(
        [
          [s * 17, 104, 6],
          [s * 36, 115, 3],
          [s * 50, 139, -8]
        ],
        14
      )
    )
    f.add(pale, ellipsoid([s * 15, 90, 25], [18, 19, 10]))
    f.add(dark, ellipsoid([s * 15, 90, 31], [15, 14, 7]))
    f.add(glow(73, 0.72), ellipsoid([s * 15, 90, 36], [11, 10, 4]))
    f.add(pit, ellipsoid([s * 14, 90, 39], [7, 8, 3]))
    f.add(bone, ellipsoid([s * 14 - 2, 94, 41], 2))
    f.add(
      pale,
      spike(
        [
          [s * 5, 101, 36],
          [s * 22, 110, 28],
          [s * 42, 126, 12]
        ],
        5
      )
    )
    f.add(copper, cone([s * 3, 95, 39], [s * 31, 106, 31], 3, 6))
  })
  f.add(
    amber,
    spike(
      [
        [0, 90, 38],
        [0, 83, 45],
        [0, 72, 44]
      ],
      6
    )
  )
  return { figure: f, width: 130, height: 148, yaw: -20, pitch: 6, rim: [192, 132, 255] }
}

function bud(): Scene {
  const f = new Figure()
  const stalk = skin(145, 0.115)
  const leaf = strands(121, 0.12)
  const red = flesh(16, 0.175)
  const petals: Material = { ...strands(344, 0.17), thin: 0.24 }
  f.add(
    stalk,
    tube(
      [
        [0, 10, 0],
        [10, 34, -13],
        [14, 61, 4],
        [0, 80, 7]
      ],
      (t) => 12 - 4 * Math.sin(t * Math.PI)
    )
  )
  for (const [i, [x, , z]] of ring([0, 0, 0], 42, 9).entries()) {
    f.add(
      leaf,
      spike(
        [
          [0, 12, 0],
          [x * 0.71, 16 + (i % 3) * 8, z * 0.71],
          [x * 1.22, 1, z * 1.22]
        ],
        13
      )
    )
  }
  f.both((s) => {
    f.add(
      stalk,
      spike(
        [
          [0, 19, 0],
          [s * 36, 35, 1],
          [s * 46, 51, 13],
          [s * 60, 44, 13]
        ],
        7
      )
    )
    for (let i = 0; i < 4; i++) {
      const x = s * (15 + 9 * i)
      f.add(bone, cone([x, 26 + i * 7, 6], [x - s * 3, 36 + i * 7, 6], 2, 0.3))
    }
  })
  for (let i = 0; i < 12; i++) {
    const z = (i * Math.PI) / 6
    f.add(
      i % 2 ? petals : red,
      ellipsoid([Math.cos(z) * 30, 91 + Math.sin(z) * 30, 2], [13, 27, 6], { z: i * 30 - 90 })
    )
  }
  // Two rows of interlocking fangs around a round throat.
  f.add(red, ellipsoid([0, 91, 17], [34, 34, 21]))
  f.add(gum, ellipsoid([0, 91, 33], [26, 26, 9]))
  f.add(pit, ellipsoid([0, 91, 38], [20, 20, 6]))
  f.add(
    flesh(334),
    spike(
      [
        [0, 85, 44],
        [9, 73, 55],
        [13, 55, 69],
        [0, 46, 68]
      ],
      7
    )
  )
  for (let i = 0; i < 17; i++) {
    const p = (r: number, z: number): V3 => [Math.cos(i * 0.37) * r, 91 + Math.sin(i * 0.37) * r, z]
    f.add(bone, cone(p(24, 37), p(15 - (i % 2) * 6, 46), 3, 0.5))
    f.add(glow(78, 0.7), ellipsoid(p(30, 27), 2))
  }
  return { figure: f, width: 144, height: 153, yaw: -27, pitch: 9 }
}

function stag(): Scene {
  const f = new Figure()
  const fur = mossy(strands(50, 0.08, {}, { along: 'z' }), 125, -0.06)
  const ivory = strands(90, 0.04, { low: 0.26 })
  const wood = mossy(strands(85, 0.075), 138, -0.1)
  const hoof = metal(294, 0.035, 0.45, { high: 0.64 })
  f.add(fur, ellipsoid([0, 65, -7], [20, 21, 38]))
  f.add(fur, cone([0, 68, 17], [0, 108, 35], 17, 10), 4)
  f.add(
    ivory,
    spike(
      [
        [0, 99, 38],
        [0, 75, 37],
        [0, 51, 29]
      ],
      10
    )
  )
  f.add(fur, ellipsoid([0, 107, 39], [14, 15, 20]), 4)
  f.add(fur, cone([0, 108, 46], [0, 98, 65], 11, 7), 4)
  f.add(pit, ellipsoid([0, 100, 69], [7, 4, 4]))
  f.add(
    ivory,
    spike(
      [
        [0, 69, -38],
        [0, 78, -48],
        [0, 84, -53]
      ],
      8
    )
  )
  f.both((s) => {
    for (const z of [-31, 15]) {
      const x = s * 13
      const at = z + s * 8
      f.add(fur, ellipsoid([x, 58, z], [9, 21, 13]), 4)
      f.add(fur, cone([x, 53, z], [x, 28, at - 6], 8, 4))
      f.add(ivory, cone([x, 30, at - 6], [x, 7, at], 4, 3))
      f.add(hoof, box([x, 4, at + 2], [4, 5, 6], 2, { x: -13 }))
    }
    for (let i = 0; i < 7; i++) {
      const y = 66 + 7 * (i % 2)
      f.add(ivory, ellipsoid([s * (i % 2 ? 17 : 19), y, 6 - 5 * i], 2.3))
    }
    f.add(fur, ellipsoid([s * 20, 110, 33], [15, 6, 4], { z: s * 23 }))
    f.add(pit, ellipsoid([s * 11, 108, 51], [4, 5, 5]))
    f.add(glow(164), ellipsoid([s * 13, 108, 53], [3, 3, 3]))
    // Antlers split off the main sweep at each bend.
    f.add(
      wood,
      spike(
        [
          [s * 8, 116, 35],
          [s * 21, 127, 24],
          [s * 42, 138, 13],
          [s * 49, 165, 3]
        ],
        6
      )
    )
    for (const [x, y, z] of [
      [19, 126, 26],
      [32, 134, 18],
      [45, 146, 11]
    ]) {
      f.add(
        wood,
        spike(
          [
            [s * x, y, z],
            [s * (x - 2), y + 13, z + 5],
            [s * (x - 7), y + 25, z + 18]
          ],
          4
        )
      )
      f.add(glow(164, 0.75), ellipsoid([s * (x - 7), y + 25, z + 18], 2))
    }
  })
  return { figure: f, width: 185, height: 189, yaw: -50, pitch: 5, rim: [114, 245, 162] }
}

function moth(): Scene {
  const f = new Figure()
  const dust = strands(269, 0.135)
  const silk = strands(316, 0.105, { low: 0.28, high: 0.99 })
  const dark = strands(283, 0.08, { high: 0.47 })
  const blue = glow(196, 0.82)
  f.add(dark, ellipsoid([0, 56, 0], [12, 32, 13]))
  f.add(silk, ellipsoid([0, 83, 3], [18, 21, 18]))
  f.both((s) => {
    // Scalloped tips and eyespots.
    const wing: Material = {
      ...dust,
      thin: 0.35,
      over: { ramp: ramp(187, 0.1), where: (x, y) => Math.sin(Math.hypot(x, y - 72) * 0.43) - 0.61 }
    }
    f.add(
      wing,
      plate(
        [0, 72, -6],
        [
          [0, 7],
          [28 * s, 40],
          [66 * s, 59],
          [85 * s, 58],
          [78 * s, 36],
          [70 * s, 29],
          [71 * s, 22],
          [63 * s, 12],
          [64 * s, 6],
          [56 * s, 0],
          [22 * s, -11],
          [0, -5]
        ],
        3
      )
    )
    f.add(
      dark,
      spike(
        [
          [s * 8, 79, 0],
          [s * 54, 117, -2],
          [s * 83, 129, -3]
        ],
        4
      )
    )
    f.add(dust, ellipsoid([s * 35, 46, -7], [22, 33, 5], { z: s * 43 }))
    f.add(
      wing,
      spike(
        [
          [s * 41, 47, -7],
          [s * 63, 18, -6],
          [s * 51, 1, 3]
        ],
        10
      )
    )
    for (const [x, y, r] of [
      [46, 94, 16],
      [36, 49, 12]
    ]) {
      f.add(dark, ellipsoid([s * x, y, -2], [r, r, 3]))
      f.add(blue, torus([s * x, y, 0], r * 0.7, 1.8))
      f.add(silk, ellipsoid([s * (x - 3), y + 2, 1], [r * 0.32, r * 0.4, 2]))
    }
    for (let i = 0; i < 3; i++)
      f.add(
        dark,
        spike(
          [
            [s * 6, 77 - i * 6, 9],
            [s * (17 + i * 3), 66 - 8 * i, 19],
            [s * (14 + i * 4), 51 - i * 7, 20]
          ],
          2.5
        )
      )
    f.add(dark, ellipsoid([s * 10, 87, 16], [7, 9, 5]))
    f.add(blue, ellipsoid([s * 10, 87, 18], [5, 7, 4]))
    f.add(
      silk,
      spike(
        [
          [s * 6, 95, 5],
          [s * 15, 113, 4],
          [s * 28, 129, 14]
        ],
        4
      )
    )
    for (let i = 0; i < 5; i++)
      f.add(
        dust,
        cone([s * (11 + i * 3), 107 + i * 4, 7], [s * (4 + i * 3), 118 + i * 4, 10], 2, 0.2)
      )
  })
  return { figure: f, width: 182, height: 145, yaw: -17, pitch: 7, rim: [129, 188, 255] }
}

function bat(): Scene {
  const f = new Figure()
  const hide = strands(275, 0.078, { high: 0.61 })
  const membrane = { ...skin(341, 0.125, { high: 0.69 }), thin: 0.25 }
  f.add(hide, ellipsoid([0, 49, 0], [16, 24, 16]))
  f.add(hide, ellipsoid([0, 74, 8], [23, 19, 18]), 4)
  f.add(gum, ellipsoid([0, 65, 22], [13, 10, 5]))
  f.add(flesh(5), ellipsoid([0, 74, 25], [8, 5, 5]))
  f.both((s) => {
    f.add(hide, ellipsoid([s * 21, 96, 2], [10, 23, 6], { z: -s * 26 }))
    f.add(membrane, ellipsoid([s * 21, 96, 6], [7, 18, 4], { z: -s * 26 }))
    f.add(bone, cone([s * 8, 70, 26], [s * 7, 56, 31], 3, 0.4))
    f.add(pit, ellipsoid([s * 3, 74, 30], 1.6))
    f.add(glow(14, 0.72), ellipsoid([s * 12, 79, 22], [6, 4, 3], { z: s * 28 }))
    f.add(hide, cone([s * 5, 81, 25], [s * 19, 90, 19], 2, 4))
    f.add(hide, cone([s * 7, 37, 0], [s * 16, 21, 11], 6, 3))
    for (const t of [-4, 0, 4])
      f.add(
        bone,
        spike(
          [
            [s * 16 + t, 21, 11],
            [s * 16 + t, 21, 17],
            [s * 16 + t, 14, 17]
          ],
          2
        )
      )
    const tip: V3 = [s * 50, 94, -5]
    f.add(hide, cone([s * 9, 54, 1], tip, 6, 4))
    f.add(bone, spike([tip, [s * 51, 105, 0], [s * 46, 112, 4]], 4))
    const scallop = [
      [10, 38],
      [21, 50],
      [32, 51],
      [39, 39],
      [46, 55],
      [58, 59],
      [65, 52],
      [73, 70],
      [85, 74],
      [98, 68],
      [78, 90],
      [50, 97],
      [9, 56]
    ] as const
    f.add(
      membrane,
      plate(
        [0, 0, -7],
        scallop.map(([x, y]) => [s * x, y]),
        2
      )
    )
    for (const [x, y] of [
      [39, 39],
      [65, 52],
      [98, 68]
    ])
      f.add(hide, spike([tip, [s * (0.7 * x + 15), 0.45 * y + 55, -3], [s * x, y, -5]], 4))
  })
  return { figure: f, width: 202, height: 130, yaw: -16, pitch: 3 }
}

function mimic(): Scene {
  const f = new Figure()
  const wood = strands(48, 0.095, {}, { along: 'x', long: 13 })
  const gold = goldLeaf()
  const iron = metal()
  f.add(wood, box([0, 20, 0], [47, 18, 29], 3))
  f.add(pit, box([0, 36, 0], [42, 5, 26], 2))
  f.add(gold, box([0, 35, 0], [48, 3, 30]))
  f.add(iron, box([0, 4, 0], [49, 3, 30]))
  // Tilted lid rotates about the back edge of the box.
  const turn = { x: -38 }
  f.add(wood, box([0, 71, -12], [47, 17, 29], 5, turn))
  f.add(gum, box([0, 57, 0], [42, 3, 26], 3, turn))
  f.add(gold, box([0, 59, -2], [49, 2, 31], 1, turn))
  f.both((s) => {
    f.add(iron, box([s * 37, 20, 0], [5, 20, 31]))
    f.add(iron, box([s * 37, 72, -12], [5, 18, 31], 3, turn))
    for (const y of [9, 29]) f.add(gold, ellipsoid([s * 37, y, 31], 2.3))
    f.add(pit, ellipsoid([s * 18, 88, 12], [12, 8, 10], { z: s * 23 }))
    f.add(glow(72, 0.77), ellipsoid([s * 18, 88, 18], [9, 5, 6], { z: s * 25 }))
    f.add(pit, ellipsoid([s * 18, 88, 23], [2, 5, 2]))
  })
  f.add(gold, box([0, 30, 31], [9, 9, 3], 2))
  f.add(pit, ellipsoid([0, 32, 34], 3))
  f.add(pit, box([0, 28, 34], [1, 3, 1]))
  for (let i = -4; i <= 4; i++) {
    f.add(bone, cone([i * 9, 38, 24], [i * 9, 52 + 4 * Math.cos(i), 27], 4, 0.4))
    f.add(bone, cone([i * 9, 73, 17], [i * 9, 58 - 6 * Math.sin(i), 27], 4, 0.4))
  }
  f.add(
    flesh(346, 0.17),
    tube(
      [
        [-5, 44, 1],
        [-12, 50, 24],
        [1, 47, 43],
        [20, 18, 54],
        [32, 12, 65],
        [42, 25, 64]
      ],
      (t) => 11 - 9 * t
    )
  )
  return { figure: f, width: 150, height: 120, yaw: -30, pitch: 5 }
}

function mole(): Scene {
  const f = new Figure()
  const fur = strands(34, 0.068, { high: 0.61 })
  const claws = metal(210, 0.058)
  const brass = goldLeaf(0.45)
  const nose = flesh(6, 0.16)
  f.add(fur, ellipsoid([0, 43, 0], [37, 40, 34]))
  f.add(fur, ellipsoid([0, 71, 13], [31, 27, 26]), 5)
  f.add(fur, cone([0, 66, 24], [0, 63, 50], 15, 7))
  f.add(nose, ellipsoid([0, 63, 51], [10, 7, 6]))
  f.add(brass, ellipsoid([0, 96, 11], [33, 16, 27]))
  f.add(brass, ellipsoid([0, 89, 18], [37, 4, 35]))
  f.add(claws, torus([0, 97, 36], 10, 3))
  f.add(glow(83), ellipsoid([0, 97, 36], [10, 10, 4]))
  f.both((s) => {
    f.add(strands(65, 0.08), ellipsoid([s * 21, 8, 7], [13, 8, 20]))
    f.add(pit, ellipsoid([s * 4, 63, 56], 2))
    f.add(pit, ellipsoid([s * 14, 77, 36], [9, 7, 4]))
    f.add(brass, torus([s * 14, 77, 37], 8, 2))
    f.add(glow(195, 0.65), ellipsoid([s * 14, 77, 40], 4))
    f.add(fur, cone([s * 22, 50, 5], [s * 42, 37, 15], 17, 13))
    f.add(nose, ellipsoid([s * 43, 40, 29], [14, 19, 12]))
    for (let i = -1; i <= 1; i++) {
      const x = s * (43 + i * 9)
      f.add(
        claws,
        spike(
          [
            [x, 48, 32],
            [x, 43, 55],
            [x + s * 5, 19, 63]
          ],
          6
        )
      )
    }
  })
  return { figure: f, width: 157, height: 124, yaw: -23, pitch: 8 }
}

function scorpion(): Scene {
  const f = new Figure()
  const carapace = scales(274, 0.105, 4, { high: 0.75 })
  const violet = metal(307, 0.16, 0.32)
  const shard = { ...metal(204, 0.11, 0.38), thin: 0.42 }
  f.add(carapace, ellipsoid([0, 30, 0], [24, 18, 41]))
  for (let i = 0; i < 5; i++)
    f.add(violet, ellipsoid([0, 37, -27 + i * 11], [18 + (i % 2) * 3, 12, 8]))
  f.both((s) => {
    for (let i = 0; i < 4; i++) {
      const x = s * (39 + (i % 2) * 6)
      const z = -26 + i * 12
      f.add(carapace, cone([s * 15, 30, z], [x, 36, z], 6, 4))
      f.add(violet, cone([x, 36, z], [x * 1.27, 1, z * 1.5], 5, 0.7))
    }
    for (let i = 0; i < 3; i++) f.add(glow(176), ellipsoid([s * (5 + 6 * i), 36, 39 - 4 * i], 3))
    f.add(carapace, cone([s * 13, 26, 21], [s * 38, 26, 44], 8, 6))
    f.add(violet, ellipsoid([s * 40, 33, 53], [15, 15, 21]))
    f.add(shard, prism([s * 40, 40, 58], [s * 36, 48, 92], 8))
    f.add(shard, prism([s * 40, 26, 58], [s * 34, 27, 88], 7))
    for (let i = 0; i < 3; i++)
      f.add(shard, prism([s * 8, 42, i * 14 - 17], [s * 21, 64 - i * 3, i * 14 - 25], 5))
  })
  // Armoured tail curling up and out to the side.
  for (const [i, p] of (
    [
      [0, 32, -29],
      [9, 40, -46],
      [22, 57, -52],
      [30, 78, -50],
      [31, 96, -38],
      [27, 107, -18],
      [20, 108, 4]
    ] as V3[]
  ).entries()) {
    f.add(i % 2 ? carapace : violet, ellipsoid(p, 14 - i * 0.5))
  }
  f.add(shard, prism([20, 108, 4], [11, 76, 29], 9))
  return { figure: f, width: 202, height: 144, yaw: -39, pitch: 12, rim: [95, 199, 255] }
}

export const wilds: Record<string, () => Scene> = {
  hare,
  wasp,
  snail,
  owl,
  bud,
  stag,
  moth,
  bat,
  mimic,
  mole,
  scorpion
}
