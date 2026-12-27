import { prism } from './beasts.ts'
import {
  bone,
  cloth,
  crown,
  fingers,
  flesh,
  glow,
  goldLeaf,
  gum,
  limb,
  metal,
  mossy,
  pit,
  ring,
  robe,
  skin,
  skull,
  spike,
  stone,
  strands
} from './kit.ts'
import {
  add,
  box,
  clamp,
  cone,
  ellipsoid,
  Figure,
  lathe,
  type Material,
  mul,
  noise,
  plate,
  ramp,
  type Scene,
  torus,
  tube,
  unit,
  type V3
} from './sculpt.ts'

const steel = metal()
const gold = goldLeaf()
const dim = metal(270, 0.035, 0.55, { low: 0.08, high: 0.8 })
const mirrorGlass: Material = {
  ramp: ramp(225, 0.08, { low: 0.16, high: 0.99 }),
  gloss: 1.6,
  paint: (x, y) => {
    const s = (x * 0.8 + y) * 0.14
    return (s - Math.floor(s) < 0.28 ? 0.3 : 0) + 0.18
  }
}

/** A blade with a ridge, from the guard to the point. */
function sword(
  f: Figure,
  from: V3,
  to: V3,
  wide: number,
  hilt: Material = gold,
  blade: Material = steel,
  turn = 0
) {
  const d = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]])
  const l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  const a = (turn * Math.PI) / 180
  const flat: V3 = unit([d[1] * Math.cos(a), -d[0] * Math.cos(a), Math.sin(a)])
  const thin: V3 = [
    d[1] * flat[2] - d[2] * flat[1],
    d[2] * flat[0] - d[0] * flat[2],
    d[0] * flat[1] - d[1] * flat[0]
  ]
  f.add(blade, {
    field: (x, y, z) => {
      const p: V3 = [x - from[0], y - from[1], z - from[2]]
      const h = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]
      const u = Math.abs(p[0] * flat[0] + p[1] * flat[1] + p[2] * flat[2])
      const v = Math.abs(p[0] * thin[0] + p[1] * thin[1] + p[2] * thin[2])
      const w = wide * (h > l * 0.82 ? Math.max(0, (l - h) / (l * 0.18)) : 1)
      return Math.max((u + v * 2.4 - w) * 0.38, -h, h - l)
    },
    center: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
    reach: l / 2 + wide
  })
  const g = wide * 2.6
  f.add(
    hilt,
    tube(
      [add(from, mul(flat, -g)), add(from, mul(d, -1)), add(from, mul(flat, g))],
      (t) => wide * 0.42 + Math.abs(t - 0.5) * wide * 0.5
    )
  )
  f.add(strands(30, 0.07), cone(from, add(from, mul(d, -wide * 4)), wide * 0.42, wide * 0.42))
  f.add(hilt, ellipsoid(add(from, mul(d, -wide * 4.4)), wide * 0.72))
}

export function armor(): Scene {
  const f = new Figure()
  const plateMail = metal(262, 0.045, 0.6)
  const dark = metal(280, 0.03, 0.4, { low: 0.08, high: 0.62 })
  const cape = cloth(20, 0.15, { low: 0.1, high: 0.72 })
  // A torn cape with nobody in front of it
  f.add(
    cape,
    robe(
      [0, 0, -12],
      [
        [34, 12],
        [28, 44],
        [24, 84],
        [16, 104]
      ],
      { folds: 9, deep: 3.4, flat: 0.42, hollow: 1.2, ragged: 26 }
    )
  )
  f.both((s) => {
    f.add(dark, cone([s * 10, 52, 0], [s * 13, 30, 3], 8, 7))
    f.add(
      plateMail,
      lathe(
        [s * 11, 40, 2],
        [
          [9.5, -9],
          [10.4, -2],
          [9.4, 12]
        ],
        {}
      )
    )
    f.add(plateMail, ellipsoid([s * 13, 30, 7], [7.4, 6.4, 6.4]))
    f.add(gold, ellipsoid([s * 13, 30, 13], [3, 3, 2]))
    f.add(
      plateMail,
      lathe(
        [s * 14, 14, 2],
        [
          [7, -8],
          [6.6, 0],
          [8.8, 12]
        ],
        {}
      )
    )
    f.add(plateMail, ellipsoid([s * 15, 4.6, 8], [7.6, 5.2, 12]))
    f.add(
      plateMail,
      spike(
        [
          [s * 15, 5, 16],
          [s * 15.4, 4, 24]
        ],
        4.4
      )
    )
    // Tassets
    for (const [i, a] of [0.2, 0.85].entries())
      f.add(
        plateMail,
        plate(
          [s * (6 + i * 9), 50, 10 - i * 6],
          [
            [-6, 6],
            [6, 6],
            [5, -9],
            [0, -13],
            [-5, -9]
          ],
          1.4,
          { turn: { y: s * a * 50, x: -14 } }
        )
      )
  })
  f.add(dark, ellipsoid([0, 62, 0], [15, 15, 11]))
  f.add(plateMail, ellipsoid([0, 80, 1], [22, 17, 16]))
  f.add(plateMail, ellipsoid([0, 78, 9], [16, 15, 11]), 4)
  f.add(
    gold,
    tube(
      [
        [-15, 90, 12],
        [0, 72, 21],
        [15, 90, 12]
      ],
      () => 1.4
    )
  )
  f.add(glow(200, 0.7), ellipsoid([0, 80, 19.6], [3.4, 4.4, 2.4]))
  f.add(gold, torus([0, 80, 18.6], 5.4, 1.4, { x: -6 }))
  f.add(
    gold,
    lathe(
      [0, 56, 0],
      [
        [15.4, -2.6],
        [16, 2.6]
      ],
      { flat: 0.78 }
    )
  )
  for (const y of [61, 66])
    f.add(
      plateMail,
      lathe(
        [0, y, 0],
        [
          [15 + (y - 61) * 0.5, -2.4],
          [14.4 + (y - 61) * 0.5, 2.8]
        ],
        { flat: 0.78 }
      )
    )
  f.both((s) => {
    for (const [i, r] of [15, 13, 11].entries())
      f.add(
        plateMail,
        ellipsoid([s * (26 + i * 3), 92 - i * 7, 0], [r, r * 0.62, r * 0.95], { z: s * -24 })
      )
    f.add(
      gold,
      tube(
        [
          [s * 14, 96, 9],
          [s * 26, 100, 13],
          [s * 38, 88, 9]
        ],
        () => 1.2
      )
    )
    f.add(
      plateMail,
      spike(
        [
          [s * 26, 98, 0],
          [s * 33, 109, -2],
          [s * 36, 120, -4]
        ],
        4.6
      )
    )
  })
  const arm = (a: V3, b: V3, c: V3) => {
    f.add(dark, cone(a, b, 6.4, 5.6))
    f.add(plateMail, ellipsoid(b, [7.2, 7.2, 7.2]))
    f.add(
      plateMail,
      spike([b, add(b, [b[0] > 0 ? 7 : -7, 1, -5]), add(b, [b[0] > 0 ? 13 : -13, 4, -8])], 4)
    )
    f.add(plateMail, cone(b, c, 7, 5))
    f.add(
      gold,
      cone(
        add(c, mul([b[0] - c[0], b[1] - c[1], b[2] - c[2]], 0.2)),
        add(c, mul([b[0] - c[0], b[1] - c[1], b[2] - c[2]], 0.32)),
        6.8,
        7
      )
    )
    f.add(dark, ellipsoid(c, [5.6, 5.6, 5.6]))
  }
  arm([-31, 86, 2], [-41, 66, 8], [-34, 56, 28])
  arm([31, 86, 2], [41, 66, 2], [34, 50, 16])
  fingers(f, plateMail, null, [35, 48, 17], [0, -0.7, 0.6], [1, 0, 0.2], {
    reach: 10,
    thick: 2.3,
    curl: 4
  })
  fingers(f, plateMail, null, [-36, 56, 32], [1, 0, 0.3], [0, 1, 0], {
    reach: 7,
    thick: 2.3,
    curl: 4
  })
  sword(f, [-35, 66, 33], [-46, 146, 22], 6.4, gold, steel)
  // Helmet with an empty dark inside
  f.add(plateMail, ellipsoid([0, 112, 2], [12.4, 14, 14]))
  f.add(
    plateMail,
    lathe(
      [0, 101, 3],
      [
        [11, -5],
        [12.6, 6]
      ],
      {}
    )
  )
  f.cut(pit, box([0, 111, 16], [11, 2.6, 9], 1), 0.4)
  f.cut(pit, box([0, 103, 16], [1.4, 7, 7], 0.6), 0.3)
  f.add(plateMail, box([0, 113, 15.6], [1.3, 9, 1.8], 0.6))
  f.both((s) => {
    f.add(glow(25, 0.62), ellipsoid([s * 5, 111, 10.6], [2.6, 1.6, 1.6]))
    f.add(
      gold,
      tube(
        [
          [s * 12, 114, 6],
          [s * 21, 122, 0],
          [s * 24, 135, -4]
        ],
        (t) => 3.4 - t * 2.8
      )
    )
    for (const y of [104, 100]) f.cut(pit, ellipsoid([s * 6, y, 14], [2.4, 0.8, 4]))
  })
  const plume = strands(18, 0.17, { low: 0.12, high: 0.8 }, { width: 1, long: 4 })
  for (let i = 0; i < 7; i++)
    f.add(
      plume,
      tube(
        [
          [0, 124 - i * 0.6, 4 - i * 3],
          [(i % 3) - 1, 139 - i * 1.6, -5 - i * 4],
          [3 + i, 137 - i * 4, -20 - i * 3.4],
          [7 + i * 1.4, 119 - i * 5, -28 - i * 2]
        ],
        (t) => 3 + Math.sin(t * 3) * 1.8 - t * 2.2
      ),
      1
    )
  return { width: 138, height: 158, origin: [74, 6], figure: f, yaw: -28, pitch: 8 }
}

export function scarecrow(): Scene {
  const f = new Figure()
  const straw = strands(80, 0.1, { low: 0.18, high: 0.95 }, { width: 0.9, long: 7, depth: 2.6 })
  const sack = strands(75, 0.055, { low: 0.3, high: 0.99 }, { width: 1.1, long: 1.1, depth: 1.2 })
  const coat = cloth(255, 0.06, { low: 0.1, high: 0.68 })
  const wood = strands(50, 0.06, {}, { width: 1.2, long: 7 })
  const rust: Material = {
    ...metal(50, 0.07, 0.4),
    over: {
      ramp: ramp(40, 0.11, { low: 0.14, high: 0.72 }),
      where: (x, y, z) => noise(x * 0.18, y * 0.18, z * 0.18) - 0.55
    }
  }
  // The post, the crossbar and an iron foot
  f.add(wood, cone([0, 4, 0], [0, 104, 0], 4.4, 4))
  f.add(
    rust,
    lathe(
      [0, 0, 0],
      [
        [17, 1],
        [16, 5],
        [7, 9],
        [6, 14]
      ],
      {}
    )
  )
  for (const a of [0.4, 1.4, 2.5, 3.8, 5.2])
    f.add(
      rust,
      spike(
        [
          [Math.cos(a) * 13, 4, Math.sin(a) * 13],
          [Math.cos(a) * 23, 3, Math.sin(a) * 23],
          [Math.cos(a) * 29, 0, Math.sin(a) * 29]
        ],
        4
      )
    )
  f.add(
    wood,
    tube(
      [
        [-52, 91, 6],
        [-20, 87, 2],
        [20, 87, 2],
        [52, 93, 2]
      ],
      () => 3.4
    )
  )
  // Coat over a clockwork chest
  f.add(
    coat,
    robe(
      [0, 0, 0],
      [
        [27, 24],
        [22, 44],
        [18, 66],
        [21, 84],
        [12, 95]
      ],
      { folds: 7, deep: 3, flat: 0.72, ragged: 22 }
    )
  )
  f.cut(pit, ellipsoid([-1, 70, 17], [10.5, 15, 11]), 1)
  const cog = (at: V3, r: number, m: Material) => {
    f.add(m, torus(at, r, 1.8, { y: 0 }))
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + r
      f.add(
        m,
        cone(
          add(at, [Math.cos(a) * r, Math.sin(a) * r, 0]),
          add(at, [Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), 0]),
          1.3,
          1.1
        )
      )
      if (i % 2) f.add(m, cone(at, add(at, [Math.cos(a) * r, Math.sin(a) * r, 0]), 0.9, 0.9))
    }
  }
  cog([-4, 75, 12.4], 5.6, gold)
  cog([4, 65, 12], 4.6, rust)
  cog([-5, 61, 13.4], 3, gold)
  f.add(glow(40, 0.7), ellipsoid([-4, 75, 13.6], 2.4))
  for (const y of [90, 52])
    f.add(
      straw,
      lathe(
        [0, y, 0],
        [
          [y > 60 ? 13 : 20, -2],
          [y > 60 ? 15 : 21, 1.6]
        ],
        { flat: 0.74 }
      )
    )
  f.both((s) => {
    const y = s < 0 ? 91 : 92
    f.add(
      coat,
      tube(
        [
          [s * 14, 88, 2],
          [s * 30, 88, 3],
          [s * 45, y - 1, 4]
        ],
        (t) => 7.4 + t * 1.6
      ),
      3
    )
    f.add(
      coat,
      tube(
        [
          [s * 30, 85, 3],
          [s * 34, 74, 4],
          [s * 33, 65, 5]
        ],
        (t) => 6 - t * 5
      ),
      3
    )
    f.add(
      coat,
      tube(
        [
          [s * 42, 86, 4],
          [s * 45, 76, 5],
          [s * 43, 70, 5]
        ],
        (t) => 5.4 - t * 4.6
      ),
      3
    )
    for (let i = 0; i < 9; i++)
      f.add(
        straw,
        spike(
          [
            [s * 46, y, 4],
            [s * 54, y + (i - 4) * 1.4, 5 + Math.sin(i * 2) * 3],
            [s * 61, y + (i - 4) * 2.7, 6 + Math.sin(i * 2) * 5]
          ],
          1.9,
          3
        )
      )
  })
  // Sickle on one hand, hook lamp on the other
  f.add(
    rust,
    tube(
      [
        [-54, 92, 8],
        [-57, 108, 12],
        [-68, 121, 14],
        [-86, 118, 14],
        [-94, 104, 14]
      ],
      (t) => 3 * (1 - t) ** 0.6 + 0.4,
      8
    )
  )
  f.add(
    steel,
    tube(
      [
        [-60, 111, 13],
        [-70, 118, 14.4],
        [-84, 115, 14.4],
        [-92, 104, 14]
      ],
      (t) => 2.2 * (1 - t) ** 0.5 + 0.3,
      8
    )
  )
  f.add(
    rust,
    tube(
      [
        [54, 93, 4],
        [64, 95, 6],
        [66, 86, 7]
      ],
      () => 1.4
    )
  )
  f.add(
    rust,
    lathe(
      [66, 70, 7],
      [
        [7, 12],
        [8, 10],
        [2, 17]
      ]
    )
  )
  f.add(glow(62, 0.8), ellipsoid([66, 73, 7], [5.6, 7, 5.6]))
  f.add(
    rust,
    lathe(
      [66, 63, 7],
      [
        [7, 0],
        [7.6, 3]
      ]
    )
  )
  for (const a of [0.5, 1.6, 2.7])
    f.add(
      rust,
      cone(
        [66 + Math.cos(a) * 6.6, 65, 7 + Math.sin(a) * 6.6],
        [66 + Math.cos(a) * 6.6, 81, 7 + Math.sin(a) * 6.6],
        0.9,
        0.9
      )
    )
  // Sack head, stitched grin, hat
  f.add(sack, ellipsoid([0, 107, 4], [15, 15, 14]))
  f.add(sack, ellipsoid([0, 99, 6], [12, 9, 11]), 4)
  f.add(
    straw,
    lathe(
      [0, 93, 2],
      [
        [10, -3],
        [15, 0],
        [9, 3]
      ],
      { fold: (a) => Math.sin(a * 16) * 1.6 }
    )
  )
  f.both((s) => {
    f.cut(pit, ellipsoid([s * 6, 108, 17], [4, 4.6, 5]), 0.6)
    f.add(glow(55, 0.8), ellipsoid([s * 6, 107.6, 14.4], 2.3))
  })
  f.cut(
    pit,
    tube(
      [
        [-10, 101, 14],
        [-4, 97, 17],
        [4, 97, 17],
        [10, 101, 14]
      ],
      () => 1.5
    )
  )
  for (let i = -3; i <= 3; i++)
    f.add(
      pit,
      cone(
        [i * 2.9, 101 - 0.0 * i, 17.4 - Math.abs(i) * 0.7],
        [i * 2.9 + 0.5, 94.6 + Math.abs(i) * 0.8, 17.6 - Math.abs(i) * 0.7],
        0.8,
        0.8
      )
    )
  const hat = strands(45, 0.05, { low: 0.1, high: 0.7 }, { width: 1.1, long: 6 })
  f.add(
    hat,
    lathe(
      [0, 117, 2],
      [
        [25, -2],
        [24, 1],
        [15, 3],
        [13, 10],
        [8, 20],
        [2, 27]
      ],
      { turn: { z: 6, x: -12 }, fold: (a, y) => (y < 3 ? Math.sin(a * 3 + 1) * 2.4 : 0) }
    )
  )
  f.add(
    cloth(20, 0.14, { high: 0.7 }),
    lathe(
      [0, 120, 1.4],
      [
        [15.4, 0],
        [14.4, 4.6]
      ],
      { turn: { z: 6, x: -12 } }
    )
  )
  return {
    width: 186,
    height: 166,
    origin: [102, 14],
    figure: f,
    yaw: -20,
    pitch: 10,
    rim: [240, 150, 90]
  }
}

/** A wind-up soldier with a brass boiler, one glass eye and a mill saw. */
export function automaton(): Scene {
  const f = new Figure()
  const brass = metal(67, 0.13, 0.58, { dark: 18 })
  const enamel = metal(215, 0.1, 0.46, { high: 0.81 })
  const spark = glow(187, 0.83)
  f.both((s) => {
    // The two pistons are out of step.
    const x = 18 * s
    const z = -s * 8
    f.add(dim, cone([s * 11, 47, 0], [x, 12, z], 8, 7))
    f.add(brass, box([x, 8, z + 4], [13, 7, 17], 4))
    f.add(dim, box([x, 3, z + 4], [13.2, 3, 17.2], 2))
    f.add(
      enamel,
      lathe(
        [x, 22, z],
        [
          [11, -8],
          [10, 3],
          [12, 10]
        ],
        {}
      )
    )
    f.add(gold, torus([x, 30, z], 11, 2, { x: 90 }))
    f.add(brass, ellipsoid([x, 30, z + 8], [7, 7, 4]))
    f.add(dim, box([x, 30, z + 12], [4, 1, 1], 0.6, { z: 30 * s }))
    // Exhaust pipes
    f.add(
      dim,
      lathe(
        [s * 20, 104, -16],
        [
          [6, -30],
          [6, 9],
          [9, 15]
        ],
        { turn: { z: -s * 12 } }
      )
    )
    f.add(brass, torus([s * 23, 118, -16], 8, 2, { x: 90 }))
    f.cut(pit, ellipsoid([s * 23, 120, -16], 6.8))
    // Armature and articulated shoulder
    f.add(dim, cone([s * 23, 79, 0], [s * 41, 58, 6], 11, 9))
    f.add(brass, ellipsoid([s * 35, 78, 1], [15, 16, 15]))
    f.add(enamel, ellipsoid([s * 35, 78, 9], [12, 12, 10]))
    f.add(gold, torus([s * 35, 78, 16], 8, 1.7))
    f.add(steel, ellipsoid([s * 35, 78, 18], 4))
  })
  // Riveted boiler with a furnace grate
  f.add(dim, ellipsoid([0, 48, 0], [24, 14, 19]))
  f.add(
    brass,
    lathe(
      [0, 74, 0],
      [
        [19, -30],
        [26, -22],
        [28, 10],
        [25, 21],
        [18, 28],
        [8, 32]
      ],
      {}
    )
  )
  for (const y of [51, 69, 95]) f.add(gold, torus([0, y, 0], y === 69 ? 27.5 : 25, 2, { x: 90 }))
  for (const [x, y, z] of ring([0, 73, 0], 27, 16)) f.add(steel, ellipsoid([x, y, z], 1.8))
  for (let i = -2; i <= 2; i++) {
    const z = 26 - i * i * 0.65
    f.cut(pit, box([i * 5, 60, z], [1.8, 6, 4], 1))
    f.add(glow(50, 0.72), box([i * 5, 60, z - 3], [1.2, 5, 1], 0.6))
  }
  f.add(enamel, ellipsoid([0, 86, 23], [19, 18, 9]))
  f.add(gold, torus([0, 86, 31], 13, 2.5))
  f.add(pit, ellipsoid([0, 86, 31], [11, 11, 5]))
  f.add(spark, ellipsoid([-1, 86, 35], [7, 7, 3]))
  f.add(pit, ellipsoid([-2, 86, 37], [3, 4, 1.5]))
  f.add(glow(175, 1, 0.04), ellipsoid([-4, 89, 38], 1.8))
  // The bow of the winding key
  f.add(
    enamel,
    lathe(
      [0, 105, 0],
      [
        [10, -2],
        [8, 5]
      ],
      {}
    )
  )
  f.add(brass, cone([0, 108, 0], [0, 127, 0], 3.5, 3.5))
  f.both((s) => f.add(gold, torus([s * 10, 129, 0], 9, 3)))
  // Pincer on the near arm
  f.add(steel, cone([41, 58, 6], [46, 50, 21], 8, 8))
  f.add(enamel, box([46, 48, 25], [13, 12, 11], 4))
  f.both((s) =>
    f.add(
      brass,
      spike(
        [
          [46 + s * 8, 48, 30],
          [46 + s * 14, 44, 39],
          [46 + s * 13, 33, 43],
          [46 + s * 5, 27, 44]
        ],
        6
      )
    )
  )
  // Cut every sawtooth from one disc, keeping the tips sharp.
  f.add(steel, cone([-41, 58, 6], [-48, 66, 36], 8, 6))
  const hub: V3 = [-48, 66, 37]
  const teeth: [number, number][] = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    teeth.push(
      [26 * Math.cos(a), 26 * Math.sin(a)],
      [33 * Math.cos(a - 0.08), 33 * Math.sin(a - 0.08)]
    )
  }
  f.add(steel, plate(hub, teeth, 1.8, { round: 0.3 }))
  f.add(dim, torus(add(hub, [0, 0, 2]), 19, 1.4))
  f.add(brass, ellipsoid(add(hub, [0, 0, 2]), [12, 12, 4]))
  f.add(enamel, torus(add(hub, [0, 0, 6]), 6, 2))
  f.add(spark, ellipsoid(add(hub, [0, 0, 6]), 4))
  return { width: 166, height: 148, origin: [99, 6], figure: f, yaw: -25, pitch: 8 }
}

export function ghost(): Scene {
  const f = new Figure()
  const shroud: Material = {
    ...cloth(262, 0.055, { low: 0.16, high: 0.97, light: 200 }),
    thin: 0.24
  }
  const inner: Material = { ramp: ramp(280, 0.06, { low: 0.06, high: 0.4 }) }
  // A shroud that thins into rags and mist
  f.add(
    shroud,
    tube(
      [
        [6, 92, 0],
        [6, 66, 0],
        [12, 40, -4],
        [26, 20, -10],
        [48, 12, -8],
        [66, 20, 2]
      ],
      (t) => 21 - t * 19 + Math.sin(t * 9) * 2,
      9
    )
  )
  for (const [x, z, bx, by] of [
    [-10, 12, -24, 14],
    [2, 16, -4, 8],
    [14, 12, 14, 4],
    [22, 4, 40, 2],
    [-14, 2, -34, 26],
    [24, -8, 60, 6]
  ] as const)
    f.add(
      shroud,
      tube(
        [
          [x, 62, z],
          [(x + bx) / 2 - 4, 38, z + 6],
          [bx, by + 8, z + 2],
          [bx + 9, by, z - 4]
        ],
        (t) => 9.5 - t * 9,
        7
      ),
      5
    )
  f.add(shroud, ellipsoid([4, 84, 2], [25, 20, 17]), 8)
  // Hood
  f.add(shroud, ellipsoid([-1, 112, 5], [18, 20, 19]), 7)
  f.add(
    shroud,
    tube(
      [
        [2, 128, 0],
        [10, 137, -10],
        [22, 138, -18]
      ],
      (t) => 9 - t * 8
    ),
    6
  )
  f.cut(inner, ellipsoid([-1, 109, 19], [12.4, 15, 15]), 1.4)
  skull(f, [-1, 109, 11], 11, glow(185, 0.82))
  // Bone hands reaching out
  const reach = (a: V3, b: V3, c: V3, aim: V3, side: V3, drape: number) => {
    f.add(
      shroud,
      tube([a, b, c], (t) => 10 - t * 2.6),
      6
    )
    f.add(
      shroud,
      tube([c, add(c, [4, -drape * 0.6, -3]), add(c, [9, -drape, -7])], (t) => 7.4 - t * 6.8),
      5
    )
    f.cut(inner, ellipsoid(add(c, mul(unit(aim), 7)), 5.6), 1)
    f.add(bone, cone(c, add(c, mul(unit(aim), 10)), 2, 2.6))
    fingers(f, bone, bone, add(c, mul(unit(aim), 11)), aim, side, {
      reach: 13,
      thick: 1.5,
      curl: 4,
      claw: 5
    })
  }
  reach([-18, 88, 8], [-32, 82, 20], [-44, 90, 34], [-0.7, 0.35, 0.8], [0.4, 0.8, 0.1], 34)
  reach([24, 88, 6], [40, 84, 14], [46, 76, 30], [0.3, -0.1, 1], [0.9, 0.2, -0.2], 30)
  // The lantern it guides with
  const brass = goldLeaf(0.5)
  f.add(
    brass,
    tube(
      [
        [-56, 97, 50],
        [-58, 90, 52],
        [-58, 84, 52]
      ],
      () => 1.1
    )
  )
  f.add(
    brass,
    lathe(
      [-58, 78, 52],
      [
        [7.5, 0],
        [6, 3],
        [1.4, 7]
      ]
    )
  )
  f.add(glow(175, 0.85), ellipsoid([-58, 70, 52], [5.4, 7.6, 5.4]))
  for (const a of [0, 1.05, 2.1, 3.14, 4.2, 5.2])
    f.add(
      brass,
      cone(
        [-58 + Math.cos(a) * 6.6, 62, 52 + Math.sin(a) * 6.6],
        [-58 + Math.cos(a) * 6.6, 78, 52 + Math.sin(a) * 6.6],
        0.9,
        0.9
      )
    )
  f.add(
    brass,
    lathe(
      [-58, 60, 52],
      [
        [7.6, 0],
        [7, 3]
      ]
    )
  )
  for (const [x, y, z, r] of [
    [-30, 124, 20, 3.4],
    [40, 116, 0, 3],
    [58, 50, 4, 3.8],
    [-44, 40, 20, 3]
  ] as const) {
    f.add(glow(185, 0.8), ellipsoid([x, y, z], r))
    f.add(
      glow(200, 0.6),
      spike(
        [
          [x, y, z],
          [x + 3, y + 6, z],
          [x + 1, y + 12, z]
        ],
        r * 0.8
      ),
      1.5
    )
  }
  return {
    width: 172,
    height: 152,
    origin: [92, 5],
    figure: f,
    yaw: -24,
    pitch: 6,
    rim: [130, 240, 230]
  }
}

export function golem(): Scene {
  const f = new Figure()
  const leaf = goldLeaf(0.42)
  const worn: Material = {
    ...leaf,
    bump: (x, y, z) => noise(x * 0.25, y * 0.25, z * 0.25) * 1.2,
    over: {
      ramp: ramp(175, 0.07, { low: 0.12, high: 0.8 }),
      where: (x, y, z) => noise(x * 0.12 + 3, y * 0.09, z * 0.12) - 0.68
    }
  }
  const jade: Material = { ramp: ramp(20, 0.17, { low: 0.2, high: 0.97 }), gloss: 1.8 }
  const sash = cloth(15, 0.13, { low: 0.12, high: 0.7 })
  // A temple guardian: square stance, one palm raised, one fist down
  f.both((s) => {
    f.add(worn, box([s * 22, 7, 6], [13, 7, 17], 3))
    for (const x of [-8, 0, 8]) f.add(worn, ellipsoid([s * 22 + x, 5, 23], [4.4, 4, 4]))
    f.add(
      worn,
      lathe(
        [s * 21, 24, 0],
        [
          [12, -12],
          [14, 0],
          [12, 12]
        ]
      )
    )
    f.add(gold, torus([s * 21, 17, 0], 13.4, 2.2, { x: 90 }))
    f.add(worn, ellipsoid([s * 19, 45, 2], [16, 18, 16]), 3)
  })
  f.add(
    sash,
    robe(
      [0, 0, 0],
      [
        [36, 28],
        [32, 44],
        [27, 62]
      ],
      { folds: 8, deep: 3.4, flat: 0.74, ragged: 14 }
    )
  )
  f.add(
    sash,
    tube(
      [
        [0, 62, 20],
        [-3, 44, 28],
        [2, 26, 29],
        [-2, 12, 27]
      ],
      (t) => 6 + t * 1.5
    ),
    2
  )
  f.add(worn, ellipsoid([0, 72, 2], [27, 18, 20]), 5)
  f.add(worn, box([0, 98, 0], [36, 20, 20], 12), 6)
  f.both((s) => {
    f.add(worn, ellipsoid([s * 15, 101, 15], [16, 11, 8], { z: s * -8 }), 2)
    for (const y of [82, 73]) f.add(worn, ellipsoid([s * 7, y, 19], [7.4, 4.6, 5]), 1.5)
  })
  f.add(
    gold,
    lathe(
      [0, 60, 0],
      [
        [29, -4],
        [30, 3]
      ],
      { flat: 0.76 }
    )
  )
  f.add(jade, prism([0, 54, 24], [0, 70, 25], 7))
  // Necklace and chest gem
  f.add(
    gold,
    tube(
      [
        [-26, 116, 6],
        [-14, 101, 24],
        [0, 94, 28],
        [14, 101, 24],
        [26, 116, 6]
      ],
      () => 2.4
    )
  )
  for (const [x, y, z] of [
    [-18, 105, 21],
    [-9, 97, 27],
    [9, 97, 27],
    [18, 105, 21]
  ] as const)
    f.add(jade, ellipsoid([x, y, z], 3.4))
  f.add(gold, ellipsoid([0, 90, 26], [9, 10, 4]))
  f.add(jade, prism([0, 80, 28.6], [0, 101, 28.6], 6.4))
  const arm = (a: V3, b: V3, c: V3) => {
    f.add(worn, ellipsoid(a, [17, 15, 16]), 3)
    f.add(worn, cone(a, b, 12, 10), 3)
    f.add(worn, cone(b, c, 12, 9), 3)
    for (const [p, q, r] of [
      [a, b, 14],
      [b, c, 12]
    ] as const)
      f.add(
        gold,
        cone(
          add(p, mul([q[0] - p[0], q[1] - p[1], q[2] - p[2]], 0.62)),
          add(p, mul([q[0] - p[0], q[1] - p[1], q[2] - p[2]], 0.76)),
          r,
          r - 0.6
        )
      )
  }
  arm([-43, 107, 2], [-62, 88, 10], [-60, 116, 28])
  arm([43, 107, 2], [60, 82, 2], [52, 56, 18])
  f.add(worn, box([-59, 128, 31], [12, 12, 5], 4, { y: 10, x: -8 }))
  for (let i = 0; i < 4; i++)
    f.add(
      worn,
      cone([-68 + i * 6, 138, 33], [-70 + i * 6.8, 154 - Math.abs(i - 1.4) * 2.6, 36], 3.2, 2.6),
      1
    )
  f.add(worn, cone([-48, 126, 35], [-41, 135, 39], 3.6, 2.8), 1)
  f.add(jade, ellipsoid([-59, 129, 37], [4.4, 4.4, 2.6]))
  f.add(worn, box([51, 47, 21], [12, 12, 12], 5))
  for (let i = 0; i < 4; i++) f.add(worn, box([42.6 + i * 5.6, 44, 32], [2.9, 6, 4], 2))
  // Fierce face, tall knot of hair, halo of flames
  f.add(worn, ellipsoid([0, 129, 6], [18, 18, 17]), 3)
  f.add(worn, ellipsoid([0, 119, 12], [14, 9, 12]), 3)
  f.both((s) => {
    f.add(worn, ellipsoid([s * 7.6, 136, 20], [9, 3.4, 4.6], { z: s * 24 }), 1.4)
    f.cut(pit, ellipsoid([s * 7, 130.6, 24], [5, 3, 4]), 0.8)
    f.add(glow(200, 0.88), ellipsoid([s * 7, 130.4, 20.6], [3.8, 2, 2]))
    f.add(worn, ellipsoid([s * 11, 121, 18], [5, 4.6, 4.4]), 2)
    f.add(gold, ellipsoid([s * 19, 125, 2], [3.4, 9, 5]))
    f.add(jade, ellipsoid([s * 20, 114, 3], 3))
  })
  f.add(worn, ellipsoid([0, 126, 23], [4.6, 5, 4]), 2)
  f.cut(pit, ellipsoid([0, 116.6, 23], [8.6, 3.4, 5]), 0.8)
  for (const x of [-5, -1.7, 1.7, 5]) f.add(bone, cone([x, 119.4, 23], [x, 116, 23.4], 1.6, 0.9))
  crown(f, gold, jade, [0, 139, 5], 17, 15, 9)
  f.add(worn, ellipsoid([0, 152, 2], [9, 9, 9]))
  f.add(gold, torus([0, 147, 2], 7, 2, { x: 90 }))
  f.add(gold, torus([0, 128, -16], 36, 2.6))
  for (let i = 0; i < 15; i++) {
    const a = -0.5 + (i / 14) * (Math.PI + 1)
    const c: V3 = [Math.cos(a) * 37, 128 + Math.sin(a) * 37, -16]
    f.add(
      gold,
      spike(
        [
          c,
          [Math.cos(a - 0.05) * 44, 128 + Math.sin(a - 0.05) * 44, -16],
          [Math.cos(a + 0.1) * 52, 128 + Math.sin(a + 0.1) * 52, -16]
        ],
        4.6,
        4
      )
    )
  }
  return {
    width: 176,
    height: 188,
    origin: [92, 10],
    figure: f,
    yaw: -24,
    pitch: 8,
    rim: [255, 190, 110]
  }
}

export function king(): Scene {
  const f = new Figure()
  const velvet = cloth(5, 0.13, { low: 0.09, high: 0.7 })
  const lining = strands(80, 0.025, { low: 0.24, high: 0.98 }, { width: 1.6, long: 3 })
  const gown = cloth(285, 0.08, { low: 0.09, high: 0.66 })
  const beard = strands(250, 0.02, { low: 0.2, high: 0.98 }, { width: 1, long: 7, depth: 2.8 })
  const pallor = skin(75, 0.035, { low: 0.16, high: 0.9, dark: 290 })
  // Trailing cape, ermine edge, gown
  f.add(
    velvet,
    robe(
      [4, 0, -8],
      [
        [48, 1],
        [42, 16],
        [33, 50],
        [27, 86],
        [20, 106]
      ],
      { folds: 9, deep: 4, flat: 0.72 }
    )
  )
  f.cut(gown, ellipsoid([-3, 44, 32], [22, 62, 24]), 2)
  f.add(
    gown,
    robe(
      [-1, 0, 4],
      [
        [27, 2],
        [22, 30],
        [16, 62],
        [20, 92]
      ],
      { folds: 8, deep: 2.6, flat: 0.74 }
    )
  )
  f.both((s) =>
    f.add(
      lining,
      tube(
        [
          [s * 11, 101, 17],
          [s * 17, 72, 21],
          [s * 22, 40, 26],
          [s * 30, 8, 30]
        ],
        (t) => 5.4 + t * 1.6,
        7
      )
    )
  )
  for (const [s, ys] of [
    [-1, [90, 74, 56, 38, 22]],
    [1, [84, 66, 48, 30, 14]]
  ] as const)
    for (const y of ys)
      f.add(
        pit,
        ellipsoid([s * (13 + (100 - y) * 0.16), y, 25 + (100 - y) * 0.09], [1.4, 2.8, 1.6])
      )
  f.add(
    gold,
    tube(
      [
        [-13, 66, 16],
        [0, 61, 21],
        [13, 66, 16]
      ],
      () => 2.2
    )
  )
  f.add(gold, ellipsoid([0, 61, 22], [5, 5, 2.6]))
  f.add(
    { ramp: ramp(150, 0.15, { low: 0.2, high: 0.97 }), gloss: 1.6 },
    ellipsoid([0, 61, 24.4], 2.8)
  )
  for (const [i, y] of [48, 36, 24, 12].entries())
    f.add(gold, ellipsoid([-1 + (i % 2) * 0.6, y, 24.5 + i * 1.1], 2))
  // Shoulders in ermine
  f.add(
    lining,
    lathe(
      [0, 98, 0],
      [
        [29, -8],
        [27, 0],
        [18, 8],
        [10, 11]
      ],
      { flat: 0.78, fold: (a) => Math.sin(a * 9) * 1.4 }
    )
  )
  for (const a of [0.3, 0.75, 1.2, 1.7, 2.2, 2.7])
    f.add(pit, ellipsoid([Math.cos(a) * 25, 95, Math.sin(a) * 20.4], [1.5, 3, 1.5]))
  // Arms: a sword held upright, a hand that takes
  const sleeve = (a: V3, b: V3, c: V3) => {
    f.add(
      velvet,
      tube([a, b, c], (t) => 9 + t * 1.8),
      3
    )
    f.add(lining, cone(c, add(c, mul(unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]), 3)), 9.4, 9.4))
  }
  sleeve([-23, 91, 6], [-38, 74, 14], [-34, 64, 32])
  sleeve([23, 91, 4], [40, 78, 16], [42, 80, 36])
  f.add(pallor, cone([-34, 64, 34], [-35, 64, 43], 4, 4))
  fingers(f, pallor, null, [-38, 65, 44], [1, 0, 0.2], [0, 1, 0], { reach: 7, thick: 1.8, curl: 4 })
  sword(f, [-36, 73, 45], [-43, 152, 40], 5.4)
  f.add(pallor, cone([42, 80, 38], [42, 82, 47], 3.6, 4))
  fingers(f, pallor, bone, [42, 83, 49], [-0.15, 0.35, 1], [1, 0, 0.1], {
    reach: 13,
    thick: 1.7,
    curl: -3,
    claw: 4
  })
  f.add(glow(80, 0.8), ellipsoid([41, 97, 58], 4.6))
  f.add(gold, torus([41, 97, 58], 7, 1, { x: 65 }))
  // A gaunt face behind a long beard
  f.add(pallor, ellipsoid([0, 119, 7], [11.6, 14, 12.4]), 2)
  f.both((s) => {
    f.add(pallor, ellipsoid([s * 5.4, 123.4, 17], [5.6, 2.2, 3.4], { z: s * 14 }), 1.2)
    f.cut(pit, ellipsoid([s * 5, 119, 20], [3.9, 3.2, 5]), 0.8)
    f.add(glow(75, 0.85), ellipsoid([s * 5, 119, 16.4], [1.9, 1.5, 1.4]))
    f.cut(pallor, ellipsoid([s * 10, 112, 16], [4, 5, 5]), 2)
  })
  f.add(pallor, cone([0, 121, 18], [0, 114.6, 21.6], 1.8, 2.8), 1.2)
  for (let i = 0; i < 9; i++) {
    const k = (i - 4) / 4
    f.add(
      beard,
      tube(
        [
          [k * 9, 110 + Math.abs(k) * 5, 16 - Math.abs(k) * 6],
          [k * 9.4, 95, 23 - Math.abs(k) * 5],
          [k * 6 + Math.sin(i) * 2, 78 + Math.abs(k) * 9, 25],
          [k * 3 - 2, 64 + Math.abs(k) * 17, 26]
        ],
        (t) => 4.4 - t * 3.6
      ),
      1.6
    )
  }
  f.both((s) => {
    f.add(
      beard,
      tube(
        [
          [s * 1.4, 112, 20.6],
          [s * 7, 110, 20],
          [s * 11, 103, 18]
        ],
        (t) => 2.8 - t * 1.6
      ),
      1
    )
    f.add(
      beard,
      tube(
        [
          [s * 10, 125, 2],
          [s * 15, 110, 0],
          [s * 17, 94, 4]
        ],
        (t) => 5.4 - t * 2.4
      ),
      2
    )
  })
  crown(
    f,
    gold,
    { ramp: ramp(20, 0.18, { low: 0.2, high: 0.96 }), gloss: 1.6 },
    [0, 128, 5],
    13.6,
    17,
    9
  )
  f.add(velvet, ellipsoid([0, 136, 5], [11, 8, 11]))
  return {
    width: 134,
    height: 164,
    origin: [68, 7],
    figure: f,
    yaw: -26,
    pitch: 8,
    rim: [150, 110, 210]
  }
}

export function mask(): Scene {
  const f = new Figure()
  const lacquer: Material = {
    ramp: ramp(80, 0.04, { low: 0.17, high: 0.99, dark: 340 }),
    gloss: 0.9,
    bump: (x, y, z) => noise(x * 0.12, y * 0.12, z * 0.12) * 2,
    paint: (x, y, z) => (Math.abs(noise(x * 0.07, y * 0.07, z * 0.07) - 0.5) < 0.014 ? -0.42 : 0)
  }
  const paintRed: Material = { ramp: ramp(25, 0.19, { low: 0.16, high: 0.86 }), gloss: 0.8 }
  const hair = strands(290, 0.035, { low: 0.07, high: 0.62 }, { width: 1, long: 9, depth: 3 })
  // Hair streaming behind
  for (let i = 0; i < 26; i++) {
    const a = -0.5 + (i / 25) * (Math.PI + 1)
    const [c, s] = [Math.cos(a), Math.sin(a)]
    f.add(
      hair,
      tube(
        [
          [c * 24, 84 + s * 28, -4],
          [c * 40, 84 + s * 38, -20],
          [c * 50 + 8, 60 + s * 34, -30],
          [c * 44 + 26 + Math.sin(i * 3) * 8, 26 + s * 20 + Math.sin(i * 1.7) * 14, -30]
        ],
        (t) => 7 - t * 6.4,
        7
      ),
      1.5
    )
  }
  // The face
  f.add(lacquer, ellipsoid([0, 80, 0], [32, 40, 24]))
  f.add(lacquer, ellipsoid([0, 56, 9], [21, 17, 18]), 8)
  f.add(lacquer, ellipsoid([0, 104, 10], [25, 15, 16]), 8)
  f.cut(pit, ellipsoid([0, 80, -20], [38, 46, 24]), 1)
  f.both((s) => {
    f.add(lacquer, ellipsoid([s * 13, 95, 23], [13, 5.4, 7], { z: s * 26 }), 3)
    f.add(
      paintRed,
      tube(
        [
          [s * 5, 91, 30],
          [s * 14, 98, 27.6],
          [s * 25, 106, 18]
        ],
        (t) => 3 - t * 1.4
      ),
      0.6
    )
    f.cut(pit, ellipsoid([s * 13, 84, 25], [9, 5.4, 10], { z: s * 18 }), 1)
    f.add(gold, ellipsoid([s * 13, 84, 18], [7, 5, 4.6]))
    f.add(glow(25, 0.55), ellipsoid([s * 11.6, 84, 22.4], 2.5))
    f.add(lacquer, ellipsoid([s * 20, 69, 19], [9, 9, 8]), 4)
    f.add(paintRed, ellipsoid([s * 23, 69, 25], [4, 4, 2.4]))
    f.add(
      gold,
      spike(
        [
          [s * 14, 113, 10],
          [s * 26, 131, 12],
          [s * 25, 152, 24]
        ],
        7.4,
        7
      ),
      1.5
    )
    f.add(paintRed, torus([s * 17.6, 118, 11], 6.2, 1.6, { x: 60, y: s * 30 }))
  })
  f.add(lacquer, ellipsoid([0, 76, 27], [6, 11, 7]), 3)
  f.add(lacquer, ellipsoid([0, 70, 32], [8, 5, 5]), 2)
  f.both((s) => f.cut(pit, ellipsoid([s * 3.6, 67.4, 36.4], [1.8, 1.4, 2.4])))
  // Split grin
  f.cut(
    gum,
    tube(
      [
        [-25, 63, 12],
        [-15, 54, 24],
        [0, 51, 28],
        [15, 54, 24],
        [25, 63, 12]
      ],
      (t) => 3.4 + Math.sin(t * Math.PI) * 4.4
    ),
    1.2
  )
  f.add(
    paintRed,
    tube(
      [
        [-26, 66, 14],
        [-14, 61, 26],
        [0, 59, 30],
        [14, 61, 26],
        [26, 66, 14]
      ],
      () => 1.9
    ),
    0.6
  )
  f.add(
    paintRed,
    tube(
      [
        [-24, 58, 13],
        [-13, 46.4, 23],
        [0, 43, 26],
        [13, 46.4, 23],
        [24, 58, 13]
      ],
      () => 1.9
    ),
    0.6
  )
  for (let i = -4; i <= 4; i++) {
    const big = Math.abs(i) === 3
    const [x, z] = [i * 4.3, 27 - Math.abs(i) ** 1.5 * 1.1]
    const y = 58 + Math.abs(i) ** 1.6 * 0.7
    f.add(
      big ? gold : bone,
      cone([x, y, z], [x, y - (big ? 11 : 5.4), z + 0.6], 2.3, big ? 0.4 : 1.4)
    )
    f.add(
      big ? gold : bone,
      cone([x, y - 13, z - 2], [x, y - (big ? 5 : 8.4), z - 1], 2.1, big ? 0.4 : 1.4)
    )
  }
  f.add(paintRed, ellipsoid([0, 110, 25.4], [4.6, 7, 2.4]))
  // Two hands of smoke-dark lacquer, holding charms
  const paper: Material = { ramp: ramp(90, 0.04, { low: 0.3, high: 0.99 }) }
  for (const s of [-1, 1]) {
    const w: V3 = s < 0 ? [-58, 46, 26] : [60, 58, 20]
    f.add(
      hair,
      tube([[s * 40, 34, -16], [s * 58, 30, 2], w], (t) => 2 + t * 4),
      1
    )
    f.add(lacquer, ellipsoid(w, [7, 8, 5.4]))
    fingers(f, lacquer, paintRed, add(w, [0, 5, 2]), [s * -0.1, 1, 0.35], [1, 0, 0], {
      reach: 13,
      thick: 2.2,
      curl: 5,
      claw: 6
    })
    f.add(
      paper,
      plate(
        add(w, [s * -2, 15, 12]),
        [
          [-5, -11],
          [5, -11],
          [5, 11],
          [-5, 11]
        ],
        0.7,
        { turn: { z: s * 10, x: -10 } }
      )
    )
    for (const y of [-5, 0, 5])
      f.add(paintRed, box(add(w, [s * -2, 15 + y, 13.6]), [2.8, 0.9, 0.8], 0.3))
  }
  return {
    width: 164,
    height: 160,
    origin: [80, 2],
    figure: f,
    yaw: -24,
    pitch: 4,
    rim: [160, 100, 230]
  }
}

export function dullahan(): Scene {
  const f = new Figure()
  const coat = strands(
    270,
    0.035,
    { low: 0.07, high: 0.66 },
    { width: 1.8, long: 9, along: 'y', depth: 1.4 }
  )
  const mail = metal(265, 0.05, 0.55, { low: 0.1 })
  const ember = glow(170, 0.75)
  const cape = cloth(290, 0.1, { low: 0.08, high: 0.62 })
  // Horse, side on, rearing slightly
  const leg = (hip: V3, knee: V3, fetlock: V3, foot: V3, thick: number) => {
    f.add(coat, cone(hip, knee, thick, 4.6), 5)
    f.add(coat, ellipsoid(knee, 5), 2)
    f.add(coat, cone(knee, fetlock, 4, 3), 2)
    f.add(coat, cone(fetlock, foot, 3.2, 4.2), 1)
    f.add(dim, cone(foot, add(foot, [-1, -4, 0]), 4.6, 5.4))
    for (let i = 0; i < 4; i++)
      f.add(
        glow(165 + i * 8, 0.62 + (i % 2) * 0.15),
        spike(
          [
            add(fetlock, [2, 0, i * 2 - 3]),
            add(fetlock, [9, 3 + i * 2, i * 3 - 4]),
            add(fetlock, [17 + i * 2, 8 + i * 3, i * 3 - 4])
          ],
          2.6,
          3
        ),
        0.6
      )
  }
  leg([40, 60, -9], [54, 40, -10], [47, 18, -10], [44, 6, -10], 13)
  leg([36, 60, 9], [44, 38, 11], [55, 18, 11], [53, 5, 11], 14)
  leg([-24, 64, -8], [-42, 52, -9], [-38, 30, -9], [-45, 21, -9], 10)
  leg([-22, 62, 9], [-34, 38, 11], [-28, 17, 11], [-33, 5, 11], 11)
  f.add(coat, ellipsoid([32, 72, 0], [23, 20, 17]), 6)
  f.add(coat, ellipsoid([4, 72, 0], [30, 17, 16]), 9)
  f.add(coat, ellipsoid([-24, 76, 0], [18, 20, 15]), 8)
  f.add(
    coat,
    tube(
      [
        [-26, 84, 0],
        [-42, 104, 1],
        [-50, 122, 3]
      ],
      (t) => 14 - t * 5
    ),
    7
  )
  f.add(coat, cone([-50, 125, 3], [-72, 104, 7], 9, 5.4), 5)
  f.add(coat, ellipsoid([-73, 102, 7], [6, 5.4, 5]), 2)
  f.cut(pit, cone([-68, 101, 8], [-80, 95, 9], 0.8, 1.6))
  f.add(ember, ellipsoid([-56, 121, 11.6], [2.8, 2, 2]))
  f.cut(pit, ellipsoid([-76, 104, 11], 1.6))
  for (const z of [-2, 7])
    f.add(
      coat,
      spike(
        [
          [-46, 130, z],
          [-44, 139, z + 1],
          [-46, 146, z + 1]
        ],
        4
      )
    )
  // Chamfron, bridle and barding
  f.add(mail, cone([-53, 130, 4], [-69, 111, 7.6], 5, 3))
  f.add(
    gold,
    spike(
      [
        [-58, 128, 7],
        [-66, 136, 9],
        [-76, 144, 10]
      ],
      3
    )
  )
  f.add(gold, torus([-64, 111, 5.6], 7.4, 1, { y: 60, z: -42 }))
  f.add(
    cape,
    lathe(
      [6, 52, 0],
      [
        [40, 0],
        [39, 16],
        [30, 34],
        [10, 42]
      ],
      { flat: 0.5, fold: (a, y) => (Math.sin(a * 11) * 2 + Math.sin(a * 6)) * clamp((40 - y) / 36) }
    )
  )
  f.add(
    gold,
    tube(
      [
        [-32, 55, 9],
        [-16, 53, 18],
        [6, 52, 21],
        [28, 53, 18],
        [44, 56, 9]
      ],
      () => 1.6
    )
  )
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    f.add(
      glow(168 + (i % 3) * 9, 0.6 + (i % 2) * 0.18),
      spike(
        [
          [-52 + t * 26, 132 - t * 42, 0],
          [-38 + t * 28, 141 - t * 38 + (i % 2) * 6, -3],
          [-22 + t * 28, 143 - t * 38 + (i % 3) * 6, -5]
        ],
        5.4,
        4
      ),
      1
    )
  }
  for (let i = 0; i < 7; i++)
    f.add(
      glow(168 + i * 4, 0.6 + (i % 2) * 0.16),
      tube(
        [
          [52, 78, 0],
          [66, 82 + i, i - 3],
          [78, 66 - i * 3, i * 2 - 6],
          [88 + i * 2, 44 - i * 4, i * 2 - 6]
        ],
        (t) => 4.4 - t * 4
      ),
      1
    )
  // Rider without a head
  f.add(mail, cone([-2, 86, 13], [-15, 66, 19], 8, 6))
  f.add(mail, ellipsoid([-15, 66, 19], [6.6, 6.6, 6]))
  f.add(mail, cone([-15, 66, 19], [-9, 42, 21], 6, 4.6))
  f.add(mail, ellipsoid([-14, 38, 23], [9, 4, 5]))
  f.add(
    cape,
    tube(
      [
        [8, 128, -6],
        [26, 116, -12],
        [44, 96, -14],
        [66, 92, -12]
      ],
      (t) => 14 - t * 9,
      7
    ),
    5
  )
  f.add(
    cape,
    tube(
      [
        [8, 122, -8],
        [24, 102, -14],
        [40, 84, -14],
        [56, 78, -10]
      ],
      (t) => 13 - t * 10,
      7
    ),
    5
  )
  f.add(mail, ellipsoid([-2, 98, 2], [12, 14, 11]))
  f.add(mail, ellipsoid([-3, 116, 2], [17, 15, 14]), 5)
  f.add(
    gold,
    tube(
      [
        [-15, 124, 10],
        [-4, 108, 17],
        [10, 124, 12]
      ],
      () => 1.2
    )
  )
  f.add(gold, torus([-3, 130, 1], 7, 2, { x: 84 }))
  f.cut(pit, ellipsoid([-3, 132, 1], [5.6, 5, 5.6]))
  for (const [x, h, w] of [
    [-6, 20, 4],
    [-2, 32, 5.4],
    [3, 24, 4.4],
    [-10, 12, 3],
    [7, 15, 3]
  ] as const)
    f.add(
      glow(170 + x, 0.72),
      spike(
        [
          [x, 129, 2],
          [x + 5, 131 + h * 0.5, 0],
          [x + 3 + h * 0.2, 131 + h, -3]
        ],
        w,
        5
      ),
      1.5
    )
  for (const [x, z] of [
    [-17, 5],
    [13, 7]
  ] as const) {
    f.add(mail, ellipsoid([x, 122, z], [11, 9, 11]))
    f.add(
      mail,
      spike(
        [
          [x, 128, z],
          [x + (x < 0 ? -5 : 5), 137, z - 2],
          [x + (x < 0 ? -6 : 6), 146, z - 4]
        ],
        4
      )
    )
  }
  // Raised sword, and his own head in the other hand
  f.add(mail, cone([14, 121, 9], [30, 124, 16], 7, 5.6))
  f.add(mail, cone([30, 124, 16], [34, 144, 22], 6, 4.6))
  f.add(dim, ellipsoid([34, 148, 23], 5.4))
  sword(f, [34, 156, 24], [6, 206, 30], 5.6, gold, metal(180, 0.05, 0.6))
  f.add(mail, cone([-18, 119, 8], [-30, 102, 18], 7, 5.6))
  f.add(mail, cone([-30, 102, 18], [-38, 92, 32], 6, 4.6))
  f.add(dim, ellipsoid([-39, 91, 34], 5))
  f.add(mail, ellipsoid([-42, 84, 42], [10, 11.4, 11]))
  f.cut(pit, box([-42, 84, 52], [8, 2.2, 5], 0.8))
  f.cut(pit, box([-42, 77, 52], [1.2, 5, 5], 0.5))
  for (const x of [-46, -38]) f.add(ember, ellipsoid([x, 84, 48], [2, 1.5, 1.4]))
  f.add(
    strands(18, 0.16, { high: 0.76 }),
    tube(
      [
        [-42, 95, 40],
        [-36, 102, 36],
        [-28, 96, 32]
      ],
      (t) => 4 - t * 3
    )
  )
  return {
    width: 194,
    height: 212,
    origin: [92, 8],
    figure: f,
    yaw: -12,
    pitch: 8,
    rim: [80, 220, 190]
  }
}

export function treant(): Scene {
  const f = new Figure()
  const bark: Material = mossy(
    strands(55, 0.06, { low: 0.11, high: 0.84 }, { width: 2.4, long: 14, depth: 4.4 }),
    130,
    -0.02
  )
  const plain = strands(55, 0.06, { low: 0.11, high: 0.84 }, { width: 2, long: 11, depth: 3.6 })
  const leaves: Material = {
    ramp: ramp(138, 0.11, { low: 0.13, high: 0.9 }),
    bump: (x, y, z) =>
      noise(x * 0.42, y * 0.42, z * 0.42) * 4.4 + noise(x * 0.16, y * 0.16, z * 0.16) * 5,
    paint: (x, y, z) => (noise(x * 0.36, y * 0.36, z * 0.36) - 0.5) * 0.55
  }
  const blossom: Material = { ramp: ramp(0, 0.12, { low: 0.3, high: 0.98 }) }
  f.add(
    bark,
    tube(
      [
        [0, 4, 0],
        [2, 34, 0],
        [-2, 66, 0],
        [3, 96, -2]
      ],
      (t) => 27 - Math.sin(t * 2.4) * 7,
      8
    )
  )
  for (const [i, a] of [0.2, 0.9, 1.55, 2.3, 3, 3.9, 5.1].entries()) {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    f.add(
      plain,
      tube(
        [
          [c * 14, 26, s * 14],
          [c * 28, 12, s * 26],
          [c * 42, 5, s * 36 + 3],
          [c * 58 + Math.sin(i * 4) * 5, 2, s * 46]
        ],
        (t) => 11 - t * 9.4,
        7
      ),
      6
    )
    f.add(
      plain,
      tube(
        [
          [c * 36, 8, s * 32],
          [c * 46 - s * 10, 3, s * 38 + c * 10],
          [c * 54 - s * 18, 1, s * 40 + c * 16]
        ],
        (t) => 4.4 - t * 3.6
      ),
      3
    )
  }
  f.cut(pit, box([0, -40, 0], [80, 41, 80]))
  // Face grown into the trunk
  f.both((s) => {
    f.add(plain, ellipsoid([s * 10, 74, 19], [11, 4.6, 8], { z: s * 22 }), 3)
    f.cut(pit, ellipsoid([s * 9.6, 66, 25], [6.6, 5, 9], { z: s * 14 }), 1.4)
    f.add(glow(88, 0.85), ellipsoid([s * 9.2, 66, 19.6], [3, 2.6, 2]))
    f.add(plain, ellipsoid([s * 15, 54, 16], [8, 8, 8]), 5)
  })
  f.add(
    plain,
    tube(
      [
        [0, 68, 22],
        [-2, 57, 30],
        [-1, 51, 27]
      ],
      (t) => 4.4 + t * 1.6
    ),
    3
  )
  f.cut(
    pit,
    tube(
      [
        [-15, 42, 16],
        [-6, 38, 25],
        [6, 38, 25],
        [15, 43, 16]
      ],
      (t) => 3 + Math.sin(t * Math.PI) * 4
    ),
    2
  )
  for (const [x, h] of [
    [-9, 6],
    [-3, 8],
    [4, 7],
    [9, 5]
  ] as const) {
    f.add(
      plain,
      cone([x, 46, 24 - Math.abs(x) * 0.4], [x + 1, 46 - h, 25 - Math.abs(x) * 0.4], 2, 0.5)
    )
    f.add(
      plain,
      cone(
        [x + 3, 32, 24 - Math.abs(x) * 0.4],
        [x + 2, 32 + h * 0.7, 25 - Math.abs(x) * 0.4],
        2,
        0.5
      )
    )
  }
  for (let i = 0; i < 9; i++)
    f.add(
      strands(130, 0.07, { low: 0.12, high: 0.78 }),
      tube(
        [
          [-14 + i * 3.5, 32 + Math.abs(i - 4), 21 - Math.abs(i - 4)],
          [-14 + i * 3.4, 22, 29 - Math.abs(i - 4)],
          [-9 + i * 2.2, 5 + Math.abs(i - 4) * 3.4, 32]
        ],
        (t) => 2.8 - t * 2.3
      ),
      0.4
    )
  // Arms of branch
  const branch = (points: V3[], wide: number) =>
    f.add(
      plain,
      tube(points, (t) => wide - t * (wide - 3), 7),
      5
    )
  branch(
    [
      [-16, 84, 4],
      [-40, 84, 12],
      [-56, 66, 26],
      [-54, 46, 40]
    ],
    10
  )
  fingers(f, plain, plain, [-54, 44, 42], [0.1, -0.8, 0.6], [1, 0, 0.2], {
    reach: 16,
    thick: 2.4,
    curl: 5,
    claw: 7
  })
  branch(
    [
      [18, 86, 2],
      [44, 92, 6],
      [64, 80, 18],
      [68, 60, 30]
    ],
    10
  )
  fingers(f, plain, plain, [68, 58, 32], [0.1, -0.8, 0.6], [1, 0, 0.2], {
    reach: 16,
    thick: 2.4,
    curl: 5,
    claw: 7
  })
  branch(
    [
      [-6, 94, 0],
      [-24, 116, 0],
      [-38, 128, 4]
    ],
    9
  )
  branch(
    [
      [8, 94, 0],
      [28, 118, -2],
      [46, 130, 0]
    ],
    9
  )
  branch(
    [
      [0, 96, 0],
      [2, 122, -4],
      [-2, 142, -4]
    ],
    10
  )
  // Crown
  for (const [x, y, z, r] of [
    [-44, 124, 4, 21],
    [-26, 142, 4, 23],
    [2, 152, 0, 26],
    [30, 144, 0, 24],
    [50, 124, 2, 21],
    [-10, 128, 16, 19],
    [20, 126, 16, 19],
    [-58, 108, 2, 13],
    [64, 108, 2, 13],
    [0, 130, -18, 26]
  ] as const)
    f.add(leaves, ellipsoid([x, y, z], [r, r * 0.78, r]), 3)
  for (const [x, y, z] of [
    [-48, 130, 22],
    [-28, 148, 24],
    [-8, 134, 34],
    [10, 160, 20],
    [24, 132, 33],
    [40, 148, 18],
    [56, 122, 21],
    [-62, 110, 14],
    [4, 120, 34],
    [-34, 126, 23],
    [44, 120, 22]
  ] as const) {
    for (const [dx, dy] of [
      [0, 2.6],
      [2.5, 0.6],
      [1.5, -2.2],
      [-1.5, -2.2],
      [-2.5, 0.6]
    ] as const)
      f.add(blossom, ellipsoid([x + dx, y + dy, z], [2.1, 2.1, 1.4]))
    f.add(gold, ellipsoid([x, y, z + 1.4], 1.4))
  }
  for (const [x, y, z, l] of [
    [-52, 108, 14, 20],
    [60, 104, 12, 22],
    [-20, 118, 26, 14],
    [32, 116, 24, 16]
  ] as const)
    f.add(
      strands(130, 0.09, { low: 0.12, high: 0.8 }),
      tube(
        [
          [x, y, z],
          [x + 2, y - l * 0.5, z + 2],
          [x, y - l, z + 1]
        ],
        (t) => 2 - t * 1.5
      ),
      1
    )
  return {
    width: 170,
    height: 198,
    origin: [82, 16],
    figure: f,
    yaw: -22,
    pitch: 9,
    rim: [120, 190, 150]
  }
}

export function mirror(): Scene {
  const f = new Figure()
  const frame = goldLeaf(0.55)
  const gem: Material = { ramp: ramp(20, 0.18, { low: 0.18, high: 0.96 }), gloss: 1.8 }
  const silver = metal(230, 0.06, 0.5, { low: 0.14, high: 0.99 })
  const shine: Material = { ...silver, thin: 0.12 }
  // Frame
  f.add(
    frame,
    lathe(
      [0, 0, 0],
      [
        [30, 0],
        [29, 5],
        [18, 9],
        [9, 16],
        [8, 24]
      ],
      { flat: 0.7 }
    )
  )
  for (const s of [-1, 1])
    f.add(
      frame,
      tube(
        [
          [s * 8, 16, 4],
          [s * 24, 20, 6],
          [s * 36, 8, 14],
          [s * 42, 2, 18]
        ],
        (t) => 6 - t * 2.4
      ),
      2
    )
  f.add(mirrorGlass, ellipsoid([0, 80, -3], [34, 51, 4]))
  const oval = (rx: number, ry: number, r: number, z: number) =>
    tube(
      Array.from(
        { length: 25 },
        (_, i): V3 => [
          Math.cos((i / 24) * Math.PI * 2) * rx,
          80 + Math.sin((i / 24) * Math.PI * 2) * ry,
          z
        ]
      ),
      () => r,
      2
    )
  f.add(frame, oval(38, 55, 6, 0))
  f.add(frame, oval(32, 48.6, 1.8, 4))
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const p: V3 = [Math.cos(a) * 39, 80 + Math.sin(a) * 56, 4]
    if (i % 7 === 0) {
      f.add(frame, ellipsoid(p, [7.4, 7.4, 5]))
      f.add(gem, ellipsoid(add(p, [0, 0, 3.4]), 4))
    } else {
      const out: V3 = [Math.cos(a), Math.sin(a), 0]
      f.add(
        frame,
        tube(
          [p, add(p, mul(out, 7)), add(add(p, mul(out, 9)), [-out[1] * 5, out[0] * 5, 2])],
          (t) => 3.4 - t * 2
        ),
        1
      )
    }
  }
  f.add(
    frame,
    spike(
      [
        [0, 134, 0],
        [-8, 148, 2],
        [0, 160, 2]
      ],
      6.4
    )
  )
  f.add(
    frame,
    spike(
      [
        [0, 134, 0],
        [8, 148, 2],
        [0, 160, 2]
      ],
      6.4
    )
  )
  f.add(gem, ellipsoid([0, 142, 5], [5, 7, 4]))
  // What lives in it: a face and arms of liquid silver
  f.add(shine, ellipsoid([-1, 86, 2], [19, 24, 11]), 3)
  f.add(shine, ellipsoid([-2, 74, 9], [12, 11, 11]), 5)
  f.both((s) => {
    f.add(shine, ellipsoid([-1 + s * 8, 94, 11], [9, 3.4, 5], { z: s * 20 }), 2)
    f.cut(pit, ellipsoid([-1 + s * 7.6, 88, 16], [5.4, 3.8, 7], { z: s * 16 }), 1)
    f.add(glow(25, 0.55), ellipsoid([-1 + s * 7.4, 88, 12.6], [2.6, 2, 2]))
    f.add(
      shine,
      spike(
        [
          [s * 12, 104, 4],
          [s * 20, 114, 10],
          [s * 17, 126, 18]
        ],
        5
      ),
      2
    )
  })
  f.add(shine, cone([-1, 90, 13], [-2, 80, 20], 2.4, 3.4), 2)
  f.cut(pit, ellipsoid([-2, 70, 19], [9, 5.6, 8]), 1)
  for (const x of [-7, -3.6, 0, 3.4]) {
    f.add(bone, cone([x, 75.4, 17.6], [x, 69.6, 18.6], 1.6, 0.3))
    f.add(bone, cone([x + 1.4, 64.6, 16.6], [x + 1.4, 69, 17.6], 1.5, 0.3))
  }
  const arm = (a: V3, b: V3, c: V3, aim: V3) => {
    f.add(
      shine,
      tube([a, b, c], (t) => 7.4 - t * 3),
      3
    )
    f.add(shine, ellipsoid(c, [6, 5, 5]), 2)
    fingers(f, shine, shine, c, aim, [0.9, 0.3, 0], { reach: 14, thick: 2.2, curl: 6, claw: 8 })
    f.add(mirrorGlass, torus([a[0], a[1], a[2] - 3], 10, 1.4))
  }
  arm([-18, 62, 2], [-32, 58, 22], [-40, 66, 38], [-0.4, 0.2, 1])
  arm([18, 56, 2], [36, 46, 20], [40, 38, 40], [0.1, -0.5, 1])
  // Shards adrift
  for (const [x, y, z, r] of [
    [-52, 104, 12, 7],
    [54, 112, 6, 8],
    [-56, 34, 14, 6],
    [58, 74, 12, 5]
  ] as const)
    f.add(mirrorGlass, prism([x, y - r, z], [x + 3, y + r * 1.4, z + 2], r * 0.6))
  return {
    width: 146,
    height: 176,
    origin: [74, 10],
    figure: f,
    yaw: -22,
    pitch: 6,
    rim: [120, 210, 255]
  }
}

export function colossus(): Scene {
  const f = new Figure()
  const rock = mossy(stone(75, 0.025, 15), 135, 0.03)
  const bare = stone(70, 0.028, 11)
  const turf: Material = {
    ramp: ramp(135, 0.1, { low: 0.13, high: 0.86 }),
    bump: (x, y, z) => noise(x * 0.5, y * 0.5, z * 0.5) * 3,
    paint: (x, y, z) => (noise(x * 0.5, y * 0.5, z * 0.5) - 0.5) * 0.4
  }
  const pine: Material = {
    ramp: ramp(155, 0.08, { low: 0.1, high: 0.74 }),
    bump: (x, y, z) => noise(x * 0.9, y * 0.5, z * 0.9) * 2.4
  }
  const boulder = (at: V3, size: V3, turn = {}, m = rock, blend = 3) =>
    f.add(m, box(at, size, Math.min(...size) * 0.55, turn), blend)
  f.both((s) => {
    boulder([s * 25, 10, 6], [17, 10, 20], { y: s * 8 }, bare)
    boulder([s * 24, 32, 0], [14, 16, 14], { z: s * 6 })
    boulder([s * 20, 52, 0], [17, 14, 17], { z: s * -8 })
  })
  boulder([0, 76, 0], [32, 18, 22], { z: 4 })
  boulder([-4, 104, -2], [44, 24, 26], { z: -5 }, rock, 5)
  boulder([-15, 104, 18], [17, 13, 10], { z: 12 }, bare)
  boulder([18, 100, 17], [17, 14, 10], { z: -9 }, bare)
  boulder([2, 78, 18], [18, 12, 9], { z: 5 }, bare)
  // Arms hang to the ground like cliffs
  boulder([-52, 116, 2], [20, 18, 20], { z: 18 })
  boulder([-65, 86, 8], [15, 22, 15], { z: -8 })
  boulder([-66, 52, 18], [18, 20, 17], { z: 6, x: -14 }, bare)
  boulder([48, 114, 0], [21, 19, 20], { z: -16 })
  boulder([63, 84, 4], [15, 22, 15], { z: 9 })
  boulder([65, 50, 12], [19, 21, 18], { z: -6, x: -10 }, bare)
  for (const [x0, z0] of [
    [-66, 26],
    [65, 20]
  ] as const)
    for (let i = 0; i < 4; i++) {
      boulder([x0 - 13 + i * 8.8, 31, z0 + 6], [4.8, 9, 6], { x: -12 }, bare, 1.5)
      boulder([x0 - 13 + i * 8.8, 20, z0 + 2], [4.2, 7, 5], { x: 16 }, bare, 1.5)
    }
  // Head, sunk between the shoulders
  boulder([-4, 134, 12], [19, 17, 18], { z: 3 }, rock, 3)
  boulder([-5, 122, 20], [17, 8.6, 14], { z: 2 }, bare, 2)
  boulder([-5, 141, 25], [19, 4.8, 9], { x: 10 }, bare, 2)
  boulder([-6, 131, 30], [4.8, 8, 5], {}, bare, 2)
  f.both((s) => {
    f.cut(pit, ellipsoid([-5 + s * 9, 133, 31], [6.4, 4, 8]), 1)
    f.add(glow(195, 0.88), ellipsoid([-5 + s * 9, 133, 26.4], [3.8, 2.2, 2.2]))
  })
  f.cut(pit, box([-5, 122.6, 34], [12, 1.8, 6], 0.6), 0.5)
  // Glowing runes in the chest
  f.cut(pit, ellipsoid([0, 98, 32], [7, 9, 7]), 1)
  f.add(glow(195, 0.72), prism([0, 90, 24], [0, 107, 24], 5))
  // A landscape on its back
  for (const [x, y, z, r] of [
    [-54, 132, 0, 19],
    [50, 131, -2, 20],
    [-3, 150, 4, 17],
    [-26, 128, -8, 20],
    [24, 128, -8, 20],
    [0, 56, 16, 17],
    [-65, 107, 6, 10]
  ] as const)
    f.add(turf, ellipsoid([x, y, z], [r, r * 0.34, r * 0.9]), 3)
  const tree = (x: number, y: number, z: number, h: number) => {
    f.add(strands(50, 0.06), cone([x, y, z], [x, y + h * 0.4, z], 1.6, 1.4))
    for (const [k, r] of [
      [0.25, 0.3],
      [0.48, 0.24],
      [0.7, 0.17]
    ] as const)
      f.add(
        pine,
        lathe(
          [x, y + h * k, z],
          [
            [h * r, 0],
            [h * r * 0.5, h * 0.16],
            [0.5, h * 0.36]
          ],
          { fold: (a) => Math.sin(a * 7) * 1.1 }
        )
      )
  }
  tree(-60, 136, 2, 30)
  tree(-46, 137, 8, 24)
  tree(-52, 137, -10, 34)
  tree(44, 135, 4, 28)
  tree(58, 135, 0, 34)
  tree(50, 136, -14, 26)
  tree(4, 154, 0, 22)
  for (const [x, y, z, l] of [
    [-40, 128, 18, 26],
    [36, 126, 18, 22],
    [-70, 104, 20, 18],
    [70, 100, 16, 22],
    [12, 60, 22, 18],
    [-12, 60, 21, 14]
  ] as const)
    f.add(
      turf,
      tube(
        [
          [x, y, z],
          [x - 1, y - l * 0.5, z + 5],
          [x + 2, y - l, z + 4]
        ],
        (t) => 3 - t * 2.2
      ),
      1.5
    )
  return { width: 196, height: 192, origin: [98, 14], figure: f, yaw: -22, pitch: 9 }
}

/** The night queen's owl carries a star in its talons. */
export function guide(): Scene {
  const f = new Figure()
  const night = strands(273, 0.1, { low: 0.08, high: 0.71 }, { depth: 1.3 })
  const twilight = strands(243, 0.11, { low: 0.15, high: 0.92 })
  const down = strands(212, 0.055, { low: 0.24, high: 1 })
  const moon = metal(84, 0.1, 0.45, { low: 0.24, high: 1 })
  const gleam = glow(190, 0.78)
  // The outer flight feathers fan out from the leading edge.
  f.both((s) => {
    const wing = (x: number, y: number, z: number): V3 => [x * s, y + s * x * 0.1, z]
    f.add(
      night,
      tube([wing(14, 82, -1), wing(43, 101, -5), wing(61, 114, -10)], (t) => 14 - t * 6)
    )
    for (let i = 0; i < 8; i++) {
      const root = wing(56 - i * 4, 110 - i * 3, -10)
      const tip = wing(108 - i * 5, 150 - i * 13, -20 - i * 2)
      const mid = wing(80 - i * 5, 122 - i * 8, -10 - i * 2)
      f.add(i % 2 ? night : twilight, spike([root, mid, tip], 10))
      f.add(down, spike([mid, tip], 1.45))
      const start = add(root, [0, 1, 7])
      f.add(twilight, spike([start, add(mid, [0, 0, 5])], 7))
      f.add(gleam, ellipsoid(add(start, [s * 5, -2, 4]), [3.5, 1.5, 1.8], { z: s * 28 }))
    }
    // Tail and folded feet
    for (let i = 0; i < 3; i++) {
      f.add(
        i === 1 ? twilight : night,
        spike(
          [
            [s * 6, 60, -9],
            [s * (10 + i * 5), 39, -16],
            [s * (17 + i * 12), 8 + i * 7, -24]
          ],
          9
        )
      )
    }
    f.add(night, ellipsoid([s * 13, 54, 2], [11, 17, 11]))
    f.add(moon, cone([s * 12, 47, 5], [s * 10, 34, 14], 3.5, 3))
    for (let i = -1; i <= 1; i++) {
      const x = s * (9 + 3 * i)
      f.add(
        moon,
        spike(
          [
            [x, 35, 13],
            [x, 35, 19],
            [x, 30, 21]
          ],
          1.8
        )
      )
    }
  })
  f.add(night, ellipsoid([0, 76, 0], [26, 36, 21]))
  f.add(down, ellipsoid([0, 74, 8], [19, 28, 16]))
  for (let i = 0; i < 3; i++) {
    f.both((s) =>
      f.add(
        twilight,
        spike(
          [
            [s * (9 - i), 74 - i * 8, 22 - i * 2],
            [0, 68 - i * 8, 24 - i * 2]
          ],
          2.4
        )
      )
    )
  }
  // Facial discs, ringed eyes and long ear tufts
  f.add(night, ellipsoid([0, 104, 6], [31, 25, 22]))
  f.both((s) => {
    f.add(
      twilight,
      spike(
        [
          [s * 18, 114, 5],
          [s * 31, 128, 3],
          [s * 39, 143, -6]
        ],
        11
      )
    )
    f.add(down, ellipsoid([s * 12, 103, 21], [15, 16, 9], { z: -s * 22 }))
    f.add(night, ellipsoid([s * 12, 104, 27], [11, 12, 5]))
    f.add(moon, torus([s * 12, 104, 30], 9, 1.6))
    f.add(glow(78, 0.79), ellipsoid([s * 12, 104, 31], [7.6, 8, 3]))
    f.add(pit, ellipsoid([s * 12 - 0.8, 104, 33], [3.5, 6, 2]))
    f.add(glow(80, 1, 0.02), ellipsoid([s * 12 - 3, 107, 35], 1.8))
    f.add(
      twilight,
      spike(
        [
          [s * 4, 112, 30],
          [s * 20, 117, 28],
          [s * 36, 131, 18]
        ],
        5.6
      )
    )
    f.add(
      moon,
      spike(
        [
          [s, 108, 31],
          [s * 16, 117, 33],
          [s * 31, 125, 24]
        ],
        2.4
      )
    )
    f.add(
      night,
      spike(
        [
          [s * 20, 95, 14],
          [s * 26, 84, 15],
          [s * 30, 74, 14]
        ],
        9
      )
    )
    // Crescent diadem
    f.add(
      moon,
      spike(
        [
          [0, 121, 25],
          [s * 11, 126, 24],
          [s * 15, 141, 21]
        ],
        3.8
      )
    )
  })
  f.add(
    moon,
    spike(
      [
        [0, 101, 29],
        [0, 97, 35],
        [0, 89, 33]
      ],
      4.6
    )
  )
  f.add(gleam, ellipsoid([0, 133, 25], [3, 6, 3]))
  const star: V3 = [0, 23, 16]
  f.add(moon, torus(star, 14, 2))
  f.add(gleam, ellipsoid(star, 7.8))
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const r = i % 2 ? 11 : 22
    f.add(gleam, cone(star, add(star, [Math.sin(a) * r, Math.cos(a) * r, 0]), 4.1, 0.4))
  }
  f.add(glow(184, 1, 0.05), ellipsoid([0, 23, 22], 4))
  return { width: 222, height: 170, figure: f, yaw: -18, pitch: 5, rim: [130, 187, 253] }
}

export function lich(): Scene {
  const f = new Figure()
  const night = cloth(285, 0.1, { low: 0.08, high: 0.68 })
  const starry: Material = {
    ...night,
    over: {
      ramp: ramp(90, 0.1, { low: 0.5, high: 0.99 }),
      where: (x, y, z) => noise(x * 0.42, y * 0.42, z * 0.42) - 0.9
    }
  }
  const satin = cloth(330, 0.12, { low: 0.1, high: 0.78 })
  const pale = skin(310, 0.025, { low: 0.2, high: 0.99, dark: 285 })
  const hair = strands(255, 0.03, { low: 0.22, high: 0.99 }, { width: 1.1, long: 10, depth: 3 })
  const moon = metal(95, 0.06, 0.45, { low: 0.25, high: 0.99 })
  // Hair and cloak behind
  for (let i = 0; i < 15; i++) {
    const k = (i - 7) / 7
    f.add(
      hair,
      tube(
        [
          [k * 9, 134, -4],
          [k * 22, 116, -12],
          [k * 30 + 4, 84, -14],
          [k * 38 + 8 + Math.sin(i * 2) * 5, 44 + Math.abs(k) * 12, -12]
        ],
        (t) => 6.4 - t * 5,
        7
      ),
      2
    )
  }
  f.add(
    starry,
    robe(
      [2, 0, -8],
      [
        [52, 1],
        [44, 14],
        [30, 48],
        [21, 84],
        [19, 108]
      ],
      { folds: 10, deep: 4.6, flat: 0.7 }
    )
  )
  f.cut(satin, ellipsoid([-3, 34, 34], [20, 56, 26]), 2)
  f.add(
    satin,
    robe(
      [-1, 0, 2],
      [
        [30, 1],
        [21, 26],
        [13, 58],
        [10, 74],
        [14, 92]
      ],
      { folds: 9, deep: 3, flat: 0.78 }
    )
  )
  f.both((s) =>
    f.add(
      moon,
      tube(
        [
          [s * 7, 102, 14],
          [s * 12, 76, 13],
          [s * 18, 40, 24],
          [s * 29, 6, 31]
        ],
        () => 1.5,
        7
      )
    )
  )
  // Bodice, belt of moons
  f.both((s) => f.add(satin, ellipsoid([s * 6.4, 95, 9], [7.4, 7, 7]), 3))
  f.add(pale, ellipsoid([0, 104, 4], [11, 6, 8]), 2)
  f.add(
    moon,
    tube(
      [
        [-12, 72, 6],
        [0, 66, 13],
        [12, 72, 6]
      ],
      () => 1.8
    )
  )
  f.add(moon, torus([0, 64, 14], 5, 1.5))
  f.add(glow(300, 0.7), ellipsoid([0, 64, 14], 3))
  // High collar like a crescent
  for (const s of [-1, 1])
    f.add(
      starry,
      plate(
        [s * 13, 116, -3],
        [
          [-9, -14],
          [9, -14],
          [13, 10],
          [6, 25],
          [-3, 12]
        ],
        1.3,
        { turn: { y: s * 48, z: s * -14 }, bend: (x) => x * x * 0.03 }
      )
    )
  // Arms
  const arm = (a: V3, b: V3, c: V3, drop: number) => {
    f.add(
      starry,
      tube([a, b, c], (t) => 6 + t * 3.4),
      3
    )
    f.add(
      starry,
      tube([c, add(c, [3, -drop * 0.6, -4]), add(c, [6, -drop, -8])], (t) => 8.6 - t * 7.6),
      4
    )
    f.add(moon, cone(c, add(c, mul(unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]), 2)), 7.6, 7.6))
  }
  arm([-15, 102, 3], [-31, 90, 10], [-42, 94, 26], 38)
  arm([15, 102, 3], [40, 90, 10], [57, 98, 22], 40)
  f.add(pale, cone([-42, 94, 28], [-46, 96, 36], 3, 3))
  fingers(f, pale, null, [-49, 97, 37], [1, 0, 0.2], [0, 1, 0], { reach: 6, thick: 1.4, curl: 3 })
  f.add(pale, cone([57, 98, 24], [60, 103, 31], 2.8, 3))
  fingers(f, pale, pale, [60, 105, 33], [0, 0.6, 0.8], [1, 0, 0], {
    reach: 11,
    thick: 1.4,
    curl: -3,
    claw: 5
  })
  // Staff: a crescent holding a dying star
  f.add(dim, cone([-47, 3, 38], [-47, 142, 38], 1.8, 1.8))
  f.add(
    moon,
    tube(
      Array.from({ length: 11 }, (_, i): V3 => {
        const a = 0.9 + (i / 10) * 4.5
        return [-47 + Math.cos(a) * 14, 158 + Math.sin(a) * 14, 38]
      }),
      (t) => 0.8 + Math.sin(t * Math.PI) * 3,
      3
    )
  )
  f.add(glow(300, 0.8), ellipsoid([-45, 159, 38], 6.4))
  for (const a of [0, 1.57, 3.14, 4.71])
    f.add(
      glow(310, 0.9),
      cone([-45, 159, 38], [-45 + Math.cos(a) * 11, 159 + Math.sin(a) * 11, 38], 2.2, 0.4)
    )
  // A black moon and shards above the open palm
  f.add(
    { ramp: ramp(290, 0.12, { low: 0.06, high: 0.9 }), gloss: 1.8 },
    ellipsoid([61, 125, 37], 8.4)
  )
  f.add(moon, torus([61, 125, 37], 13, 1, { x: 68, z: 16 }))
  // Face: porcelain, eyes shut but for a slit of light
  f.add(pale, cone([0, 104, 3], [0, 116, 4], 4.4, 4.4), 2)
  f.add(pale, ellipsoid([0, 125, 6], [10, 13, 11]), 1)
  f.add(pale, ellipsoid([0, 116.6, 10], [5.6, 5, 5.6]), 3)
  f.both((s) => {
    f.cut(pit, ellipsoid([s * 4.6, 125, 17.6], [3.6, 1.9, 4], { z: s * 10 }), 0.6)
    f.add(glow(305, 0.85), ellipsoid([s * 4.5, 124.8, 14.6], [2.3, 1.2, 1.3], { z: s * 10 }))
    f.add(
      satin,
      tube(
        [
          [s * 4.6, 121.4, 15.8],
          [s * 5, 116, 14.4],
          [s * 4.6, 112, 12.6]
        ],
        () => 0.8
      )
    )
    f.add(
      hair,
      tube(
        [
          [s * 1, 138, 12],
          [s * 9, 132, 12],
          [s * 12, 116, 9],
          [s * 13, 92, 11],
          [s * 10, 76, 15]
        ],
        (t) => 3.8 - t * 2,
        6
      ),
      1
    )
  })
  f.add(pale, cone([0, 124, 16], [0, 119.4, 18.4], 1, 1.6), 1)
  f.add(satin, ellipsoid([0, 115, 15.6], [2.8, 1.2, 1.4]))
  f.add(hair, ellipsoid([0, 134, 1], [12.4, 10, 12]), 2)
  // Crown of night
  f.add(moon, torus([0, 137, 4], 11.6, 1.8, { x: 82 }))
  for (const [x, h, w] of [
    [-10, 15, 2.6],
    [-5.6, 21, 3],
    [0, 31, 3.6],
    [5.6, 21, 3],
    [10, 15, 2.6]
  ] as const)
    f.add(
      moon,
      spike(
        [
          [x, 137, 14 - Math.abs(x) * 0.5],
          [x * 1.3, 137 + h * 0.5, 15 - Math.abs(x) * 0.5],
          [x * 1.7, 137 + h, 12 - Math.abs(x) * 0.5]
        ],
        w
      )
    )
  f.add(glow(300, 0.7), ellipsoid([0, 142, 17], [2.4, 3.4, 1.8]))
  return {
    width: 160,
    height: 184,
    origin: [74, 8],
    figure: f,
    yaw: -22,
    pitch: 7,
    rim: [190, 130, 255]
  }
}

export function castle(): Scene {
  const f = new Figure()
  const wall: Material = {
    ramp: ramp(285, 0.035, { low: 0.12, high: 0.84 }),
    bump: (x, y, z) => {
      const row = Math.floor(y / 6)
      const u = (x + z + (row % 2) * 5) / 10
      const e = Math.min(u - Math.floor(u), 1 - u + Math.floor(u)) * 10
      const v = Math.min(y / 6 - row, 1 - y / 6 + row) * 6
      return Math.min(e, v, 0.9) * 1.5 + noise(x * 0.4, y * 0.4, z * 0.4)
    },
    paint: (x, y, z) =>
      (noise(
        Math.floor((x + z + (Math.floor(y / 6) % 2) * 5) / 10) * 3.7,
        Math.floor(y / 6) * 1.3,
        2
      ) -
        0.5) *
      0.34
  }
  const tile: Material = {
    ramp: ramp(15, 0.12, { low: 0.11, high: 0.74 }),
    bump: (_x, y, _z) => (y / 4 - Math.floor(y / 4)) * 2.2,
    paint: (x, y, z) => (noise(x * 0.5, Math.floor(y / 4), z * 0.5) - 0.5) * 0.3
  }
  const wood = strands(45, 0.07, {}, { width: 1.6, long: 9 })
  const meat = flesh(10, 0.12, { high: 0.8 })
  const window = glow(80, 0.8)
  // Clawed legs of timber and stone
  const leg = (hip: V3, knee: V3, foot: V3, aim: V3) => {
    f.add(wood, cone(hip, knee, 10, 8), 3)
    f.add(dim, ellipsoid(knee, 9.4))
    f.add(gold, ellipsoid(add(knee, [0, 0, 7]), [4, 4, 3]))
    f.add(wood, cone(knee, foot, 7.6, 6), 2)
    f.add(dim, cone(add(foot, [0, 5, 0]), add(foot, [0, 9, 0]), 7.4, 7.8))
    fingers(f, wood, bone, foot, aim, [aim[2], 0, -aim[0]], {
      reach: 14,
      thick: 4.2,
      curl: 2,
      claw: 9,
      count: 3
    })
  }
  leg([-32, 48, 20], [-50, 38, 34], [-44, 8, 40], [-0.4, -0.1, 1])
  leg([32, 48, 20], [48, 38, 36], [44, 8, 44], [0.3, -0.1, 1])
  leg([-34, 48, -18], [-58, 40, -24], [-60, 8, -20], [-1, -0.1, 0.3])
  leg([34, 48, -18], [58, 42, -20], [62, 8, -14], [0.8, -0.1, 0.6])
  // Keep
  f.add(meat, ellipsoid([0, 46, 0], [46, 12, 32]))
  f.add(wall, box([0, 76, 0], [44, 30, 30], 2))
  f.add(dim, box([0, 49, 0], [46, 3, 32], 1))
  for (let i = 0; i < 6; i++) f.add(wall, box([-35 + i * 14, 110, 27], [4.4, 5.6, 4], 0.8))
  for (let i = 0; i < 4; i++) f.add(wall, box([40, 110, -20 + i * 12], [4, 5.6, 4], 0.8))
  const tower = (x: number, z: number, r: number, base: number, top: number, roof: number) => {
    f.add(
      wall,
      lathe(
        [x, 0, z],
        [
          [r * 1.1, base],
          [r, base + 12],
          [r, top - 6],
          [r * 1.28, top - 2],
          [r * 1.28, top + 4]
        ]
      )
    )
    for (const [i, p] of ring([x, top + 6, z], r * 1.16, 8).entries())
      if (i < 8) f.add(wall, box(p, [2.8, 3.8, 2.8], 0.6))
    if (roof) {
      f.add(
        tile,
        lathe(
          [x, top + 3, z],
          [
            [r * 1.14, 0],
            [r * 0.62, roof * 0.42],
            [0.8, roof]
          ]
        )
      )
      f.add(gold, cone([x, top + roof, z], [x, top + roof + 11, z], 1, 0.7))
      f.add(
        cloth(20, 0.17),
        plate(
          [x + 6, top + roof + 9, z],
          [
            [-6, 3],
            [7, 1.4],
            [3, -1],
            [6, -4],
            [-6, -4]
          ],
          0.7,
          { bend: (u) => Math.sin(u * 0.5) * 1.4 }
        )
      )
    }
    for (const [dx, y] of [
      [-r * 0.3, top - 17],
      [r * 0.3, top - 34]
    ] as const) {
      f.cut(pit, box([x + dx, y, z + r], [2.6, 5, 5], 1.4))
      f.add(window, box([x + dx, y, z + r - 3.6], [2.4, 4.4, 1], 0.4))
    }
  }
  tower(-44, 22, 15, 44, 122, 30)
  tower(44, 22, 15, 44, 114, 0)
  tower(6, -10, 20, 90, 148, 36)
  tower(-34, -26, 11, 60, 134, 24)
  tower(42, -26, 11, 60, 130, 24)
  // Gate: a mouth with a portcullis for teeth
  f.cut(pit, ellipsoid([-2, 70, 34], [22, 19, 15]), 1)
  f.add(
    dim,
    tube(
      [
        [-25, 58, 31],
        [-24, 78, 33],
        [-2, 92, 34],
        [20, 78, 33],
        [21, 58, 31]
      ],
      () => 3.4,
      8
    )
  )
  for (let i = 0; i < 7; i++) {
    const x = -20 + i * 6
    const high = 88 - ((x + 2) / 22) ** 2 * 14
    f.add(steel, cone([x, high, 31], [x, high - (i % 2 ? 12 : 17), 32], 2, 0.5))
    f.add(steel, cone([x, 52, 31], [x, 52 + (i % 2 ? 10 : 7), 32], 2, 0.5))
  }
  f.add(
    meat,
    tube(
      [
        [-2, 56, 22],
        [-6, 53, 38],
        [-12, 42, 48],
        [-14, 28, 50],
        [-20, 20, 56]
      ],
      (t) => 11 - t * 6,
      7
    ),
    2
  )
  f.both((s) => {
    f.cut(pit, box([-2 + s * 17, 99, 32], [7, 3.8, 7], 2, { z: s * 16 }), 0.6)
    f.add(window, ellipsoid([-2 + s * 16.6, 98.6, 27.6], [5, 2.8, 2]))
    f.add(wall, box([-2 + s * 17, 105, 31], [10, 2.6, 4], 1, { z: s * 16 }), 1)
  })
  for (const [a, b] of [
    [
      [-24, 60, 32],
      [-46, 40, 40]
    ],
    [
      [22, 60, 32],
      [42, 38, 44]
    ]
  ] as const)
    for (let i = 0; i < 8; i++) {
      const t = i / 7
      f.add(
        dim,
        torus(
          [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.14) * 9,
            a[2] + (b[2] - a[2]) * t
          ],
          2.4,
          0.9,
          { y: i % 2 ? 80 : 10, z: 30 }
        )
      )
    }
  const ivy = strands(140, 0.09, { low: 0.12, high: 0.76 })
  for (const [x, y, z, l] of [
    [-54, 96, 32, 34],
    [30, 104, 31, 30],
    [52, 90, 32, 26],
    [-30, 104, 31, 16]
  ] as const)
    f.add(
      { ...ivy, bump: (u, v, w) => noise(u * 0.8, v * 0.8, w * 0.8) * 3 },
      tube(
        [
          [x, y, z],
          [x + 3, y - l * 0.4, z + 1],
          [x - 2, y - l, z + 1]
        ],
        (t) => 4 - t * 2.4
      ),
      1
    )
  return {
    width: 176,
    height: 206,
    origin: [90, 14],
    figure: f,
    yaw: -28,
    pitch: 11,
    rim: [150, 130, 230]
  }
}

/** The master of the walking castle, leaning on his sword of judgment. */
export function castellan(): Scene {
  const f = new Figure()
  const iron = metal(266, 0.07, 0.69, { low: 0.055, high: 0.71 })
  const trim = metal(68, 0.135, 0.54, { low: 0.18, dark: 15 })
  const velvet = cloth(18, 0.185, { low: 0.09, high: 0.86, dark: 340 })
  const fire = glow(23, 0.52, 0.27)
  f.add(
    velvet,
    robe(
      [3, 0, -18],
      [
        [56, 3],
        [51, 30],
        [32, 94],
        [26, 126]
      ],
      { folds: 12, deep: 5, flat: 0.4, ragged: 23 }
    )
  )
  // A length of the cloak caught on the wind
  f.add(
    velvet,
    plate(
      [29, 87, -21],
      [
        [0, 32],
        [27, -5],
        [51, -18],
        [67, -41],
        [51, -36],
        [58, -52],
        [45, -48],
        [39, -69],
        [19, -60],
        [4, -28]
      ],
      2.5,
      { bend: (x, y) => Math.sin((x + y) * 0.14) * 5 }
    )
  )
  f.both((s) => {
    const x = s * 23
    const z = -s * 6
    f.add(iron, box([x, 7, z + 6], [10, 6, 15], 4))
    f.add(
      trim,
      spike(
        [
          [x, 8, z + 15],
          [x, 6, z + 22],
          [x, 7, z + 29]
        ],
        6
      )
    )
    f.add(
      iron,
      lathe(
        [x, 23, z],
        [
          [9, -14],
          [8, -4],
          [11, 14]
        ],
        {}
      )
    )
    f.add(trim, cone([x, 10, z + 9], [x, 35, z + 11], 1.4, 2.4))
    f.add(dim, cone([x, 36, z], [s * 14, 72, 0], 9.5, 11))
    f.add(iron, ellipsoid([x, 37, z + 8], [11, 10, 7]))
    f.add(
      trim,
      spike(
        [
          [x, 36, z + 13],
          [x + s * 8, 39, z + 10],
          [x + s * 14, 45, z + 5]
        ],
        3
      )
    )
    for (let i = 0; i < 3; i++) {
      const x = s * (24 - i * 2)
      const y = 53 + i * 9
      f.add(
        iron,
        plate(
          [x, y, 8],
          [
            [-12, 8],
            [10, 9],
            [14, -4],
            [1, -13],
            [-13, -6]
          ],
          3,
          { turn: { y: s * 28, x: -18 }, bend: (x) => -x * x * 0.024 }
        )
      )
      f.add(trim, cone([x - s * 8, y - 4, 14], [x + s * 10, y - 4, 5], 1.4, 1.4))
    }
  })
  f.add(
    velvet,
    robe(
      [0, 0, 4],
      [
        [19, 23],
        [14, 54],
        [19, 78]
      ],
      { flat: 0.75, folds: 6, deep: 2.8, ragged: 9 }
    )
  )
  f.add(iron, ellipsoid([0, 92, 0], [25, 32, 20]))
  f.add(iron, ellipsoid([0, 110, 5], [33, 21, 20]), 4)
  for (let y = 76; y <= 94; y += 8) f.add(trim, torus([0, y, 0], y === 76 ? 23 : 25, 2, { x: 90 }))
  f.both((s) => {
    // A raised collar and layered, lance-tipped pauldrons
    f.add(velvet, cone([0, 120, 0], [s * 29, 136, -12], 16, 9))
    f.add(
      trim,
      spike(
        [
          [s * 16, 121, 10],
          [s * 27, 131, 0],
          [s * 35, 148, -11]
        ],
        3.6
      )
    )
    for (let i = 0; i < 3; i++) {
      const x = s * (37 + i * 4)
      const y = 124 - i * 9
      const r = 21 - i * 2
      f.add(iron, ellipsoid([x, y, 0], [r, 12, r], { z: s * 19 }))
      f.add(
        trim,
        spike(
          [
            [x - s * 13, y - 5, r - 4],
            [x, y - 1, r],
            [x + s * r, y + 7, 9]
          ],
          3.2
        )
      )
    }
    for (let i = 0; i < 2; i++) {
      f.add(
        iron,
        spike(
          [
            [s * (36 + i * 12), 126 - i * 8, 1],
            [s * (49 + i * 12), 139 - i * 11, 0],
            [s * (54 + i * 16), 157 - i * 18, -6]
          ],
          9
        )
      )
    }
    f.add(iron, cone([s * 37, 111, 0], [s * 40, 85, 11], 13, 10))
    // Gauntlets close on the hilt, one above the other.
    const hand: V3 = [-7 + s * 2, 103 + s * 6, 36]
    const wrist: V3 = add(hand, [s * 11, 0, -6])
    f.add(dim, cone([s * 40, 85, 11], wrist, 11, 8))
    f.add(trim, cone(wrist, add(wrist, [s * 3, -1, -2]), 10, 12))
    f.add(iron, ellipsoid(hand, [10, 7, 8]))
    for (let i = -1; i <= 1; i++) f.add(dim, box(add(hand, [0, i * 3.5, 6]), [6, 1.55, 3], 1.3))
  })
  // Fluted great helm, a black slit behind the crown's nose guard
  f.add(
    iron,
    lathe(
      [0, 139, 6],
      [
        [8, -15],
        [16, -8],
        [17, 10],
        [12, 18],
        [2, 23]
      ],
      {}
    )
  )
  f.cut(pit, box([0, 141, 22], [16, 4, 7], 1))
  f.both((s) => {
    f.add(fire, ellipsoid([s * 7, 141, 16], [5, 1.8, 2], { z: s * 10 }))
    for (let i = 0; i < 3; i++)
      f.cut(pit, box([s * (4 + i * 3), 133, 21 - i], [0.8, 3, 3], 0.6, { z: s * 12 }))
    f.add(
      trim,
      spike(
        [
          [0, 146, 23],
          [s * 14, 149, 16],
          [s * 21, 168, 7]
        ],
        4
      )
    )
    f.add(
      iron,
      spike(
        [
          [s * 13, 145, 5],
          [s * 29, 157, 0],
          [s * 32, 170, -5],
          [s * 26, 182, -5]
        ],
        8
      )
    )
    f.add(trim, torus([s * 18, 149, 4], 7, 1.8, { z: -s * 45, x: 90 }))
  })
  f.add(
    trim,
    spike(
      [
        [0, 149, 21],
        [0, 136, 24],
        [0, 127, 20]
      ],
      3
    )
  )
  f.add(trim, prism([0, 146, 22], [0, 175, 12], 5))
  f.add(fire, ellipsoid([0, 152, 24], [2.3, 4, 2]))
  // Crossguard in the shape of outstretched wings
  const guard: V3 = [-8, 86, 36]
  sword(f, guard, [-8, 0, 36], 8, trim, steel)
  f.both((s) =>
    f.add(
      trim,
      spike(
        [add(guard, [s * 10, 0, 0]), add(guard, [s * 22, 5, 1]), add(guard, [s * 28, 17, 0])],
        4
      )
    )
  )
  f.add(trim, torus([-8, 86, 40], 7, 2))
  f.add(fire, ellipsoid([-8, 86, 41], [4, 6, 2]))
  f.add(fire, cone([-8, 74, 39], [-8, 19, 39], 1.25, 0.55))
  return {
    width: 183,
    height: 196,
    origin: [77, 9],
    figure: f,
    yaw: -22,
    pitch: 6,
    rim: [217, 132, 163]
  }
}

// ---- The last boss, in its five aspects ---------------------------------------------------

const void1: Material = { ramp: ramp(290, 0.1, { low: 0.05, high: 0.5 }), gloss: 0.6 }

export function omegaShell(): Scene {
  const f = new Figure()
  const shell: Material = {
    ...goldLeaf(0.4),
    bump: (x, y, z) => {
      const a = Math.atan2(z, x)
      return (
        Math.abs(Math.sin(a * 9 + y * 0.05)) * 2.4 +
        Math.abs(Math.sin(y * 0.16)) * 1.6 +
        noise(x * 0.3, y * 0.3, z * 0.3)
      )
    }
  }
  const plateGold = goldLeaf(0.55)
  const meat = flesh(330, 0.13)
  // A spiral of armor round one eye
  f.add(shell, ellipsoid([4, 96, -6], [66, 62, 58]))
  f.cut(void1, ellipsoid([-10, 92, 46], [38, 34, 34]), 3)
  f.add(meat, ellipsoid([-8, 92, 16], [35, 32, 26]))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    f.add(
      meat,
      tube(
        [
          [-9 + Math.cos(a) * 33, 92 + Math.sin(a) * 30, 30],
          [-9 + Math.cos(a) * 25, 92 + Math.sin(a) * 23, 41],
          [-9 + Math.cos(a) * 17, 92 + Math.sin(a) * 16, 42]
        ],
        (t) => 5 - t * 2.4
      ),
      3
    )
  }
  f.add(
    {
      ramp: ramp(75, 0.03, { low: 0.3, high: 0.99, dark: 10 }),
      gloss: 1.8,
      paint: (x, y, z) => (Math.abs(noise(x * 0.16, y * 0.16, z * 0.16) - 0.5) < 0.03 ? -0.2 : 0)
    },
    ellipsoid([-9, 92, 30], 19)
  )
  f.add(glow(30, 0.6), ellipsoid([-12, 91, 45.6], [10, 10, 4.4]))
  f.add(glow(75, 0.85), torus([-12, 91, 48.6], 6.6, 1.4, { y: 6 }))
  f.add(pit, ellipsoid([-12.6, 91, 50], [2.4, 7.4, 2]))
  // Lids of plate
  for (const a of [0.15, 0.75, 1.35, 1.95, 2.55, 3.1, 3.7, 4.3, 4.9, 5.5]) {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    f.add(
      plateGold,
      ellipsoid([-9 + c * 45, 92 + s * 41, 32], [15, 8, 8], { z: (a * 180) / Math.PI + 90 }),
      0.6
    )
    f.add(
      plateGold,
      spike(
        [
          [-9 + c * 46, 92 + s * 42, 36],
          [-9 + c * 58, 92 + s * 53, 50],
          [-9 + c * 62, 92 + s * 56, 66]
        ],
        6.4,
        5
      ),
      1
    )
  }
  // Great thorns
  for (const [x, y, z] of [
    [-0.6, 0.8, 0.1],
    [0, 1, -0.1],
    [0.62, 0.78, 0.1],
    [0.95, 0.35, 0.15],
    [0.98, -0.25, 0.2],
    [-0.98, 0.3, 0],
    [0.45, 0.62, 0.62],
    [0.78, 0.1, 0.62],
    [0.55, -0.5, 0.66],
    [-0.95, -0.35, 0]
  ] as const) {
    const u = unit([x, y, z])
    const from: V3 = [4 + u[0] * 62, 96 + u[1] * 58, -6 + u[2] * 54]
    f.add(plateGold, ellipsoid(from, 12), 2)
    f.add(bone, spike([from, add(from, mul(u, 18)), add(add(from, mul(u, 36)), [0, 7, 0])], 9, 5))
  }
  // Roots of arms that carry it
  for (const [i, x] of [-52, -26, 0, 28, 56].entries()) {
    const z = [18, 40, 46, 38, 14][i]
    f.add(
      void1,
      tube(
        [
          [x * 0.6, 48, z * 0.5],
          [x * 1.05, 34, z],
          [x * 1.1, 14, z + 8]
        ],
        (t) => 11 - t * 4
      ),
      4
    )
    fingers(f, void1, plateGold, [x * 1.1, 12, z + 8], [x * 0.012, -0.5, 1], [1, 0, 0], {
      reach: 17,
      thick: 3.6,
      curl: 6,
      claw: 9
    })
    f.add(plateGold, cone([x * 1.07, 27, z + 3], [x * 1.09, 20, z + 5], 9.4, 8.6))
  }
  return {
    width: 220,
    height: 212,
    origin: [106, 16],
    figure: f,
    yaw: -20,
    pitch: 6,
    rim: [255, 170, 120]
  }
}

export function omegaMirror(): Scene {
  const f = new Figure()
  const gown = cloth(265, 0.11, { low: 0.08, high: 0.74 })
  const under = cloth(215, 0.07, { low: 0.16, high: 0.94 })
  const porcelain: Material = { ramp: ramp(240, 0.02, { low: 0.24, high: 0.99 }), gloss: 1 }
  const frame = metal(240, 0.03, 0.55, { low: 0.16, high: 0.99 })
  f.add(
    gown,
    robe(
      [0, 0, -4],
      [
        [66, 1],
        [54, 16],
        [34, 50],
        [22, 84],
        [20, 116]
      ],
      { folds: 12, deep: 5, flat: 0.7 }
    )
  )
  f.cut(under, ellipsoid([-2, 34, 44], [24, 66, 30]), 2)
  f.add(
    under,
    robe(
      [-1, 0, 6],
      [
        [34, 1],
        [23, 34],
        [14, 70],
        [18, 110]
      ],
      { folds: 10, deep: 3.4, flat: 0.74 }
    )
  )
  for (const s of [-1, 1])
    f.add(
      gold,
      tube(
        [
          [s * 9, 112, 18],
          [s * 15, 76, 20],
          [s * 25, 36, 32],
          [s * 40, 4, 40]
        ],
        () => 1.8,
        8
      )
    )
  f.add(gold, ellipsoid([0, 88, 20], [7, 7, 3.4]))
  f.add(mirrorGlass, ellipsoid([0, 88, 22], [5, 5, 3]))
  // Its face is a mirror
  const oval = (c: V3, rx: number, ry: number, r: number, turn = 0) =>
    tube(
      Array.from({ length: 19 }, (_, i): V3 => {
        const a = (i / 18) * Math.PI * 2
        const [u, v] = [Math.cos(a) * rx, Math.sin(a) * ry]
        const t = (turn * Math.PI) / 180
        return [c[0] + u * Math.cos(t), c[1] + v, c[2] - u * Math.sin(t)]
      }),
      () => r,
      2
    )
  const glass = (c: V3, rx: number, ry: number, turn: number, crackFace = false) => {
    f.add(mirrorGlass, ellipsoid(c, [rx, ry, 2.6], { y: turn }))
    f.add(gold, oval(c, rx + 1, ry + 1, 2.8, turn))
    f.add(frame, oval(add(c, [0, 0, -2]), rx + 5, ry + 5, 2.4, turn))
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26
      const t = (turn * Math.PI) / 180
      const at = (k: number): V3 => [
        c[0] + Math.cos(a) * (rx + k) * Math.cos(t),
        c[1] + Math.sin(a) * (ry + k),
        c[2] - Math.cos(a) * (rx + k) * Math.sin(t) - 1
      ]
      f.add(gold, cone(at(5), at(crackFace ? 17 : 11), 2.6, 0.4))
    }
  }
  f.add(porcelain, cone([0, 112, 2], [0, 128, 2], 6, 5), 2)
  glass([0, 153, 8], 21, 27, 0, true)
  for (const s of [-1, 1]) {
    f.add(pit, ellipsoid([s * 8, 156, 11.4], [6, 3, 1.4], { z: s * 14 }))
    f.add(glow(25, 0.55), ellipsoid([s * 7.6, 156, 12.8], [3.4, 1.6, 1.2], { z: s * 14 }))
  }
  f.add(
    pit,
    tube(
      [
        [-9, 140, 11.6],
        [0, 136.6, 12],
        [9, 140, 11.6]
      ],
      () => 1.3
    )
  )
  f.add(
    gold,
    spike(
      [
        [0, 182, 8],
        [-7, 194, 8],
        [0, 208, 8]
      ],
      5
    )
  )
  f.add(
    gold,
    spike(
      [
        [0, 182, 8],
        [7, 194, 8],
        [0, 208, 8]
      ],
      5
    )
  )
  f.add(
    { ramp: ramp(20, 0.18, { low: 0.2, high: 0.97 }), gloss: 1.8 },
    ellipsoid([0, 190, 11], [4, 5.6, 3.4])
  )
  // Six arms, each with a mirror
  const arm = (a: V3, b: V3, c: V3, m: V3, rx: number, ry: number, turn: number) => {
    f.add(
      gown,
      tube([a, b], (t) => 9 - t * 1.6),
      3
    )
    f.add(porcelain, cone(b, c, 4.6, 3.4), 1)
    f.add(gold, ellipsoid(b, 5.4))
    f.add(porcelain, ellipsoid(c, 4))
    glass(m, rx, ry, turn)
  }
  arm([-17, 112, 4], [-42, 116, 16], [-58, 134, 24], [-68, 150, 28], 13, 17, -14)
  arm([17, 112, 4], [44, 118, 10], [62, 134, 16], [74, 150, 20], 13, 17, 14)
  arm([-17, 102, 6], [-42, 92, 24], [-60, 88, 40], [-72, 88, 46], 12, 15, -14)
  arm([17, 102, 6], [46, 92, 20], [64, 90, 34], [78, 92, 38], 12, 15, 14)
  arm([-15, 94, 8], [-32, 70, 32], [-44, 52, 50], [-54, 42, 56], 10, 13, -10)
  arm([15, 94, 8], [38, 70, 30], [52, 52, 48], [64, 42, 54], 10, 13, 10)
  return {
    width: 210,
    height: 220,
    origin: [100, 12],
    figure: f,
    yaw: -14,
    pitch: 5,
    rim: [130, 200, 255]
  }
}

export function omegaMist(): Scene {
  const f = new Figure()
  const vapor: Material = {
    ramp: ramp(290, 0.075, { low: 0.17, high: 0.95, light: 200 }),
    thin: 0.2,
    bump: (x, y, z) =>
      noise(x * 0.08, y * 0.08, z * 0.08) * 7 + noise(x * 0.2, y * 0.2, z * 0.2) * 2,
    paint: (x, y, z) => (noise(x * 0.05, y * 0.1, z * 0.05) - 0.5) * 0.4
  }
  const deep: Material = { ...vapor, ramp: ramp(275, 0.11, { low: 0.1, high: 0.78 }) }
  // A spiral of cloud that remembers having a body
  const swirl = (
    r: number,
    y0: number,
    y1: number,
    from: number,
    turns: number,
    thick: number,
    m: Material
  ) =>
    f.add(
      m,
      tube(
        Array.from({ length: 13 }, (_, i): V3 => {
          const t = i / 12
          const a = from + t * turns * Math.PI * 2
          const w = r * (1 - t * 0.62)
          return [Math.cos(a) * w, y0 + (y1 - y0) * t, Math.sin(a) * w * 0.66]
        }),
        (t) => thick * (0.4 + Math.sin(t * Math.PI) * 0.72),
        4
      ),
      2.5
    )
  swirl(78, 16, 84, 0.4, 1.2, 17, vapor)
  swirl(72, 14, 76, 2.5, 1.1, 16, deep)
  swirl(74, 20, 92, 4.6, 1.15, 16, vapor)
  f.add(deep, ellipsoid([0, 56, 0], [36, 42, 26]), 6)
  f.add(vapor, ellipsoid([0, 104, 0], [38, 28, 26]), 12)
  // Head with a mouth that never closes
  f.add(vapor, ellipsoid([-2, 146, 8], [28, 30, 26]), 9)
  f.add(
    vapor,
    tube(
      [
        [4, 170, 0],
        [16, 188, -10],
        [36, 194, -16],
        [50, 184, -14]
      ],
      (t) => 15 - t * 13,
      7
    ),
    8
  )
  f.add(
    vapor,
    tube(
      [
        [-14, 168, 0],
        [-22, 184, -6],
        [-16, 200, -8]
      ],
      (t) => 10 - t * 8.6
    ),
    7
  )
  f.both((s) => {
    f.add(vapor, ellipsoid([-3 + s * 11, 158, 26], [11, 4.6, 7], { z: s * -14 }), 4)
    f.cut(void1, ellipsoid([-3 + s * 11, 149, 33], [8, 9.6, 13], { z: s * -10 }), 2.4)
    f.add(glow(180, 0.9), ellipsoid([-3 + s * 10.6, 148, 24.6], [3.2, 4, 2.6]))
  })
  f.cut(void1, ellipsoid([-3, 127, 32], [8.6, 13, 14]), 3)
  f.add(vapor, ellipsoid([-3, 137, 34], [4, 5, 3.4]), 3)
  // Lost faces drifting in the cloud
  const face = (at: V3, r: number, tilt: number) => {
    f.add(vapor, ellipsoid(at, [r * 0.86, r, r * 0.7], { z: tilt }), 5)
    const t = (tilt * Math.PI) / 180
    const p = (x: number, y: number, z: number): V3 => [
      at[0] + (x * Math.cos(t) - y * Math.sin(t)) * r,
      at[1] + (x * Math.sin(t) + y * Math.cos(t)) * r,
      at[2] + z * r
    ]
    for (const s of [-1, 1])
      f.cut(void1, ellipsoid(p(s * 0.34, 0.18, 0.68), [r * 0.2, r * 0.26, r * 0.36]), 1)
    f.cut(void1, ellipsoid(p(0, -0.42, 0.66), [r * 0.2, r * 0.32, r * 0.36]), 1)
  }
  face([-44, 46, 38], 17, 16)
  face([34, 62, 40], 16, -14)
  face([-2, 28, 50], 15, 4)
  face([62, 30, 24], 14, -22)
  face([22, 100, 24], 11, -10)
  // Long arms of fog, with real bones inside
  const arm = (pts: V3[], aim: V3, side: V3) => {
    f.add(
      vapor,
      tube(pts, (t) => 15 - t * 9, 7),
      7
    )
    const c = pts[pts.length - 1]
    f.add(bone, ellipsoid(c, [5.6, 5, 5]), 1)
    fingers(f, bone, bone, c, aim, side, { reach: 19, thick: 2.2, curl: 7, claw: 8 })
  }
  arm(
    [
      [-32, 112, 6],
      [-62, 106, 18],
      [-76, 84, 38],
      [-72, 72, 56]
    ],
    [-0.1, -0.3, 1],
    [1, 0.1, 0]
  )
  arm(
    [
      [32, 112, 6],
      [66, 116, 14],
      [84, 100, 30],
      [84, 96, 48]
    ],
    [0, 0.3, 1],
    [1, 0, 0]
  )
  for (const [x, y, z, r] of [
    [-70, 134, 10, 4],
    [78, 146, 4, 4.6],
    [-54, 168, 4, 3.4],
    [60, 172, -4, 3],
    [-84, 40, 20, 3.6]
  ] as const)
    f.add(glow(185, 0.8), ellipsoid([x, y, z], r))
  return {
    width: 216,
    height: 212,
    origin: [104, 8],
    figure: f,
    yaw: -18,
    pitch: 6,
    rim: [140, 235, 240]
  }
}

export function omegaRoot(): Scene {
  const f = new Figure()
  const bark = strands(20, 0.05, { low: 0.08, high: 0.76 }, { width: 2.2, long: 13, depth: 4.6 })
  const vein: Material = {
    ...bark,
    over: {
      ramp: ramp(20, 0.19, { low: 0.3, high: 0.9 }),
      where: (x, y, z) => 0.022 - Math.abs(noise(x * 0.09, y * 0.05, z * 0.09) - 0.5)
    }
  }
  const fruit: Material = { ramp: ramp(15, 0.19, { low: 0.16, high: 0.95 }), gloss: 1.8 }
  const meat = flesh(5, 0.15)
  f.add(
    vein,
    tube(
      [
        [0, 20, 0],
        [3, 54, 0],
        [-3, 92, 0],
        [2, 126, -4]
      ],
      (t) => 38 - Math.sin(t * 2.6) * 11,
      8
    )
  )
  // Roots that grip the floor
  for (let i = 0; i < 11; i++) {
    const a = -0.35 + (i / 10) * (Math.PI + 0.7)
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const w = Math.sin(i * 5.1)
    f.add(
      bark,
      tube(
        [
          [c * 20, 44, s * 18],
          [c * 44, 28 + w * 5, s * 34],
          [c * 62 + w * 5, 8, s * 44],
          [c * 86, 5 + Math.max(0, w) * 9, s * 50 + w * 8]
        ],
        (t) => 13 - t * 11.6,
        7
      ),
      6
    )
  }
  f.cut(void1, box([0, -40, 0], [80, 41, 80]))
  // A split chest: ribs of wood round a beating heart
  f.cut(void1, ellipsoid([-2, 62, 34], [19, 25, 21]), 3)
  f.add(meat, ellipsoid([-2, 63, 18], [13, 15, 11]))
  f.add(glow(25, 0.62), ellipsoid([-4, 63, 28], [6, 8, 3]))
  for (const [x, y] of [
    [-10, 74],
    [6, 77],
    [8, 52],
    [-11, 50]
  ] as const)
    f.add(
      meat,
      tube(
        [
          [-2, 63, 20],
          [x, y, 24],
          [x * 2.1, y + (y - 63) * 0.7, 20]
        ],
        (t) => 3.6 - t * 1.6
      ),
      2
    )
  f.both((s) => {
    for (const y of [48, 60, 72, 84])
      f.add(
        bark,
        spike(
          [
            [-2 + s * 23, y + 4, 18],
            [-2 + s * 18, y + 2, 34],
            [-2 + s * 5, y - 3, 39]
          ],
          4.4,
          6
        ),
        2
      )
  })
  // Face
  f.both((s) => {
    f.add(bark, ellipsoid([-2 + s * 13, 121, 22], [14, 5.4, 9], { z: s * 26 }), 4)
    f.cut(void1, ellipsoid([-2 + s * 12, 111, 29], [8.6, 5.6, 11], { z: s * 20 }), 1.6)
    f.add(glow(80, 0.88), ellipsoid([-2 + s * 11.6, 110.6, 21.6], [4, 2.8, 2.4], { z: s * 18 }))
    f.add(
      bark,
      spike(
        [
          [-2 + s * 20, 124, 8],
          [s * 40, 138, 6],
          [s * 44, 160, 14]
        ],
        9,
        6
      ),
      4
    )
  })
  f.add(
    bark,
    tube(
      [
        [-2, 113, 27],
        [-4, 102, 37],
        [-3, 97, 33]
      ],
      (t) => 5 + t * 1.8
    ),
    3
  )
  f.cut(
    void1,
    tube(
      [
        [-23, 98, 18],
        [-10, 90, 30],
        [6, 90, 30],
        [19, 98, 18]
      ],
      (t) => 2 + Math.sin(t * Math.PI) * 5
    ),
    1.6
  )
  for (let i = 0; i < 7; i++) {
    const x = -18 + i * 5.4
    const z = 31 - Math.abs(i - 3) * 2.4
    f.add(
      bone,
      cone(
        [x, 97 + Math.abs(i - 3), z],
        [x + 0.6, 90 - (i % 2) * 3 + Math.abs(i - 3), z + 1],
        2.4,
        0.4
      )
    )
    f.add(
      bone,
      cone([x + 2.4, 82 + Math.abs(i - 3), z - 1], [x + 2.4, 88 + Math.abs(i - 3), z], 2.2, 0.4)
    )
  }
  // Boughs with eyes for fruit
  const bough = (pts: V3[], w: number) => {
    f.add(
      bark,
      tube(pts, (t) => w - t * (w - 2.4), 7),
      5
    )
    const end = pts[pts.length - 1]
    f.add(bark, ellipsoid(add(end, [0, 1, 0]), [6, 4, 6]), 2)
    f.add(fruit, ellipsoid(add(end, [0, -8, 2]), 9.6))
    f.add(
      { ramp: ramp(80, 0.05, { low: 0.3, high: 0.99 }), gloss: 1.6 },
      ellipsoid(add(end, [-3, -8, 9]), [5.6, 4.6, 3.6])
    )
    f.add(pit, ellipsoid(add(end, [-3.8, -8, 12.4]), [1.4, 3.6, 1]))
    const mid = pts[1]
    for (const [dx, dy] of [
      [-12, 13],
      [10, 16],
      [14, 4]
    ] as const)
      f.add(
        bark,
        spike([mid, add(mid, [dx * 0.6, dy * 0.7, 3]), add(mid, [dx, dy + 5, 5])], 3.2, 4),
        2
      )
  }
  bough(
    [
      [-16, 126, 0],
      [-38, 152, 4],
      [-62, 166, 10],
      [-80, 154, 16]
    ],
    12
  )
  bough(
    [
      [-6, 132, 0],
      [-16, 166, 0],
      [-34, 190, 4],
      [-48, 190, 10]
    ],
    11
  )
  bough(
    [
      [6, 132, -4],
      [10, 170, -6],
      [2, 196, 0],
      [8, 206, 8]
    ],
    11
  )
  bough(
    [
      [12, 130, -2],
      [38, 164, 0],
      [58, 184, 4],
      [66, 178, 12]
    ],
    11
  )
  bough(
    [
      [18, 122, 0],
      [54, 142, 6],
      [80, 146, 12],
      [96, 128, 20]
    ],
    12
  )
  // Two grasping limbs
  for (const s of [-1, 1]) {
    f.add(
      bark,
      tube(
        [
          [s * 30, 98, 6],
          [s * 58, 104, 16],
          [s * 74, 84, 34],
          [s * 66, 68, 50]
        ],
        (t) => 12 - t * 6.6,
        7
      ),
      5
    )
    fingers(f, bark, bark, [s * 66, 66, 52], [s * -0.1, -0.5, 0.9], [1, 0, 0], {
      reach: 20,
      thick: 3.2,
      curl: 7,
      claw: 10
    })
  }
  return {
    width: 226,
    height: 226,
    origin: [106, 14],
    figure: f,
    yaw: -18,
    pitch: 7,
    rim: [255, 120, 110]
  }
}

export function omega(): Scene {
  const f = new Figure()
  const regal = cloth(15, 0.15, { low: 0.08, high: 0.76 })
  const night = cloth(285, 0.11, { low: 0.07, high: 0.66 })
  const violet: Material = { ramp: ramp(300, 0.1, { low: 0.13, high: 0.9, dark: 280 }), gloss: 0.4 }
  const porcelain: Material = {
    ramp: ramp(80, 0.03, { low: 0.3, high: 0.995, dark: 320 }),
    gloss: 0.8
  }
  const gem: Material = { ramp: ramp(20, 0.19, { low: 0.2, high: 0.97 }), gloss: 1.8 }
  // Halo: a wheel of blades and hours
  const hub: V3 = [0, 140, -26]
  f.add(gold, torus(hub, 54, 3.4))
  f.add(gold, torus(hub, 45, 1.6))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13
    const at = (r: number, z = 0): V3 => [
      hub[0] + Math.cos(a) * r,
      hub[1] + Math.sin(a) * r,
      hub[2] + z
    ]
    if (i % 2) f.add(gold, spike([at(54), at(66), at(78)], 5, 3))
    else {
      f.add(steel, cone(at(54), at(90), 4.4, 0.5))
      f.add(gem, ellipsoid(at(54, 4), 3.4))
    }
    f.add(gold, cone(at(45), at(54), 1.4, 1.4))
  }
  // Robes that fill the hall
  f.add(
    night,
    robe(
      [0, 0, -8],
      [
        [80, 1],
        [66, 15],
        [42, 48],
        [27, 84],
        [26, 118]
      ],
      { folds: 13, deep: 5.4, flat: 0.68 }
    )
  )
  f.cut(regal, ellipsoid([-2, 34, 48], [30, 72, 32]), 2)
  f.add(
    regal,
    robe(
      [-1, 0, 4],
      [
        [42, 1],
        [30, 32],
        [18, 70],
        [22, 112]
      ],
      { folds: 10, deep: 3.8, flat: 0.72 }
    )
  )
  for (const s of [-1, 1]) {
    f.add(
      gold,
      tube(
        [
          [s * 11, 116, 20],
          [s * 18, 80, 22],
          [s * 30, 38, 36],
          [s * 48, 4, 46]
        ],
        () => 2.4,
        8
      )
    )
  }
  const sash = cloth(80, 0.1, { low: 0.16, high: 0.9 })
  f.add(
    sash,
    plate(
      [-1, 40, 36],
      [
        [-7, 34],
        [7, 34],
        [11, -26],
        [0, -36],
        [-11, -26]
      ],
      1.6,
      { turn: { x: -14 }, bend: (x) => -x * x * 0.03 }
    )
  )
  for (const y of [18, 32, 46])
    f.add(gem, prism([-1, y - 5, 48 - y * 0.24], [-1, y + 5, 45.6 - y * 0.24], 3.2))
  f.add(
    gold,
    lathe(
      [0, 74, 2],
      [
        [20, -4],
        [20.6, 4]
      ],
      { flat: 0.8 }
    )
  )
  skull(f, [0, 74, 19], 8, glow(25, 0.6), gold)
  // Chest plate with an eye
  f.add(gold, ellipsoid([0, 104, 9], [24, 20, 15]), 2)
  f.both((s) => f.add(gold, ellipsoid([s * 10, 107, 18], [11, 9, 7]), 2))
  f.add(porcelain, ellipsoid([0, 101, 23], [9, 6, 5]))
  f.add(glow(300, 0.7), ellipsoid([-1, 101, 27], [4, 4, 2]))
  f.add(pit, ellipsoid([-1.2, 101, 28.8], [1.2, 3.6, 1]))
  f.both((s) => {
    f.add(gold, ellipsoid([s * 28, 119, 2], [16, 11, 15], { z: s * -18 }))
    f.add(
      gold,
      spike(
        [
          [s * 30, 125, 2],
          [s * 42, 138, 0],
          [s * 46, 156, 2]
        ],
        7.4,
        6
      )
    )
    f.add(
      gold,
      spike(
        [
          [s * 36, 119, 6],
          [s * 51, 125, 6],
          [s * 60, 137, 8]
        ],
        5.4,
        6
      )
    )
    f.add(gem, ellipsoid([s * 28, 119, 16], 4))
  })
  // Eight arms
  const arm = (a: V3, b: V3, c: V3) => {
    limb(f, violet, [a, b, c], [8.4, 6.4, 4.4], 0.14)
    f.add(
      gold,
      cone(
        add(b, mul([c[0] - b[0], c[1] - b[1], c[2] - b[2]], 0.6)),
        add(b, mul([c[0] - b[0], c[1] - b[1], c[2] - b[2]], 0.86)),
        6.4,
        5.8
      )
    )
    f.add(
      gold,
      torus([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], 8.4, 1.4, {
        y: 70 * Math.sign(b[0]),
        z: 20
      })
    )
    f.add(violet, ellipsoid(c, 5), 2)
  }
  const hold = (c: V3, up: number, m: Material, h: number) => {
    fingers(f, violet, bone, c, [Math.sign(c[0]) * 0.2, up, 0.6], [1, 0, 0], {
      reach: 10,
      thick: 1.9,
      curl: -3,
      claw: 5
    })
    const o = add(c, [Math.sign(c[0]) * 3, up * 17, 11])
    f.add(m, ellipsoid(o, 7.4))
    for (let i = 0; i < 5; i++)
      f.add(
        glow(h, 0.7),
        spike(
          [
            add(o, [i * 2.4 - 5, 3, 0]),
            add(o, [i * 3 - 5, 11, -1]),
            add(o, [i * 3.4 - 4, 17 + (i % 2) * 5, -2])
          ],
          2.8,
          3
        ),
        0.8
      )
  }
  arm([-28, 116, 6], [-54, 128, 12], [-62, 154, 24])
  arm([28, 116, 6], [56, 128, 8], [66, 154, 18])
  sword(f, [-62, 164, 27], [-80, 214, 22], 6)
  sword(f, [66, 164, 21], [88, 214, 14], 6)
  arm([-28, 110, 8], [-60, 104, 22], [-82, 116, 36])
  hold([-82, 116, 36], 0.8, glow(40, 0.7), 60)
  arm([28, 110, 8], [62, 104, 16], [86, 116, 28])
  hold([86, 116, 28], 0.8, glow(225, 0.72), 215)
  arm([-26, 104, 10], [-54, 82, 30], [-76, 72, 48])
  hold([-76, 72, 48], 0.8, glow(145, 0.7), 140)
  arm([26, 104, 10], [58, 82, 26], [82, 74, 42])
  hold([82, 74, 42], 0.8, glow(95, 0.8), 95)
  // Hands joined in a sign before the chest
  arm([-22, 100, 12], [-32, 78, 32], [-7, 88, 44])
  arm([22, 100, 12], [32, 78, 32], [6, 88, 44])
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      f.add(
        violet,
        tube(
          [
            [s * 5, 90, 46 + i * 2.6],
            [s * 3, 98, 47 + i * 2.6],
            [s * 0.8, 105 - i * 1.6, 47 + i * 2.4]
          ],
          (t) => 2.2 - t * 0.8
        ),
        0.8
      )
  // The mask, larger than life
  f.add(violet, cone([0, 112, 4], [0, 128, 5], 8, 7), 2)
  f.swell([0, 122, 4], 1.32, (head) => {
    head.add(porcelain, ellipsoid([0, 143, 8], [16, 20, 16]))
    head.add(porcelain, ellipsoid([0, 131, 14], [10, 8, 10]), 4)
    head.both((s) => {
      head.add(porcelain, ellipsoid([s * 7, 150, 20], [8, 2.8, 4.4], { z: s * 20 }), 1.6)
      head.cut(pit, ellipsoid([s * 7, 144.6, 25], [5.6, 3, 7], { z: s * 16 }), 0.8)
      head.add(glow(25, 0.58), ellipsoid([s * 6.8, 144.4, 20.6], [3.4, 1.9, 2], { z: s * 16 }))
      head.add(
        gem,
        tube(
          [
            [s * 7, 140, 22.6],
            [s * 8, 133, 20.6],
            [s * 6.4, 126, 18.6]
          ],
          (t) => 1.6 - t * 0.8
        )
      )
    })
    head.add(porcelain, cone([0, 146, 23], [0, 138, 26.4], 1.8, 2.8), 1.4)
    head.cut(gum, ellipsoid([0, 130.4, 25], [7.4, 3.6, 6]), 0.8)
    for (let i = -2; i <= 2; i++) {
      head.add(
        bone,
        cone(
          [i * 2.7, 133.6, 23.4 - Math.abs(i) * 0.6],
          [i * 2.7, 130.4 - (Math.abs(i) === 2 ? 2.6 : 0), 24 - Math.abs(i) * 0.6],
          1.3,
          0.5
        )
      )
      head.add(
        bone,
        cone(
          [i * 2.7, 126.8, 22.6 - Math.abs(i) * 0.6],
          [i * 2.7, 129.6, 23.4 - Math.abs(i) * 0.6],
          1.2,
          0.5
        )
      )
    }
    head.add(gem, prism([0, 152, 23], [0, 163, 21], 3.4))
    crown(head, gold, gem, [0, 156, 6], 17.4, 22, 11)
    head.add(
      gold,
      spike(
        [
          [0, 160, 18],
          [0, 180, 24],
          [0, 202, 18]
        ],
        6
      )
    )
    for (const s of [-1, 1])
      head.add(
        strands(300, 0.05, { low: 0.08, high: 0.6 }, { width: 1.1, long: 9 }),
        tube(
          [
            [s * 13, 154, 2],
            [s * 24, 136, 2],
            [s * 26, 108, 14],
            [s * 34, 84, 18]
          ],
          (t) => 6 - t * 5,
          7
        ),
        2
      )
  })
  return {
    width: 236,
    height: 256,
    origin: [112, 14],
    figure: f,
    yaw: -14,
    pitch: 6,
    rim: [210, 130, 255]
  }
}

export const fiends: Record<string, () => Scene> = {
  armor,
  scarecrow,
  automaton,
  ghost,
  golem,
  king,
  mask,
  dullahan,
  treant,
  mirror,
  colossus,
  guide,
  lich,
  castle,
  castellan,
  'omega-shell': omegaShell,
  'omega-mirror': omegaMirror,
  'omega-mist': omegaMist,
  'omega-root': omegaRoot,
  omega
}
