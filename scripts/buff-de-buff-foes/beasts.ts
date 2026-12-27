import {
  bone,
  cloth,
  cluster,
  fingers,
  flesh,
  glow,
  goldLeaf,
  gum,
  skin as hideOf,
  limb,
  metal,
  mossy,
  pit,
  ring,
  robe,
  scales,
  skull,
  spike,
  strands
} from './kit.ts'
import {
  box,
  clamp,
  cone,
  ellipsoid,
  Figure,
  lathe,
  lerp,
  type Material,
  noise,
  ramp,
  type Scene,
  smooth,
  torus,
  tube,
  type V3
} from './sculpt.ts'

export function ogre(): Scene {
  const f = new Figure()
  const skin = hideOf(135, 0.095)
  const hide = strands(50, 0.075, {}, { width: 1.1, long: 4.5 })
  const wood = strands(55, 0.07, {}, { width: 1.4, long: 7 })
  const iron = metal()
  const hair = strands(20, 0.1, { low: 0.1, high: 0.7 }, { width: 1, long: 4 })
  // Legs
  f.both((s) => {
    f.add(skin, cone([s * 17, 44, 0], [s * 23, 24, 4], 14, 10), 5)
    f.add(skin, cone([s * 23, 24, 4], [s * 24, 8, 0], 9.5, 7.5), 5)
    f.add(skin, ellipsoid([s * 23, 19, -3], [8, 11, 8]), 5)
    f.add(skin, ellipsoid([s * 25, 4, 7], [9, 5, 13]), 4)
    for (const t of [-6, 0, 6])
      f.add(bone, cone([s * 25 + t, 4, 18], [s * 25 + t, 1.5, 23], 2.4, 1))
  })
  // Belly, chest, back
  f.add(skin, ellipsoid([0, 62, 4], [27, 25, 22]), 10)
  f.add(skin, ellipsoid([0, 66, 14], [18, 18, 14]), 8)
  f.add(skin, ellipsoid([0, 96, -2], [34, 22, 20]), 12)
  f.both((s) => {
    f.add(skin, ellipsoid([s * 14, 97, 13], [16, 11, 9], { z: s * -12 }), 3.5)
    f.add(skin, ellipsoid([s * 26, 112, -4], [15, 11, 14]), 7)
    f.add(skin, ellipsoid([s * 39, 104, 0], [15, 16, 15]), 3)
  })
  f.cut(skin, ellipsoid([0, 60, 28.5], [1.6, 2, 3]), 1.5)
  // Raised arm with the club (viewer's left), resting arm on the other side
  const arm = (a: V3, b: V3, c: V3) => {
    f.add(skin, cone(a, b, 12, 9), 4)
    f.add(
      skin,
      ellipsoid([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 4], [11, 12, 10]),
      4
    )
    f.add(skin, cone(b, c, 10.5, 7), 4)
    f.add(skin, ellipsoid(c, [8.5, 8, 8.5]), 3)
  }
  arm([-41, 100, 2], [-55, 78, 6], [-50, 60, 26])
  arm([41, 100, 2], [56, 76, 0], [54, 50, 14])
  for (const t of [0, 1, 2, 3]) {
    f.add(
      skin,
      tube(
        [
          [-56 + t * 4.4, 62, 31],
          [-55 + t * 4.4, 56, 34],
          [-53 + t * 4, 53, 29]
        ],
        () => 2.7
      ),
      1
    )
    f.add(
      skin,
      tube(
        [
          [47 + t * 4.6, 46, 18],
          [47 + t * 4.6, 38, 21],
          [48 + t * 4.2, 33, 17]
        ],
        (k) => 3 - k
      ),
      1
    )
    f.add(bone, cone([48 + t * 4.2, 33, 17], [48 + t * 4.2, 28, 15], 1.6, 0.5))
  }
  // Club
  f.add(
    wood,
    tube(
      [
        [-38, 40, 40],
        [-50, 58, 28],
        [-66, 92, 16],
        [-74, 122, 8]
      ],
      (t) => 3.4 + smooth(0.25, 1, t) * 10
    )
  )
  for (const [i, t] of [
    [0, 0.62],
    [1, 0.72],
    [2, 0.8],
    [3, 0.88],
    [4, 0.95],
    [5, 0.7],
    [6, 0.86]
  ] as const) {
    const at: V3 = [-54 - t * 20, 58 + t * 62, 24 - t * 14]
    const a = i * 2.4
    f.add(
      iron,
      cone(
        [at[0] + Math.cos(a) * 9, at[1], at[2] + Math.abs(Math.sin(a)) * 10],
        [at[0] + Math.cos(a) * 17, at[1] + 2, at[2] + Math.abs(Math.sin(a)) * 18],
        3,
        0.4
      )
    )
  }
  f.add(iron, torus([-61, 80, 19.5], 8.6, 2, { x: 80, z: 0, y: 25 }))
  // Loincloth and belt
  f.add(
    hide,
    lathe(
      [0, 30, 1],
      [
        [30, -4],
        [29, 6],
        [26, 20]
      ],
      {
        fold: (a, y) => (Math.sin(a * 9) * 1.6 + Math.sin(a * 17 + 1) * 1) * clamp((18 - y) / 20),
        flat: 0.85,
        hollow: 1.5
      }
    )
  )
  f.add(iron, ellipsoid([0, 47, 25], [7, 7, 3.5]))
  f.add(bone, ellipsoid([0, 47.5, 28], [4, 4.6, 2.6]))
  f.add(
    hide,
    lathe(
      [0, 48, 1],
      [
        [27, -3.5],
        [27.6, 0],
        [27, 3.5]
      ],
      { flat: 0.87, hollow: 1 }
    )
  )
  // Strap of skulls
  f.add(
    hide,
    tube(
      [
        [-30, 116, 6],
        [-14, 100, 23],
        [8, 80, 27],
        [25, 58, 17]
      ],
      () => 3.2
    )
  )
  // Head: heavy jaw, brow, tusks, horn
  f.add(skin, ellipsoid([0, 124, 10], [15.5, 15, 16]), 5)
  f.add(skin, ellipsoid([0, 112, 19], [15, 9.5, 13]), 5)
  f.both((s) => {
    f.add(skin, ellipsoid([s * 7, 129, 23], [8, 3.4, 5], { z: s * 16 }), 2.4)
    f.add(skin, ellipsoid([s * 11, 119, 20], [5, 4.5, 5]), 3)
    f.add(
      skin,
      tube(
        [
          [s * 14, 123, 8],
          [s * 22, 127, 4],
          [s * 29, 134, 0]
        ],
        (t) => 4.4 - t * 3.8
      ),
      1.5
    )
  })
  f.add(skin, ellipsoid([0, 121, 27], [4.4, 5, 4]), 2)
  f.cut(gum, ellipsoid([0, 113, 31], [11, 3.4, 7]), 1)
  f.both((s) => {
    f.cut(gum, ellipsoid([s * 6.6, 124.4, 27], [3.6, 2.2, 5]), 1)
    f.add(glow(85), ellipsoid([s * 6.4, 124, 23.5], [2.8, 1.8, 2]))
    f.add(
      bone,
      tube(
        [
          [s * 9, 110, 28],
          [s * 11, 117, 32],
          [s * 9.5, 123, 32]
        ],
        (t) => 2.8 - t * 2.3
      )
    )
  })
  for (const t of [-5, -1.7, 1.7, 5]) f.add(bone, cone([t, 109.5, 31], [t, 113.4, 32], 1.7, 0.6))
  f.add(
    bone,
    tube(
      [
        [0, 134, 16],
        [1, 145, 20],
        [-1, 156, 17]
      ],
      (t) => 5 - t * 4.4
    )
  )
  f.add(
    hair,
    [-1, 0, 1].map((k) =>
      tube(
        [
          [k * 6, 137, 4],
          [k * 8, 136, -10],
          [k * 10, 118, -17]
        ],
        (t) => 6 - t * 3
      )
    ),
    2
  )
  return { width: 170, height: 172, origin: [92, 5], figure: f }
}

export function minotaur(): Scene {
  const f = new Figure()
  const hide = hideOf(250, 0.056, { high: 0.83 })
  const mane = strands(282, 0.05, { high: 0.6 })
  const muzzle = hideOf(235, 0.032, { low: 0.22, high: 0.94 })
  const iron = metal(278, 0.065, 0.65, { high: 0.79 })
  const gold = goldLeaf()
  const red = cloth(17, 0.18)
  const leather = cloth(39, 0.075, { high: 0.64 })

  // Braced hind legs, one hoof ahead, tail flicking out behind.
  f.both((s) => {
    const z = -s * 9
    limb(
      f,
      mane,
      [
        [s * 17, 54, 0],
        [s * 31, 33, z + 8],
        [s * 35, 18, z - 6],
        [s * 36, 9, z]
      ],
      [14, 9, 7, 6]
    )
    for (const t of [-1, 1])
      f.add(iron, box([s * 37 + t * 5, 5, z + 5], [4.8, 6, 10], 2, { y: s * 13 + t * 5, x: -10 }))
    f.add(gold, torus([s * 35, 14, z - 4], 7.6, 2.1, { x: 64 }))
  })
  f.add(
    hide,
    tube(
      [
        [0, 54, -11],
        [36, 38, -40],
        [67, 31, -41],
        [79, 54, -35]
      ],
      (t) => 3.4 - t * 1.9
    )
  )
  f.add(
    mane,
    spike(
      [
        [79, 53, -35],
        [86, 62, -34],
        [83, 75, -30]
      ],
      5
    )
  )

  // Broad chest and the heavy muscles of a bull's neck.
  f.add(hide, cone([0, 64, -2], [0, 98, -2], 18, 24), 6)
  f.add(hide, ellipsoid([0, 103, -1], [40, 24, 21]), 8)
  f.add(mane, ellipsoid([0, 121, -2], [31, 19, 23]), 7)
  f.both((s) => {
    f.add(hide, ellipsoid([s * 17, 101, 17], [19, 12, 13], { z: s * 10 }), 3)
    for (const y of [70, 78, 86]) f.add(hide, ellipsoid([s * 7, y, 19], [8, 5, 7]), 1)
  })
  f.add(
    red,
    robe(
      [0, 0, 0],
      [
        [37, 29],
        [32, 47],
        [24, 62]
      ],
      { flat: 0.82, ragged: 9, folds: 13 }
    )
  )
  f.add(
    leather,
    lathe(
      [0, 59, 0],
      [
        [29, -5],
        [25, 5]
      ],
      { flat: 0.84 }
    )
  )
  f.add(gold, box([0, 59, 23], [10, 7, 3], 2))
  skull(f, [0, 59, 26], 5.6)

  // The far fist guards the face while the other is winding up a hook.
  f.both((s) => {
    const shoulder: V3 = [s * 43, 108, 0]
    const elbow: V3 = [s * 67, 78, 7]
    const fist: V3 = s < 0 ? [-61, 108, 53] : [56, 75, 57]
    const [x, y, z] = fist
    f.add(hide, ellipsoid(shoulder, [19, 19, 17]), 6)
    limb(f, hide, [shoulder, elbow, fist], [14, 13, 9], 0.14)
    const wrist = (t: number) => lerp(elbow, fist, t)
    f.add(iron, cone(wrist(0.33), wrist(0.68), 17, 14))
    for (const [t, r] of [
      [0.26, 18],
      [0.69, 15]
    ])
      f.add(gold, cone(wrist(t), wrist(t + 0.05), r, r))
    f.add(leather, box(fist, [15, 14, 13], 7))
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 7.4
      const dy = -Math.abs(dx) * 0.26
      f.add(leather, box([x + dx, y + dy + 2, z + 10], [4, 8, 7], 3))
      f.add(leather, ellipsoid([x + dx, y + dy - 7, z + 11], [3.8, 5, 4]))
      f.add(gold, ellipsoid([x + dx, y + dy + 5, z + 16], 3.2))
    }
    f.add(leather, cone([x - s * 14, y - 2, z + 6], [x - s * 5, y - 11, z + 13], 5, 4), 1)
  })

  // A single gold-edged, spiked pauldron.
  f.add(
    leather,
    tube(
      [
        [41, 115, 9],
        [23, 101, 28],
        [1, 85, 25],
        [-19, 64, 11]
      ],
      () => 4
    )
  )
  f.add(iron, ellipsoid([47, 113, 0], [24, 18, 23], { z: -18 }))
  f.add(gold, torus([47, 113, 0], 23.5, 2.6, { x: 90, y: 18 }))
  for (const [x, y, dx, dy] of [
    [44, 126, -1, 15],
    [56, 124, 8, 16],
    [66, 118, 15, 10]
  ])
    f.add(bone, cone([x, y, 3], [x + dx, y + dy, 4], 5.5, 0.4))
  f.add(gold, ellipsoid([53, 115, 21], [6, 7, 3]))
  f.add(red, ellipsoid([53, 115, 24], [3.5, 4, 2]))

  // Low head, long ivory horns, flared nostrils and a gold nose ring.
  f.add(mane, ellipsoid([0, 131, 20], [22, 20, 18]), 4)
  f.add(mane, cone([0, 133, 31], [0, 119, 43], 8, 9), 5)
  f.add(muzzle, ellipsoid([0, 118, 44], [14, 9, 10]), 2)
  f.add(pit, ellipsoid([0, 120, 50], [11, 6, 6]))
  f.both((s) => {
    f.add(
      bone,
      spike(
        [
          [s * 14, 139, 21],
          [s * 35, 142, 21],
          [s * 50, 155, 25],
          [s * 53, 172, 34],
          [s * 47, 183, 44]
        ],
        10
      )
    )
    f.add(gold, torus([s * 24, 141, 21], 9, 2.5, { y: 90 }))
    f.add(mane, ellipsoid([s * 24, 130, 19], [11, 4.5, 6], { z: s * 15 }))
    f.add(mane, ellipsoid([s * 10, 137, 34], [12, 4.5, 5], { z: s * 22, y: s * 20 }), 2)
    f.cut(pit, ellipsoid([s * 11, 131, 36], [6, 4, 6]), 1)
    f.add(glow(36, 0.77), ellipsoid([s * 11, 131, 34], [4, 2, 3], { z: s * 20 }))
    f.cut(gum, ellipsoid([s * 5.5, 121, 55], [2.4, 3, 4], { z: s * 27 }))
    for (const y of [118, 124, 130])
      f.add(
        mane,
        spike(
          [
            [s * 15, y, 26],
            [s * 21, y - 6, 24],
            [s * 24, y - 13, 19]
          ],
          6
        ),
        1
      )
  })
  f.add(gold, torus([0, 114, 55], 5.5, 1.8))
  for (const x of [-10, 0, 10])
    f.add(
      mane,
      spike(
        [
          [x, 145, 22],
          [x * 1.2, 155, 15],
          [x * 1.3, 160, 1]
        ],
        7
      ),
      1
    )
  return { width: 200, height: 195, figure: f, yaw: -22, pitch: 8, rim: [130, 175, 255] }
}

export function slime(): Scene {
  const f = new Figure()
  const jelly: Material = {
    ramp: ramp(178, 0.11, { low: 0.2, high: 0.97, dark: 270 }),
    gloss: 1.3,
    thin: 0.42,
    bump: (x, y, z) => noise(x * 0.12, y * 0.12, z * 0.12) * 3,
    paint: (x, y, z) => (noise(x * 0.09 + 4, y * 0.14, z * 0.09) - 0.5) * 0.35
  }
  f.add(jelly, ellipsoid([0, 25, 0], [36, 27, 30]))
  f.add(jelly, ellipsoid([-6, 42, 2], [23, 20, 21]), 14)
  f.add(jelly, ellipsoid([0, 5, 2], [50, 7.5, 40]), 9)
  for (const [x, z, r] of [
    [-44, 16, 9],
    [-26, 32, 10],
    [4, 36, 11],
    [32, 26, 10],
    [48, 6, 8]
  ] as const)
    f.add(jelly, ellipsoid([x, 4, z], [r, 5.5, r]), 6)
  // Long drips down its sides
  for (const [x, y, z] of [
    [-30, 40, 12],
    [-15, 34, 28],
    [16, 38, 25],
    [31, 30, 12]
  ] as const)
    f.add(
      jelly,
      tube(
        [
          [x, y, z],
          [x * 1.12, y - 13, z * 1.12],
          [x * 1.16, y - 24, z * 1.16]
        ],
        (t) => 2.6 + t * 2.4
      ),
      4
    )
  // What it has eaten
  skull(f, [-7, 39, 21], 9.5, glow(60, 0.8))
  const steel = metal()
  const gold = goldLeaf()
  f.add(steel, cone([18, 44, 8], [28, 62, 4], 2.2, 2.2))
  f.add(gold, cone([21, 66, 8], [36, 58, 0], 2, 2))
  f.add(strands(40, 0.08), cone([29, 63, 4], [34, 73, 2], 2, 2))
  f.add(gold, ellipsoid([35, 75, 2], 3.2))
  f.add(bone, cone([-34, 16, 24], [-18, 11, 33], 1.8, 1.8))
  f.add(
    bone,
    cluster(
      [
        [-35, 18, 24],
        [-36, 14.5, 24],
        [-17, 12.5, 33],
        [-17.5, 9.5, 33]
      ],
      2.6
    )
  )
  for (const [x, y, z, r] of [
    [14, 24, 29, 3.4],
    [22, 17, 28, 2.2],
    [9, 15, 33, 1.8],
    [-24, 25, 26, 2.4]
  ] as const)
    f.add({ ...jelly, gloss: 2 }, ellipsoid([x, y, z], r), 1)
  return { width: 124, height: 86, origin: [62, 7], figure: f, yaw: -22, rim: [120, 230, 220] }
}

export function boar(): Scene {
  const f = new Figure()
  const fur = strands(46, 0.1, { high: 0.79 }, { along: 'z', width: 1.5, depth: 1.6 })
  const mane = strands(22, 0.055, { high: 0.55 }, { along: 'z' })
  const muzzle = strands(70, 0.08, { low: 0.23, high: 0.96 })
  const nose = flesh(23, 0.1)
  const hoof = metal(280, 0.025, 0.4, { low: 0.16, high: 0.72 })

  // Short hocks, split hooves and a high shoulder.
  f.add(fur, ellipsoid([0, 43, -8], [23, 24, 46]), 6)
  f.add(fur, ellipsoid([0, 51, 16], [25, 29, 28]), 10)
  f.both((s) => {
    const x = s * 15
    const step = -s * 4
    for (const z of [18, -34]) {
      f.add(fur, ellipsoid([x, 38, z], [11, 20, 15]), 6)
      f.add(fur, cone([x, 29, z + step], [x, 16, z + step - 5], 9, 5), 4)
      f.add(muzzle, cone([x, 16, z + step - 5], [x, 7, z + step], 5, 4), 2)
      for (const t of [-1, 1])
        f.add(hoof, box([x + t * 3, 4, z + step + 2], [2.9, 4, 6], 1.5, { x: -12 }))
    }
  })
  f.add(
    fur,
    tube(
      [
        [0, 50, -50],
        [0, 60, -62],
        [2, 55, -71],
        [6, 48, -68],
        [9, 50, -62]
      ],
      () => 2
    )
  )
  f.add(
    mane,
    spike(
      [
        [9, 50, -62],
        [11, 58, -62],
        [13, 62, -66]
      ],
      3.5
    )
  )

  // The raised bristles sweep from the brow to the rump.
  for (let i = 0; i < 10; i++) {
    const z = 37 - i * 8
    const y = 74 - Math.abs(i - 2) * 3
    const h = 19 - i
    for (const x of [-8, 0, 8]) {
      const base = y - Math.abs(x)
      f.add(
        mane,
        spike(
          [
            [x, base, z],
            [x * 1.3, base + h * 0.65, z - 6],
            [x * 1.8, base + h, z - 17]
          ],
          7,
          3
        ),
        2
      )
    }
  }

  // Wide cheeks taper to a flat, upturned snout.
  f.add(fur, ellipsoid([0, 45, 40], [23, 24, 24]), 6)
  f.add(fur, cone([0, 47, 52], [0, 37, 73], 14, 10), 6)
  f.add(muzzle, ellipsoid([0, 31, 54], [18, 10, 19]), 3)
  f.add(nose, ellipsoid([0, 38, 76], [12, 9, 5], { x: -14 }))
  f.cut(pit, ellipsoid([0, 29, 66], [16, 2, 10], { x: 9 }), 0.8)
  f.both((s) => {
    f.cut(pit, ellipsoid([s * 5, 39, 80], [2.8, 4.5, 4], { z: s * 18 }))
    f.add(
      fur,
      spike(
        [
          [s * 14, 60, 38],
          [s * 22, 71, 38],
          [s * 30, 78, 30]
        ],
        9
      ),
      1
    )
    f.cut(nose, ellipsoid([s * 22, 71, 42], [4, 9, 4], { z: -s * 35 }))
    f.add(mane, ellipsoid([s * 14, 55, 56], [11, 4, 5], { z: s * 27, y: s * 38 }), 2)
    f.cut(pit, ellipsoid([s * 16, 50, 57], [5, 4, 5]), 0.7)
    f.add(glow(66, 0.77), ellipsoid([s * 15, 49.5, 56], [4, 2.5, 3.5], { z: s * 20 }))
    f.add(pit, ellipsoid([s * 16, 49, 59], [1.5, 2, 1.3]))
    for (const y of [35, 42, 49])
      f.add(
        muzzle,
        spike(
          [
            [s * 17, y, 47],
            [s * 25, y - 3, 39],
            [s * 30, y - 5, 28]
          ],
          5
        ),
        1
      )
    f.add(
      bone,
      spike(
        [
          [s * 12, 27, 59],
          [s * 21, 29, 68],
          [s * 28, 40, 76],
          [s * 29, 56, 79],
          [s * 25, 65, 77]
        ],
        7
      )
    )
  })
  return { width: 160, height: 106, figure: f, yaw: -55, pitch: 7 }
}

export function imp(): Scene {
  const f = new Figure()
  const red = hideOf(28, 0.15, { low: 0.24, high: 0.95 })
  const wing: Material = {
    ramp: ramp(15, 0.12, { low: 0.1, high: 0.72 }),
    thin: 0.3,
    bump: (x, y, z) => noise(x * 0.3, y * 0.1, z * 0.3) * 1.6
  }
  const cloth1 = strands(70, 0.05, { high: 0.7 })
  const steel = metal()
  f.both((s) => {
    limb(
      f,
      red,
      [
        [s * 9, 30, 0],
        [s * 17, 19, 8],
        [s * 13, 8, -3],
        [s * 15, 4, 2]
      ],
      [8, 6, 3.6, 3.4]
    )
    fingers(f, red, bone, [s * 15, 3.5, 4], [s * 0.2, -0.1, 1], [1, 0, 0], {
      reach: 7,
      thick: 2,
      curl: 1,
      claw: 3.5,
      count: 3
    })
    // Wings
    const top: V3[] = [
      [s * 8, 54, -10],
      [s * 24, 72, -18],
      [s * 34, 84, -20]
    ]
    f.add(
      red,
      tube(top, (t) => 2.6 - t * 1.4),
      1
    )
    for (const [i, tip] of (
      [
        [s * 46, 66, -20],
        [s * 40, 50, -20],
        [s * 28, 42, -18]
      ] as V3[]
    ).entries()) {
      f.add(
        red,
        tube(
          [top[2], [(top[2][0] + tip[0]) / 2 + s * 4, (top[2][1] + tip[1]) / 2, -21], tip],
          (t) => 1.5 - t * 0.9
        )
      )
      const next = (
        [
          [s * 40, 50, -20],
          [s * 28, 42, -18],
          [s * 8, 48, -12]
        ] as V3[]
      )[i]
      f.add(wing, membrane(top[2], tip, next))
    }
    f.add(wing, membrane(top[1], top[2], [s * 8, 48, -12]))
  })
  f.add(red, ellipsoid([0, 38, 1], [13, 13, 11]), 5)
  f.add(red, ellipsoid([0, 48, 3], [14, 10, 10]), 6)
  f.both((s) => f.add(red, ellipsoid([s * 6, 49, 11], [6.5, 4.6, 4])))
  for (const y of [41, 37, 33])
    f.add(red, ellipsoid([0, y, 11 - (41 - y) * 0.1], [6, 1.8, 2.6]), 1.2)
  f.add(
    cloth1,
    lathe(
      [0, 22, 1],
      [
        [13, -4],
        [12.5, 4],
        [12, 11]
      ],
      { hollow: 1.2, fold: (a, y) => Math.sin(a * 8) * 1.2 * clamp((11 - y) / 12) }
    )
  )
  limb(
    f,
    red,
    [
      [-14, 50, 2],
      [-25, 42, 10],
      [-27, 48, 24]
    ],
    [5.6, 4.2, 3.2]
  )
  limb(
    f,
    red,
    [
      [14, 50, 2],
      [25, 38, 4],
      [24, 28, 16]
    ],
    [5.6, 4.2, 3.2]
  )
  fingers(f, red, bone, [24, 27, 17], [0, -0.6, 0.8], [1, 0, 0.2], {
    reach: 8,
    thick: 1.8,
    curl: 3,
    claw: 4
  })
  fingers(f, red, null, [-28, 49, 27], [1, 0.2, 0.4], [0, 1, 0], {
    reach: 5,
    thick: 1.8,
    curl: 3,
    count: 4
  })
  // Trident
  f.add(strands(45, 0.07), cone([-29, 8, 24], [-27, 76, 28], 1.7, 1.7))
  f.add(
    steel,
    tube(
      [
        [-36, 88, 28],
        [-35, 78, 28],
        [-27, 75, 28],
        [-19, 78, 28],
        [-18, 88, 28]
      ],
      () => 1.6
    )
  )
  for (const x of [-36, -27, -18])
    f.add(steel, cone([x, x === -27 ? 77 : 86, 28], [x, x === -27 ? 98 : 95, 28], 2.4, 0.4))
  // Head
  f.add(red, ellipsoid([0, 64, 8], [12, 11, 12]), 4)
  f.add(red, ellipsoid([0, 57, 13], [9.5, 5.5, 9]), 3)
  f.add(
    red,
    spike(
      [
        [0, 63, 19],
        [0, 61, 25],
        [0, 57, 28]
      ],
      3.4
    ),
    2
  )
  f.cut(gum, ellipsoid([0, 56.8, 21], [8, 2.8, 5]), 0.6)
  f.both((s) => {
    f.add(red, ellipsoid([s * 5.4, 68.6, 15.6], [6, 2, 3], { z: s * 24 }), 1.4)
    f.add(glow(95), ellipsoid([s * 5, 64.6, 18.8], [2.9, 2, 1.8], { z: s * 16 }))
    f.add(
      red,
      spike(
        [
          [s * 11, 64, 5],
          [s * 21, 68, 0],
          [s * 31, 75, -4]
        ],
        4.2
      ),
      1.5
    )
    f.add(
      bone,
      spike(
        [
          [s * 6, 73, 9],
          [s * 11, 82, 6],
          [s * 8, 91, 10]
        ],
        3.2
      )
    )
    for (const [x, d] of [
      [2, 2.4],
      [5, 3.6]
    ] as const)
      f.add(bone, cone([s * x, 59, 21.5 - x * 0.3], [s * x, 59 - d, 22 - x * 0.3], 1.1, 0.3))
  })
  f.add(
    red,
    tube(
      [
        [4, 30, -9],
        [14, 20, -22],
        [30, 22, -24],
        [40, 36, -20]
      ],
      (t) => 3 - t * 1.8
    ),
    2
  )
  f.add(red, cone([40, 35, -20], [44, 45, -19], 4, 0.4))
  return { width: 124, height: 118, origin: [64, 6], figure: f, rim: [250, 150, 90] }
}

/** Thin skin stretched between three points. */
function membrane(a: V3, b: V3, c: V3) {
  const mid: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]
  const e1: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const e2: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const [d11, d12, d22] = [dot(e1, e1), dot(e1, e2), dot(e2, e2)]
  const det = d11 * d22 - d12 * d12 || 1e-6
  const n: V3 = [
    e1[1] * e2[2] - e1[2] * e2[1],
    e1[2] * e2[0] - e1[0] * e2[2],
    e1[0] * e2[1] - e1[1] * e2[0]
  ]
  const nl = Math.hypot(...n) || 1
  const edge = (p: V3, q: V3, x: number, y: number, z: number) => {
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
    const w: V3 = [x - p[0], y - p[1], z - p[2]]
    const t = clamp(dot(w, d) / (dot(d, d) || 1e-6))
    return Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t)
  }
  return {
    field: (x: number, y: number, z: number) => {
      const w: V3 = [x - a[0], y - a[1], z - a[2]]
      const [p1, p2] = [dot(w, e1), dot(w, e2)]
      const u = (p1 * d22 - p2 * d12) / det
      const v = (p2 * d11 - p1 * d12) / det
      const flat = Math.abs(dot(w, n)) / nl
      return (
        (u >= 0 && v >= 0 && u + v <= 1
          ? flat
          : Math.min(edge(a, b, x, y, z), edge(b, c, x, y, z), edge(c, a, x, y, z))) - 0.7
      )
    },
    center: mid,
    reach:
      Math.max(...[a, b, c].map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]))) + 1
  }
}

export function mushroom(): Scene {
  const f = new Figure()
  const spotted: Material = {
    ramp: ramp(12, 0.16, { low: 0.15, high: 0.88 }),
    gloss: 0.6,
    bump: (x, y, z) => noise(x * 0.18, y * 0.18, z * 0.18) * 2.4,
    paint: (x, y, z) => (noise(x * 0.12, y * 0.3, z * 0.12) - 0.5) * 0.3
  }
  const pale = strands(75, 0.05, { low: 0.16, high: 0.94 }, { width: 1.6, long: 8, depth: 2.6 })
  const wart: Material = {
    ramp: ramp(85, 0.05, { low: 0.25, high: 0.98 }),
    bump: (x, y, z) => noise(x * 0.6, y * 0.6, z * 0.6) * 1.6
  }
  const gill: Material = {
    ramp: ramp(50, 0.07, { low: 0.1, high: 0.74 }),
    paint: (x, _y, z) => (Math.sin(Math.atan2(z, x) * 44) > 0 ? 0.12 : -0.14)
  }
  f.add(
    pale,
    lathe(
      [0, 0, 0],
      [
        [23, 4],
        [20, 14],
        [17, 30],
        [15, 48],
        [18, 60]
      ],
      {}
    )
  )
  f.add(pale, ellipsoid([0, 26, 3], [20, 18, 18]), 8)
  for (const [x, z] of [
    [-22, 8],
    [24, 6],
    [18, -14],
    [-14, 20],
    [16, 19]
  ] as const)
    f.add(
      pale,
      tube(
        [
          [x * 0.8, 14, z * 0.8],
          [x * 1.25, 6, z * 1.25],
          [x * 1.7, 2, z * 1.6]
        ],
        (t) => 5.6 - t * 3.6
      ),
      4
    )
  // Cap: a dome over a hollow lined with gills
  f.add(
    gill,
    lathe(
      [0, 52, 0],
      [
        [43, 4],
        [30, 6],
        [15, 2],
        [15, 10],
        [42, 10]
      ]
    )
  )
  f.add(
    spotted,
    lathe(
      [0, 54, 0],
      [
        [47, 0],
        [49, 5],
        [46, 15],
        [37, 28],
        [22, 38],
        [8, 42]
      ],
      { fold: (a) => Math.sin(a * 5 + 1) * 1.6 }
    )
  )
  for (const [a, h, r] of [
    [1.2, 0.35, 8],
    [2.1, 0.62, 7],
    [2.7, 0.25, 7],
    [0.4, 0.5, 6.5],
    [1.6, 0.85, 7.5],
    [-0.3, 0.3, 6],
    [3.4, 0.6, 6],
    [1.75, 0.12, 5],
    [0.75, 0.08, 4.4],
    [2.45, 0.05, 4]
  ] as const) {
    const rr = 47 * Math.cos(h * 1.3)
    f.add(
      wart,
      ellipsoid(
        [Math.cos(a) * rr, 58 + 36 * Math.sin(h * 1.4), Math.sin(a) * rr],
        [r, r * 0.72, r]
      ),
      0.8
    )
  }
  // A sour old face
  f.both((s) => {
    f.add(pale, ellipsoid([s * 8, 37, 17], [7.5, 3.4, 5], { z: s * 20 }), 2)
    f.cut(pit, ellipsoid([s * 7.4, 32.4, 22], [4.6, 3.4, 5]), 1)
    f.add(glow(75), ellipsoid([s * 7, 32, 19], [2.4, 1.9, 1.6]))
    f.add(pale, ellipsoid([s * 13, 24, 15], [6, 6, 6]), 3)
  })
  f.add(pale, ellipsoid([0, 27, 22], [4, 6, 5]), 2)
  f.cut(
    pit,
    tube(
      [
        [-10, 14, 19],
        [-4, 18.6, 21],
        [4, 18.6, 21],
        [10, 14, 19]
      ],
      () => 3
    ),
    0.8
  )
  for (const x of [-6, -1, 5]) f.add(bone, cone([x, 21, 19], [x + 0.5, 16, 20], 1.6, 0.5))
  // Little ones
  for (const [x, z, h, r] of [
    [-36, 24, 17, 9],
    [-45, 12, 10, 6],
    [35, 25, 13, 8]
  ] as const) {
    f.add(pale, cone([x, 0, z], [x + 1, h, z], 3.4, 2.4))
    f.add(
      spotted,
      lathe(
        [x + 1, h - 2, z],
        [
          [r, 0],
          [r * 0.95, r * 0.4],
          [r * 0.5, r * 0.85]
        ]
      )
    )
    f.add(wart, ellipsoid([x - r * 0.35, h + r * 0.4, z + r * 0.55], 1.7))
  }
  return {
    width: 124,
    height: 116,
    origin: [62, 7],
    figure: f,
    yaw: -20,
    pitch: 6,
    rim: [190, 120, 200]
  }
}

export function wolf(): Scene {
  const f = new Figure()
  const fur = strands(
    268,
    0.045,
    { low: 0.1, high: 0.86 },
    { width: 1.3, long: 5, along: 'x', depth: 2.6 }
  )
  const mane = strands(
    275,
    0.05,
    { low: 0.08, high: 0.74 },
    { width: 1.2, long: 6, along: 'x', depth: 3 }
  )
  // It stands side on, its head at the viewer's left.
  const leg = (x: number, z: number, back: boolean, step: number) => {
    if (back) {
      f.add(fur, ellipsoid([x, 46, z], [15, 18, 9], { z: 12 }), 5)
      limb(
        f,
        fur,
        [
          [x + 2, 38, z],
          [x - 6 + step, 26, z],
          [x + 9 + step, 15, z],
          [x + 4 + step, 4, z]
        ],
        [9.5, 6, 3.6, 3.4],
        0.1
      )
    } else {
      f.add(fur, ellipsoid([x, 50, z], [11, 17, 8]), 5)
      limb(
        f,
        fur,
        [
          [x, 42, z],
          [x + 3 + step, 24, z],
          [x - 1 + step, 5, z]
        ],
        [8, 4.8, 3.4],
        0.1
      )
    }
    const foot = x + (back ? 4 : -1) + step
    f.add(fur, ellipsoid([foot - 4, 3.6, z], [7, 3.8, 5]), 2)
    for (const k of [-2.8, 0, 2.8])
      f.add(bone, cone([foot - 9, 3, z + k], [foot - 14, 0.6, z + k], 1.4, 0.4))
  }
  leg(38, -10, true, 4)
  leg(-22, -10, false, 6)
  leg(36, 11, true, -3)
  leg(-24, 11, false, -9)
  f.add(fur, ellipsoid([30, 57, 0], [24, 16, 14]), 8)
  f.add(fur, ellipsoid([6, 58, 0], [28, 15, 14]), 10)
  f.add(fur, ellipsoid([-20, 60, 0], [22, 20, 16]), 8)
  // Ragged mane and back
  for (let i = 0; i < 46; i++) {
    const t = i / 46
    const a = (i * 2.399) % Math.PI
    const x = -36 + t * 74
    const r = 17 - t * 5
    const [cy, cz] = [Math.sin(a), Math.cos(a)]
    const from: V3 = [x, 60 + cy * r * 0.9, cz * r * 0.8]
    const far = 26 - t * 14
    f.add(
      mane,
      spike(
        [
          from,
          [x + far * 0.6, from[1] + cy * far * 0.7, from[2] + cz * far * 0.4],
          [x + far * 1.3, from[1] + cy * far * 1.1, from[2] + cz * far * 0.6]
        ],
        5.4 - t * 2,
        4
      ),
      0.6
    )
  }
  f.add(
    mane,
    tube(
      [
        [50, 62, 0],
        [66, 66, 0],
        [82, 58, 3],
        [94, 62, 4]
      ],
      (t) => 4 + Math.sin(t * 3) * 6 - t * 2.4
    ),
    4
  )
  // Neck and head
  f.add(fur, cone([-28, 66, 0], [-46, 78, 3], 15, 12), 6)
  const h: V3 = [-52, 82, 4]
  f.add(fur, ellipsoid(h, [14, 11.5, 11]), 5)
  f.add(fur, cone([-60, 82, 4], [-80, 76, 5], 7.6, 4.6), 3)
  f.add(fur, cone([-56, 73, 4], [-75, 63, 5], 5.4, 2.8), 3)
  f.cut(gum, cone([-62, 73.5, 5], [-86, 68, 6], 2.2, 4.4), 0.6)
  f.add(
    flesh(5, 0.15),
    tube(
      [
        [-58, 71, 5],
        [-70, 68, 6],
        [-79, 69, 7],
        [-84, 64, 8]
      ],
      (t) => 3 - t
    ),
    0.5
  )
  f.add(
    { ramp: ramp(280, 0.02, { low: 0.08, high: 0.7 }), gloss: 1 },
    ellipsoid([-83, 78.5, 5], [3.4, 2.8, 3.4])
  )
  for (const z of [0.4, 9]) {
    for (const [x, d] of [
      [-80, 7],
      [-75, 3.6],
      [-71, 4],
      [-67, 3.4]
    ] as const)
      f.add(bone, cone([x, 73.6 - (x + 80) * -0.1, z], [x + 0.4, 73.4 - d, z], 1.4, 0.3))
    for (const [x, d] of [
      [-74, 6],
      [-69, 3],
      [-65, 3]
    ] as const)
      f.add(
        bone,
        cone([x, 64.5 + (x + 74) * 0.45, z], [x, 64.5 + d + (x + 74) * 0.45, z], 1.3, 0.3)
      )
  }
  f.add(fur, ellipsoid([-59, 89, 10], [7, 2.6, 4], { z: -22 }), 1.4)
  f.add(glow(25, 0.58), ellipsoid([-61, 85.6, 11.6], [3, 1.9, 2.4], { z: -18 }))
  f.add(
    pit,
    spike(
      [
        [-61, 81, 13.4],
        [-54, 77, 14.4],
        [-46, 78, 13.8]
      ],
      0.8
    )
  )
  for (const [x, z] of [
    [-42, -5],
    [-50, 12]
  ] as const) {
    f.add(
      fur,
      spike(
        [
          [x, 90, z],
          [x + 3, 102, z + 1],
          [x + 10, 112, z + 2]
        ],
        6.4
      ),
      2
    )
  }
  return {
    width: 200,
    height: 126,
    origin: [96, 6],
    figure: f,
    yaw: -14,
    pitch: 8,
    rim: [110, 130, 220]
  }
}

export function toad(): Scene {
  const f = new Figure()
  const base = hideOf(125, 0.105, { low: 0.15, high: 0.9 })
  const hide: Material = {
    ...base,
    gloss: 0.8,
    over: {
      ramp: ramp(80, 0.09, { low: 0.2, high: 0.93 }),
      where: (x, y, z) =>
        z > 6
          ? smooth(44, 20, y + Math.abs(x) * 0.25) -
            0.5 +
            (noise(x * 0.12, y * 0.12, z * 0.12) - 0.5) * 0.5
          : -1
    }
  }
  const boil: Material = { ramp: ramp(330, 0.14, { low: 0.22, high: 0.95 }), gloss: 1.4 }
  f.add(hide, ellipsoid([0, 32, -6], [44, 30, 34]))
  f.add(hide, ellipsoid([0, 44, 10], [36, 20, 26]), 10)
  f.add(hide, ellipsoid([0, 22, 16], [36, 20, 22]), 8)
  f.both((s) => {
    // Hind legs folded at its sides, front legs planted
    f.add(hide, ellipsoid([s * 43, 24, -8], [13, 21, 21], { x: 20 }), 5)
    limb(
      f,
      hide,
      [
        [s * 46, 12, -14],
        [s * 52, 7, 12]
      ],
      [9, 5.5]
    )
    fingers(f, hide, null, [s * 53, 4, 14], [s * 0.35, -0.05, 1], [1, 0, 0], {
      reach: 16,
      thick: 3,
      curl: 0.5,
      count: 4
    })
    limb(
      f,
      hide,
      [
        [s * 28, 30, 18],
        [s * 36, 17, 27],
        [s * 27, 5, 34]
      ],
      [9.5, 7, 4.6]
    )
    fingers(f, hide, null, [s * 27, 4, 36], [s * 0.1, -0.05, 1], [1, 0, 0], {
      reach: 13,
      thick: 2.8,
      curl: 0.5,
      count: 4
    })
    // Eyes on turrets
    f.add(hide, ellipsoid([s * 20, 62, 14], [12, 12, 12]), 4)
    f.add(
      { ramp: ramp(75, 0.17, { low: 0.2, high: 0.97 }), gloss: 1.6 },
      ellipsoid([s * 20.5, 63, 18.5], 9.4)
    )
    f.add({ ...pit, gloss: 1.6 }, ellipsoid([s * 20, 63, 26], [6.2, 2.2, 2.6]))
    f.add(hide, ellipsoid([s * 20.5, 69, 17], [11, 6, 11.4], { x: -14, z: s * -8 }), 0.6)
    f.cut(pit, ellipsoid([s * 5, 52, 36], [1.4, 1, 2]))
  })
  f.cut(
    gum,
    tube(
      [
        [-37, 40, 12],
        [-26, 36, 28],
        [0, 34.5, 37],
        [26, 36, 28],
        [37, 40, 12]
      ],
      (t) => 1.8 + Math.sin(t * Math.PI) * 2.2
    ),
    1
  )
  f.add(
    flesh(5, 0.15),
    tube(
      [
        [-6, 34, 30],
        [-14, 31, 42],
        [-22, 20, 46],
        [-20, 12, 47],
        [-26, 9, 50]
      ],
      (t) => 5 - t * 1.8
    ),
    1
  )
  for (const [x, y, z, r] of [
    [30, 52, 4, 6],
    [40, 40, 4, 5],
    [34, 44, 15, 3.6],
    [22, 58, -8, 5],
    [-34, 50, 0, 5],
    [46, 32, 2, 4.2],
    [-42, 38, 2, 4.4],
    [6, 60, 4, 4],
    [-6, 59, -2, 5],
    [44, 24, 11, 3.4],
    [-46, 24, 12, 3.8],
    [36, 33, 20, 3]
  ] as const) {
    f.add(hide, ellipsoid([x, y + 2, z + 4], r + 2), 2)
    f.add(boil, ellipsoid([x * 1.03, y + 4.4, z + 7], r * 0.95))
  }
  // Swamp weed on its back
  const weed = strands(150, 0.09, { low: 0.12, high: 0.7 })
  for (const [x, z] of [
    [-14, 4],
    [2, 2],
    [12, 6],
    [28, -2]
  ] as const)
    f.add(
      weed,
      tube(
        [
          [x, 63, z - 10],
          [x + 4, 62, z],
          [x + 7, 50 + z * 0.4, z + 26 - Math.abs(x) * 0.4]
        ],
        (t) => 2 - t
      ),
      0.5
    )
  return {
    width: 156,
    height: 104,
    origin: [78, 14],
    figure: f,
    yaw: -24,
    pitch: 13,
    rim: [90, 190, 170]
  }
}

export function lizard(): Scene {
  const f = new Figure()
  const hide = scales(65, 0.07, 6)
  const belly = scales(80, 0.05, 8, { low: 0.2, high: 0.96 })
  const rock = stone0(265, 0.03)
  const crystal: Material = {
    ramp: ramp(215, 0.12, { low: 0.2, high: 0.99 }),
    gloss: 1.6,
    metal: 0.35,
    thin: 0.25
  }
  const spine: V3[] = [
    [-46, 38, 6],
    [-26, 34, 4],
    [0, 35, 0],
    [28, 32, -4],
    [50, 22, -8],
    [72, 11, 0],
    [92, 7, 16],
    [104, 9, 30]
  ]
  f.add(
    hide,
    tube(spine, (t) => (t < 0.45 ? 13 + Math.sin(t * 6) * 8 : 19 * (1 - (t - 0.45) / 0.6) + 1.4)),
    0
  )
  f.add(belly, ellipsoid([0, 25, 4], [32, 13, 15]), 5)
  const leg = (x: number, z: number, out: number, fore: boolean) => {
    limb(
      f,
      hide,
      [
        [x, 32, z],
        [x + (fore ? 6 : 10), 27, z + out * 15],
        [x + (fore ? -5 : -2), 7, z + out * 20]
      ],
      [10, 7, 5]
    )
    fingers(
      f,
      hide,
      bone,
      [x + (fore ? -7 : -4), 5, z + out * 21],
      [-1, -0.1, out * 0.35],
      [0.2, 0, 1],
      { reach: 10, thick: 2.6, curl: -1, claw: 6 }
    )
  }
  leg(-24, -8, -1, true)
  leg(30, -10, -1, false)
  leg(-28, 11, 1, true)
  leg(26, 8, 1, false)
  // Rocky armor and crystals along the back
  for (let i = 0; i < 9; i++) {
    const x = -38 + i * 12
    const y = 52 - Math.max(0, i - 3) ** 1.7 * 1.5 + Math.min(0, i - 1) * 2
    f.add(rock, ellipsoid([x, y - 5, -2 - i], [9.5, 6.5, 13], { z: i * -4 }), 1)
    const tall = [9, 16, 24, 28, 24, 18, 13, 9, 6][i]
    for (const [dx, dz, k] of [
      [0, 0, 1],
      [5, 8, 0.6],
      [-3, -8, 0.7]
    ] as const)
      f.add(
        crystal,
        prism(
          [x + dx, y - 5, dz - i],
          [x + dx + 7, y + tall * k, dz * 1.5 - i],
          4.6 * (0.6 + k * 0.4)
        )
      )
  }
  // Head
  f.add(hide, ellipsoid([-56, 42, 8], [15, 11, 13]), 6)
  f.add(hide, cone([-60, 42, 8], [-80, 37, 11], 9.5, 6.5), 4)
  f.add(belly, cone([-56, 32, 8], [-77, 27, 11], 7, 4.6), 2)
  f.cut(gum, cone([-62, 34, 9], [-90, 30, 12], 1.8, 4), 0.6)
  for (const z of [2, 17])
    for (let i = 0; i < 5; i++) {
      f.add(bone, cone([-83 + i * 4.6, 35, z + 1], [-83 + i * 4.6, 31.4, z + 1], 1.4, 0.3))
      f.add(
        bone,
        cone([-79 + i * 4.4, 28.8 + i * 0.5, z + 1], [-79 + i * 4.4, 32 + i * 0.5, z + 1], 1.2, 0.3)
      )
    }
  for (const s of [-1, 1]) {
    f.add(rock, ellipsoid([-60, 49, 8 + s * 9], [8, 3.4, 4.4], { z: -14 }), 1)
    f.add(
      spikeOf(rock),
      spike(
        [
          [-50, 47, 8 + s * 11],
          [-40, 53, 8 + s * 17],
          [-30, 53, 8 + s * 21]
        ],
        5
      )
    )
  }
  f.add(glow(70), ellipsoid([-64, 45, 18.6], [2.8, 2.2, 2]))
  f.add(crystal, prism([-74, 41, 11], [-82, 52, 12], 3.6))
  return {
    width: 206,
    height: 98,
    origin: [96, 14],
    figure: f,
    yaw: -16,
    pitch: 14,
    rim: [120, 200, 240]
  }
}

const stone0 = (hue: number, chroma: number): Material => ({
  ramp: ramp(hue, chroma, { low: 0.13, high: 0.85 }),
  bump: (x, y, z) => noise(x * 0.35, y * 0.35, z * 0.35) * 3,
  paint: (x, y, z) => (noise(x * 0.5, y * 0.5, z * 0.5) - 0.5) * 0.35
})
const spikeOf = (m: Material) => m

/** A six-sided crystal with a slanted tip. */
export function prism(a: V3, b: V3, r: number) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l = Math.hypot(...d)
  const u: V3 = [d[0] / l, d[1] / l, d[2] / l]
  const side: V3 =
    Math.abs(u[1]) > 0.95
      ? [1, 0, 0]
      : [u[2] / Math.hypot(u[0], u[2]), 0, -u[0] / Math.hypot(u[0], u[2])]
  const other: V3 = [
    u[1] * side[2] - u[2] * side[1],
    u[2] * side[0] - u[0] * side[2],
    u[0] * side[1] - u[1] * side[0]
  ]
  return {
    field: (x: number, y: number, z: number) => {
      const p: V3 = [x - a[0], y - a[1], z - a[2]]
      const h = p[0] * u[0] + p[1] * u[1] + p[2] * u[2]
      const s = Math.abs(p[0] * side[0] + p[1] * side[1] + p[2] * side[2])
      const t = Math.abs(p[0] * other[0] + p[1] * other[1] + p[2] * other[2])
      const wide = r * (h < l * 0.62 ? 1 : 1 - (h - l * 0.62) / (l * 0.4))
      return Math.max(Math.max(s * 0.866 + t * 0.5, t) - wide, -h, h - l) * 0.8
    },
    center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as V3,
    reach: l / 2 + r
  }
}

export function clam(): Scene {
  const f = new Figure()
  const ridged = (): Material => ({
    ramp: ramp(330, 0.09, { low: 0.15, high: 0.94 }),
    gloss: 0.5,
    bump: (x, y, z) => {
      const a = Math.atan2(z + 34, x)
      const r = Math.hypot(x, z + 34)
      return (
        Math.abs(Math.sin(a * 12)) * 3.4 +
        Math.sin(r * 0.55) * 0.8 +
        noise(x * 0.3, y * 0.3, z * 0.3) * 1.2
      )
    },
    paint: (x, _y, z) => Math.sin(Math.hypot(x, z + 34) * 0.2) * 0.1
  })
  const lining: Material = {
    ramp: ramp(20, 0.08, { low: 0.2, high: 0.97, light: 200 }),
    gloss: 1,
    bump: (x, y, z) => noise(x * 0.2, y * 0.2, z * 0.2) * 1.5
  }
  const meat = flesh(355, 0.14)
  // The lower shell
  f.add(ridged(), ellipsoid([0, 25, 0], [56, 25, 46]))
  f.cut(lining, ellipsoid([0, 38, 5], [51, 25, 42]), 1)
  const teeth = (y: number, tip: number, r: number, rz: number, z0: number) => {
    for (let i = 0; i <= 22; i++) {
      const a = Math.PI * (0.02 + (i / 22) * 0.96)
      const p: V3 = [Math.cos(a) * r, y + (i % 2 ? 0 : 1.5), Math.sin(a) * rz + z0]
      f.add(bone, cone(p, [p[0] * 0.97, p[1] + tip * (i % 2 ? 1 : 0.7), p[2] - 1], 2.8, 0.5))
    }
  }
  teeth(34, 9, 51, 41, 1)
  // Flesh and the pearl that watches
  f.add(meat, ellipsoid([0, 30, 4], [46, 11, 36]))
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.05 + (i / 12) * 0.9)
    f.add(meat, ellipsoid([Math.cos(a) * 40, 34, Math.sin(a) * 31 + 4], [7, 5.5, 7]), 4)
  }
  f.add(meat, ellipsoid([0, 40, 14], [17, 9, 15]), 5)
  const pearl: Material = {
    ramp: ramp(250, 0.04, { low: 0.3, high: 0.995, dark: 320 }),
    gloss: 1.8,
    metal: 0.25
  }
  f.add(pearl, ellipsoid([0, 51, 18], 14))
  f.add(glow(20, 0.75), ellipsoid([-3, 51, 30.4], [6.4, 6, 2.6]))
  f.add(pit, ellipsoid([-3.4, 51, 32.6], [1.6, 4.6, 1.4]))
  for (const [x, z, h, b] of [
    [-28, 24, 30, -10],
    [28, 22, 28, 12],
    [-14, 32, 13, -10],
    [18, 33, 15, 8],
    [38, 12, 24, 14],
    [-39, 12, 22, -14]
  ] as const)
    f.add(
      meat,
      tube(
        [
          [x, 34, z],
          [x + b * 0.6, 34 + h * 0.4, z + 12],
          [x + b, 34 + h * 0.3, z + 22],
          [x + b * 2, 34 + h * 0.62, z + 26]
        ],
        (t) => 4 - t * 2.6
      ),
      2
    )
  // The lid
  f.add(ridged(), lidShape())
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * (0.04 + (i / 22) * 0.92)
    const [x, z] = [Math.cos(a) * 50, Math.sin(a) * 40]
    const y = 66 + (z + 4) * 0.42
    f.add(bone, cone([x, y + 2, z - 3], [x * 0.98, y - 8 * (i % 2 ? 1 : 0.65), z - 3], 2.8, 0.5))
  }
  f.add(ridged(), ellipsoid([0, 44, -34], [46, 24, 13]), 6)
  const crust = stone0(150, 0.05)
  for (const [x, y, z, r] of [
    [-34, 88, 10, 6],
    [-28, 94, 2, 5],
    [30, 90, 14, 5],
    [22, 98, 0, 6.4],
    [36, 14, 28, 6],
    [-40, 12, 20, 6]
  ] as const) {
    f.add(crust, ellipsoid([x, y, z], [r, r * 0.8, r]), 1)
    f.cut(pit, ellipsoid([x, y + r * 0.6, z + r * 0.6], r * 0.4))
  }
  return {
    width: 150,
    height: 128,
    origin: [76, 10],
    figure: f,
    yaw: -20,
    pitch: 8,
    rim: [120, 200, 230]
  }

  function lidShape() {
    const outer = ellipsoid([0, 72, -4], [56, 31, 46], { x: -22 })
    const inner = ellipsoid([0, 62, 2], [53, 30, 45], { x: -22 })
    return {
      ...outer,
      field: (x: number, y: number, z: number) =>
        Math.max(outer.field(x, y, z), -inner.field(x, y, z))
    }
  }
}

export function hydra(kind: 'stone' | 'fire' | 'king'): Scene {
  const f = new Figure()
  const hide =
    kind === 'stone'
      ? mossy(scales(270, 0.02, 6.5, { high: 0.88 }), 140, 0.0)
      : kind === 'fire'
        ? scales(33, 0.16, 6)
        : scales(300, 0.12, 6, { low: 0.1 })
  const belly: Material = {
    ramp:
      kind === 'stone'
        ? ramp(90, 0.03, { low: 0.16 })
        : kind === 'fire'
          ? ramp(75, 0.14, { low: 0.2 })
          : ramp(330, 0.08, { low: 0.16 }),
    gloss: 0.5,
    bump: (_x, y, z) => Math.abs(Math.sin((y + z * 0.3) * 0.42)) * 2.6,
    paint: (_x, y, z) => (Math.abs(Math.sin((y + z * 0.3) * 0.42)) < 0.22 ? -0.25 : 0)
  }
  const horn =
    kind === 'stone'
      ? stone0(265, 0.03)
      : kind === 'fire'
        ? strands(60, 0.1, { high: 0.95 })
        : goldLeaf(0.5)
  const path: V3[] = [
    [30, -6, -6],
    [46, 26, -14],
    [40, 62, -18],
    [12, 88, -10],
    [2, 114, 2],
    [-8, 132, 14]
  ]
  f.add(
    hide,
    tube(path, (t) => 23 - t * 9.5, 7)
  )
  f.add(
    belly,
    tube(
      path.map(([x, y, z], i): V3 => [x - 9 + i * 0.6, y, z + 8 - i * 0.7]),
      (t) => 17 - t * 7,
      7
    ),
    2
  )
  // Fins down the spine
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const a = path[Math.min(4, Math.floor(t * 5))]
    const b = path[Math.min(5, Math.floor(t * 5) + 1)]
    const k = (t * 5) % 1
    const p: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
    const r = 23 - t * 9.5
    f.add(
      horn,
      spike(
        [
          [p[0] + r * 0.72, p[1] + 2, p[2] - r * 0.4],
          [p[0] + r * 1.2, p[1] + 9, p[2] - r * 0.7],
          [p[0] + r * 1.55, p[1] + 20, p[2] - r * 0.8]
        ],
        6.5 - t * 1.5,
        4
      ),
      1
    )
  }
  // Head, thrust toward the party
  f.add(hide, ellipsoid([-12, 141, 20], [19, 15, 20]), 7)
  f.add(hide, cone([-17, 142, 32], [-26, 135, 60], 13, 8), 5)
  f.add(hide, ellipsoid([-27, 137, 61], [9.5, 6.5, 6]), 3)
  f.add(belly, cone([-13, 128, 28], [-22, 113, 53], 11, 6), 3)
  f.cut(gum, cone([-17, 130, 37], [-28, 121, 70], 3.6, 9), 1)
  f.add(
    flesh(5, 0.16),
    tube(
      [
        [-16, 125, 38],
        [-22, 121, 52],
        [-26, 124, 66],
        [-31, 119, 76]
      ],
      (t) => 4 - t * 2.6
    )
  )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5
      f.add(
        bone,
        cone(
          [-26 + s * (8 - t * -2.4) + t * 7, 133 + t * 2, 62 - t * 22],
          [-26.6 + s * (8 + t * 2.4) + t * 7, 133 - (i === 0 ? 11 : 5.5) + t * 2, 62 - t * 22],
          2.1,
          0.35
        )
      )
      f.add(
        bone,
        cone(
          [-22 + s * (5.4 + t * 3.4) + t * 7, 115 + t * 9, 54 - t * 17],
          [-22.4 + s * (5.4 + t * 3.4) + t * 7, 121 + t * 8 + (i === 0 ? 4 : 0), 55 - t * 17],
          1.8,
          0.35
        )
      )
    }
    f.add(horn, ellipsoid([-14 + s * 12, 151, 34], [5.4, 4, 11], { x: 18, y: s * -10 }), 1.5)
    f.cut(pit, ellipsoid([-16 + s * 13.4, 146, 39], [4, 3.2, 6]), 0.8)
    f.add(
      glow(kind === 'king' ? 25 : 92, kind === 'king' ? 0.55 : 0.85),
      ellipsoid([-15.4 + s * 11.6, 146, 38.6], [2.8, 2.6, 4])
    )
    f.cut(pit, ellipsoid([-27.6 + s * 4.6, 141, 66.6], [1.6, 1.4, 2]))
    f.add(
      horn,
      spike(
        [
          [-10 + s * 14, 150, 12],
          [-4 + s * 24, 162, -6],
          [s * 26, 178, -12]
        ],
        6.4
      ),
      1.5
    )
    f.add(
      horn,
      spike(
        [
          [-10 + s * 17, 138, 12],
          [-2 + s * 28, 142, 0],
          [2 + s * 36, 150, -8]
        ],
        4.6
      ),
      1
    )
    f.add(
      horn,
      spike(
        [
          [-13 + s * 15, 130, 24],
          [-6 + s * 24, 126, 14],
          [s * 30, 128, 4]
        ],
        3.8
      ),
      1
    )
  }
  const rubble = stone0(kind === 'fire' ? 30 : 280, 0.03)
  for (const [x, z, r] of [
    [2, 14, 11],
    [16, 26, 9],
    [34, 24, 12],
    [54, 12, 11],
    [-4, -4, 9],
    [64, -8, 12],
    [26, 34, 6],
    [48, 28, 6],
    [-12, 16, 6]
  ] as const)
    f.add(rubble, prism([x, -4, z], [x * 1.3 - 8, r * 1.3, z * 1.25], r))
  f.cut(rubble, box([0, -44, 0], [120, 41, 120]))
  if (kind === 'fire') {
    const flame: Material = glow(55, 0.72)
    for (let i = 0; i < 12; i++) {
      const t = i / 11
      const x = -10 + Math.sin(i * 2.1) * 10 + t * 24
      f.add(
        i % 2 ? flame : glow(35, 0.6),
        spike(
          [
            [x, 150 - t * 26, 6 - t * 14],
            [x + 9, 163 - t * 22, -6 - t * 10],
            [x + 8 + (i % 3) * 5, 182 - t * 34, -8 - t * 12]
          ],
          6 - t * 1.6,
          4
        ),
        1
      )
    }
  }
  if (kind === 'king') {
    const gold = goldLeaf()
    f.add(
      gold,
      lathe(
        [-10, 153, 16],
        [
          [14, 0],
          [15, 6]
        ],
        { hollow: 1.4 }
      )
    )
    for (const [i, p] of ring([-10, 157, 16], 14.4, 10, 1, 0.2).entries()) {
      f.add(gold, cone(p, [p[0] * 1.1 + 1, 172 + (i % 2) * 6, (p[2] - 16) * 1.16 + 16], 3.4, 0.5))
      f.add(
        glow(i % 2 ? 20 : 200, 0.6),
        ellipsoid([p[0] * 1.03, 156, (p[2] - 16) * 1.08 + 16], 1.7)
      )
    }
    f.add(gold, torus([8, 100, -4], 22, 3.2, { x: 62, z: 18 }))
  }
  return {
    width: 156,
    height: 196,
    origin: [70, 4],
    figure: f,
    yaw: -34,
    pitch: 8,
    rim: kind === 'fire' ? [255, 170, 70] : kind === 'king' ? [190, 120, 240] : [120, 150, 210]
  }
}

export function dragon(awake: boolean): Scene {
  const f = new Figure()
  const hide = awake ? scales(28, 0.165, 6) : scales(265, 0.022, 6, { high: 0.86 })
  const belly: Material = {
    ramp: awake ? ramp(72, 0.13, { low: 0.2 }) : ramp(80, 0.025, { low: 0.17 }),
    gloss: 0.5,
    bump: (_x, y, z) => Math.abs(Math.sin((y - z * 0.35) * 0.36)) * 3,
    paint: (_x, y, z) => (Math.abs(Math.sin((y - z * 0.35) * 0.36)) < 0.2 ? -0.25 : 0)
  }
  const wing: Material = {
    ramp: awake
      ? ramp(12, 0.14, { low: 0.12, high: 0.78 })
      : ramp(275, 0.03, { low: 0.1, high: 0.68 }),
    thin: awake ? 0.32 : 0.15,
    bump: (x, y, z) => noise(x * 0.14, y * 0.07, z * 0.14) * 3.4,
    paint: (x, y, z) => (noise(x * 0.1, y * 0.05, z * 0.1) - 0.5) * 0.3
  }
  const horn = awake ? bone : stone0(265, 0.02)
  // Haunches, body, chest
  f.add(hide, ellipsoid([18, 50, -10], [32, 32, 34]))
  f.add(hide, ellipsoid([2, 66, 8], [27, 32, 27]), 12)
  f.add(belly, ellipsoid([-6, 58, 21], [18, 34, 19]), 4)
  for (const s of [-1, 1]) {
    const x = s < 0 ? -18 : 40
    f.add(hide, ellipsoid([x, 34, 4], [15, 25, 24], { x: -20 }), 6)
    limb(
      f,
      hide,
      [
        [x, 20, 16],
        [x + s * 3, 8, 6],
        [x + s * 3, 5, 22]
      ],
      [11, 8, 7]
    )
    fingers(f, hide, bone, [x + s * 3, 5, 26], [s * 0.15, -0.05, 1], [1, 0, 0], {
      reach: 13,
      thick: 4,
      curl: 1,
      claw: 9,
      count: 3
    })
    // Arms
    const ax = s < 0 ? -24 : 30
    limb(
      f,
      hide,
      [
        [ax, 78, 14],
        [ax + s * 14, 62, 26],
        [ax + s * 6, 56, 46]
      ],
      [11, 8, 5.6]
    )
    fingers(f, hide, bone, [ax + s * 5, 55, 48], [0, -0.35, 1], [1, 0.1, 0], {
      reach: 12,
      thick: 3,
      curl: 5,
      claw: 7
    })
  }
  f.add(
    hide,
    tube(
      [
        [30, 34, -30],
        [58, 18, -40],
        [92, 12, -22],
        [108, 16, 10],
        [98, 22, 34],
        [84, 30, 40]
      ],
      (t) => 20 * (1 - t) ** 0.9 + 1.4
    ),
    8
  )
  f.add(
    horn,
    spike(
      [
        [86, 29, 40],
        [78, 38, 42],
        [70, 50, 40]
      ],
      6
    )
  )
  // Neck in an S, then the head low and forward
  const neck: V3[] = [
    [2, 88, 6],
    [16, 112, -4],
    [10, 138, 4],
    [-14, 150, 22],
    [-30, 146, 38]
  ]
  f.add(
    hide,
    tube(neck, (t) => 19 - t * 7.5, 7),
    9
  )
  f.add(
    belly,
    tube(
      neck.map(([x, y, z], i): V3 => [x - 7 + i, y - i * 1.2, z + 7 - i]),
      (t) => 14 - t * 6,
      7
    ),
    2
  )
  for (let i = 0; i < 13; i++) {
    const t = i / 12
    const p: V3 =
      t < 0.6
        ? pointOn(neck, 1 - t / 0.6)
        : [10 + (t - 0.6) * 80, 88 - (t - 0.6) * 140, -18 - (t - 0.6) * 60]
    f.add(
      horn,
      spike(
        [
          [p[0] + 8, p[1] + 9, p[2] - 5],
          [p[0] + 15, p[1] + 17, p[2] - 10],
          [p[0] + 23, p[1] + 22, p[2] - 13]
        ],
        6,
        4
      ),
      1
    )
  }
  const [hx, hy, hz] = [-36, 146, 46]
  f.add(hide, ellipsoid([hx, hy, hz], [16, 13, 17]), 6)
  f.add(hide, cone([hx - 5, hy, hz + 9], [hx - 15, hy - 7, hz + 37], 11, 7), 4)
  f.add(hide, ellipsoid([hx - 16, hy - 5, hz + 38], [8.4, 5.6, 5.6]), 3)
  const drop = awake ? 0 : 5
  f.add(belly, cone([hx - 1, hy - 11, hz + 5], [hx - 11, hy - 25 + drop, hz + 29], 9, 5), 3)
  f.cut(
    gum,
    cone([hx - 5, hy - 10, hz + 14], [hx - 18, hy - 19 + drop, hz + 48], 2.6, 7.4 - drop * 0.7),
    1
  )
  if (awake)
    f.add(
      glow(60, 0.8),
      tube(
        [
          [hx - 5, hy - 13, hz + 14],
          [hx - 12, hy - 18, hz + 32]
        ],
        (t) => 3 + t * 2
      )
    )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5
      f.add(
        bone,
        cone(
          [hx - 16 + s * (7 + t * 3) + t * 8, hy - 9 + t * 3, hz + 39 - t * 23],
          [
            hx - 16.6 + s * (7 + t * 3) + t * 8,
            hy - 9 - (i === 0 ? 9 : 5) + t * 3,
            hz + 39 - t * 23
          ],
          1.9,
          0.3
        )
      )
      if (awake)
        f.add(
          bone,
          cone(
            [hx - 11 + s * (4.6 + t * 3.6) + t * 8, hy - 23 + t * 9, hz + 29 - t * 18],
            [hx - 11.4 + s * (4.6 + t * 3.6) + t * 8, hy - 17 + t * 8, hz + 30 - t * 18],
            1.6,
            0.3
          )
        )
    }
    f.add(
      hide,
      ellipsoid([hx - 2 + s * 10, hy + 8.6, hz + 13], [4.6, 3.4, 9], { x: 16, y: s * -10 }),
      1.4
    )
    f.cut(pit, ellipsoid([hx - 4 + s * 11, hy + 4, hz + 17], [3.4, 2.8, 5]), 0.8)
    f.add(
      awake ? glow(90) : glow(85, 0.55),
      ellipsoid([hx - 3.4 + s * 9.4, hy + 4, hz + 17], [2.4, awake ? 2.4 : 1.4, 3.6])
    )
    f.cut(pit, ellipsoid([hx - 17 + s * 4, hy - 1, hz + 43], [1.4, 1.2, 2]))
    f.add(
      horn,
      spike(
        [
          [hx + 2 + s * 11, hy + 8, hz - 6],
          [hx + 14 + s * 18, hy + 22, hz - 24],
          [hx + 22 + s * 16, hy + 40, hz - 30]
        ],
        6
      ),
      1.4
    )
    f.add(
      horn,
      spike(
        [
          [hx + s * 14, hy - 2, hz - 4],
          [hx + 8 + s * 22, hy + 1, hz - 17],
          [hx + 14 + s * 28, hy + 9, hz - 24]
        ],
        4.4
      ),
      1
    )
    f.add(
      horn,
      spike(
        [
          [hx - 3 + s * 11, hy - 12, hz + 8],
          [hx + 2 + s * 17, hy - 17, hz - 2],
          [hx + 6 + s * 20, hy - 15, hz - 10]
        ],
        3
      ),
      1
    )
  }
  // Wings
  for (const s of [-1, 1]) {
    const root: V3 = [6 + s * 20, 92, -14]
    const elbow: V3 = awake ? [6 + s * 52, 124, -34] : [18 + s * 38, 118, -30]
    const wrist: V3 = awake ? [6 + s * 78, 172, -40] : [30 + s * 42, 142, -40]
    f.add(hide, cone(root, elbow, 8, 5.4), 5)
    f.add(hide, cone(elbow, wrist, 5.6, 4), 2)
    f.add(
      horn,
      spike(
        [
          wrist,
          [wrist[0] - s * 2, wrist[1] + 10, wrist[2] + 8],
          [wrist[0] - s * 10, wrist[1] + 16, wrist[2] + 10]
        ],
        4
      )
    )
    const tips: V3[] = awake
      ? [
          [6 + s * 118, 150, -46],
          [6 + s * 112, 108, -44],
          [6 + s * 86, 74, -40],
          [6 + s * 52, 60, -34]
        ]
      : [
          [46 + s * 52, 84, -44],
          [40 + s * 46, 50, -40],
          [30 + s * 38, 30, -36],
          [22 + s * 28, 34, -30]
        ]
    let last: V3 = wrist
    for (const [i, tip] of tips.entries()) {
      const mid: V3 = [
        (wrist[0] + tip[0]) / 2 + s * 6,
        (wrist[1] + tip[1]) / 2 + 8,
        (wrist[2] + tip[2]) / 2 - 4
      ]
      f.add(
        hide,
        tube([wrist, mid, tip], (t) => 3 - t * 2, 5)
      )
      if (i) f.add(wing, web(wrist, last, tip))
      last = tip
    }
    f.add(wing, web(wrist, last, root))
    f.add(wing, web(elbow, wrist, root))
  }
  return awake
    ? {
        width: 264,
        height: 214,
        origin: [118, 10],
        figure: f,
        yaw: -26,
        pitch: 8,
        rim: [255, 150, 90]
      }
    : {
        width: 210,
        height: 198,
        origin: [92, 10],
        figure: f,
        yaw: -26,
        pitch: 8,
        rim: [130, 150, 210]
      }
}

/** A wing panel whose free edge is scalloped. */
function web(joint: V3, a: V3, b: V3) {
  const flat = membrane(joint, a, b)
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const wide = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const out: V3 = [mid[0] - joint[0], mid[1] - joint[1], mid[2] - joint[2]]
  const l = Math.hypot(...out) || 1
  const c: V3 = [
    mid[0] + (out[0] / l) * wide * 0.34,
    mid[1] + (out[1] / l) * wide * 0.34,
    mid[2] + (out[2] / l) * wide * 0.34
  ]
  return {
    ...flat,
    field: (x: number, y: number, z: number) =>
      Math.max(flat.field(x, y, z), wide * 0.55 - Math.hypot(x - c[0], y - c[1], z - c[2]))
  }
}

function pointOn(points: readonly V3[], t: number): V3 {
  const k = Math.min(points.length - 1.0001, t * (points.length - 1))
  const i = Math.floor(k)
  const [a, b] = [points[i], points[i + 1]]
  return [
    a[0] + (b[0] - a[0]) * (k - i),
    a[1] + (b[1] - a[1]) * (k - i),
    a[2] + (b[2] - a[2]) * (k - i)
  ]
}

export const beasts: Record<string, () => Scene> = {
  slime,
  boar,
  imp,
  mushroom,
  ogre,
  minotaur,
  wolf,
  toad,
  lizard,
  clam,
  'hydra-stone': () => hydra('stone'),
  'hydra-fire': () => hydra('fire'),
  'hydra-king': () => hydra('king'),
  dragon: () => dragon(false),
  'dragon-awake': () => dragon(true)
}
