import { prism } from './beasts.ts'
import { bone, cloth, glow, goldLeaf, metal, pit, robe, spike, strands } from './kit.ts'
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

function orrery(): Scene {
  const f = new Figure()
  const gold = goldLeaf()
  const brass = metal(53, 0.104)
  const lapis = metal(268, 0.142)
  const sky: Material = {
    ...lapis,
    over: {
      ramp: ramp(195, 0.117),
      where: (x, y, z) => Math.cos(y * 0.4 + Math.sin(z * 0.21) * 1.4 + x * 0.18) - 0.35
    }
  }
  const center: V3 = [0, 99, 0]
  f.add(gold, cone([0, 9, 0], [0, 189, 0], 3, 3))
  for (const y of [12, 186]) f.add(brass, ellipsoid([0, y, 0], 9))
  f.add(sky, ellipsoid(center, 38))
  f.add(gold, torus([0, 99, 31], 24, 4))
  f.add(pit, ellipsoid([0, 99, 35], [23, 23, 7]))
  f.add(glow(67, 0.89), ellipsoid([0, 99, 41], [16, 16, 4]))
  f.add(lapis, ellipsoid([0, 99, 44], [12, 12, 4]))
  // Each little planet travels on a different tilted plane.
  for (const [r, tilt, phase, hue] of [
    [54, -32, 0.6, 347],
    [69, 48, 2.76, 168],
    [86, -64, 3.89, 280]
  ]) {
    const t = (tilt * Math.PI) / 180
    f.add(gold, torus(center, r, 2, { y: tilt }))
    const orbit = (a: number): V3 => [
      r * Math.cos(a) * Math.cos(t),
      99 + r * Math.sin(a),
      -r * Math.cos(a) * Math.sin(t)
    ]
    const at = orbit(phase)
    f.add(metal(hue, 0.157, 0.25), ellipsoid(at, 12))
    f.add(brass, torus(at, 15, 1.4, { x: 72, y: 24 }))
    for (let i = 0; i < 6; i++) f.add(glow(hue, 0.73), ellipsoid(orbit(phase + 1.047 * i), 2.7))
  }
  f.add(brass, torus(center, 89, 3, { x: 70, y: -26 }))
  return { figure: f, width: 210, height: 206, yaw: -23, pitch: 8, rim: [114, 162, 255] }
}

function comet(): Scene {
  const f = new Figure()
  const silk: Material = { ...metal(298, 0.13, 0.34, { low: 0.22, high: 0.95 }), thin: 0.55 }
  const tail: Material = { ...strands(242, 0.13), thin: 0.64 }
  const pearl = glow(187, 0.84)
  const crown: Material = {
    ...silk,
    over: {
      ramp: ramp(189, 0.1),
      where: (x, y, z) =>
        Math.cos(Math.atan2(x, z) * 9 + y * 0.023) + Math.cos(y * 0.25) * 0.15 - 0.79
    }
  }
  // Trailing tentacles billow away from the leading bell.
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628
    const x = Math.cos(a) * 38
    const z = Math.sin(a) * 37
    const h = 22 + 21 * Math.cos(i * 2.1)
    f.add(
      i % 2 ? silk : tail,
      spike(
        [
          [x, 127, z],
          [x - 7, 91, z],
          [x + 17, 62 + h * 0.42, z - 24],
          [x + 11, 33 + h * 0.46, z - 50],
          [x + 24, h, z - 72]
        ],
        i % 2 ? 5 : 7
      )
    )
    f.add(pearl, ellipsoid([x + 24, h, z - 72], 3.2))
  }
  f.add(silk, ellipsoid([0, 114, 1], [35, 29, 35]))
  f.add(
    crown,
    lathe(
      [0, 118, 0],
      [
        [57, 0],
        [55, 11],
        [42, 33],
        [24, 44],
        [0, 50]
      ]
    )
  )
  f.add(tail, torus([0, 119, 0], 55, 5, { x: 90 }))
  for (let i = 0; i < 14; i++) {
    const a = i * 0.449
    const x = Math.cos(a) * 51
    const z = Math.sin(a) * 51
    f.add(silk, ellipsoid([x, 115, z], 10))
    f.add(pearl, ellipsoid([x, 106, z], 4))
  }
  f.both((s) => {
    f.add(pit, ellipsoid([s * 13, 102, 30], [11, 9, 5]))
    f.add(pearl, ellipsoid([s * 13, 102, 33], [7, 7, 4]))
    for (const i of [0, 1, 2]) {
      const x = s * (55 + i * 10)
      const at: V3 = [x, 138 + i * 17, -40 - i * 11]
      f.add(pearl, ellipsoid(at, [2, 7, 2]))
      f.add(pearl, ellipsoid(at, [5, 2, 2]))
    }
  })
  return { figure: f, width: 214, height: 199, yaw: -34, pitch: 6, rim: [255, 129, 255] }
}

function hourglass(): Scene {
  const f = new Figure()
  const gold = goldLeaf(0.43)
  const edge = metal(262, 0.045, 0.58)
  const dark = metal(285, 0.055, 0.36, { high: 0.53 })
  const sand = { ...strands(84, 0.152), thin: 0.46 }
  for (const y of [13, 157]) {
    f.add(
      dark,
      lathe(
        [0, y, 0],
        [
          [53, -8],
          [54, 0],
          [52, 7]
        ]
      )
    )
    f.add(gold, torus([0, y, 0], 53, 3, { x: 90 }))
    for (let i = 0; i < 14; i++) {
      const x = 53 * Math.cos(i * 0.449)
      const z = 53 * Math.sin(i * 0.449)
      f.add(edge, ellipsoid([x, y, z], 5))
    }
  }
  f.add(
    sand,
    lathe(
      [0, 26, 0],
      [
        [36, 0],
        [29, 12],
        [2, 30],
        [2, 62],
        [27, 95],
        [27, 96]
      ]
    )
  )
  f.both((s) => {
    f.add(gold, cone([s * 44, 20, 0], [s * 44, 153, 0], 4, 4))
    for (const y of [26, 65, 106, 145]) f.add(edge, ellipsoid([s * 44, y, 0], 7))
    f.add(
      edge,
      tube(
        [
          [s * 30, 21, 0],
          [s * 33, 36, 0],
          [s * 7, 85, 0],
          [s * 33, 134, 0],
          [s * 29, 149, 0]
        ],
        () => 3
      )
    )
    // Escapement wings, with a crystal at each joint.
    f.add(gold, cone([s * 45, 86, 0], [s * 67, 121, -7], 7, 5))
    for (let i = 0; i < 4; i++) {
      const p: V3 = [s * (69 - i * 5), 118 - i * 9, -7]
      f.add(gold, ellipsoid(p, 7))
      f.add(edge, prism(p, [s * (100 - i * 2), 154 - i * 31, -20], 7))
    }
  })
  f.add(gold, torus([0, 86, 36], 27, 4))
  f.add(dark, ellipsoid([0, 86, 34], [28, 28, 5]))
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    f.add(bone, box([21 * Math.cos(a), 86 + 21 * Math.sin(a), 39], [3, 1, 1], 0.5, { z: i * 30 }))
  }
  f.add(glow(72, 0.83), cone([0, 86, 42], [13, 99, 42], 2, 1))
  f.add(glow(72, 0.83), cone([0, 86, 42], [-8, 92, 42], 2, 1))
  f.add(gold, ellipsoid([0, 86, 43], 4))
  f.add(gold, torus([0, 174, 0], 15, 4))
  return { figure: f, width: 224, height: 206, yaw: -14, pitch: 7, rim: [166, 174, 242] }
}

function eclipse(): Scene {
  const f = new Figure()
  const iron = metal(298, 0.043, 0.55, { high: 0.46, low: 0.09 })
  const flare: Material = { ...metal(25, 0.19, 0.23), thin: 0.68 }
  const sun = glow(49, 0.8)
  const at: V3 = [0, 110, 0]
  f.add(flare, ellipsoid(at, 65))
  f.add(sun, torus([0, 110, 7], 63, 4))
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    const ray = (r: number, t: number, z: number): V3 => [
      r * Math.cos(a + t),
      110 + r * Math.sin(a + t),
      z
    ]
    f.add(flare, spike([ray(61, 0, 0), ray(78, 0.08, 0), ray(i % 2 ? 108 : 89, 0.02, -9)], 10))
    if (i % 2) f.add(sun, spike([ray(61, 0, 7), ray(78, 0.08, 6), ray(98, 0.04, 1)], 5))
  }
  f.add(iron, ellipsoid([6, 116, 30], [60, 60, 34]))
  f.add(pit, ellipsoid([6, 112, 57], [48, 19, 11]))
  f.add(sun, ellipsoid([6, 111, 65], [39, 11, 5]))
  f.add(iron, ellipsoid([7, 111, 68], [9, 16, 5]))
  f.add(glow(17, 0.74), ellipsoid([7, 111, 72], [3, 8, 2]))
  f.both((s) => {
    f.add(iron, cone([6 + s * 3, 131, 67], [6 + s * 41, 146, 45], 9, 11), 3)
    for (let i = 0; i < 3; i++) {
      const x = 6 + s * (13 + i * 11)
      f.add(flare, cone([x, 99 + i * 2, 63 - i * 3], [x + s * 2, 72 + i * 8, 60 - i * 3], 3, 0.4))
    }
  })
  return { figure: f, width: 226, height: 228, yaw: -14, pitch: 3, rim: [230, 64, 32] }
}

function seraph(): Scene {
  const f = new Figure()
  const ivory = { ...strands(88, 0.035, { low: 0.28, high: 0.99 }), thin: 0.2 }
  const lapis = cloth(275, 0.115)
  const gold = goldLeaf()
  const light = glow(181)
  f.add(
    lapis,
    robe(
      [0, 4, 0],
      [
        [39, 0],
        [17, 72],
        [15, 87],
        [25, 112]
      ],
      { deep: 4, ragged: 13 }
    )
  )
  f.add(
    ivory,
    plate(
      [0, 0, 0],
      [
        [0, 2],
        [17, 23],
        [8, 82],
        [0, 89],
        [-8, 82],
        [-17, 23]
      ],
      3,
      { bend: (_, y) => 30 - y * 0.19 }
    )
  )
  f.add(gold, torus([0, 86, 1], 17, 4, { x: 90 }))
  f.add(gold, ellipsoid([0, 111, 1], [25, 25, 18]))
  f.add(light, ellipsoid([0, 108, 17], [6, 9, 4]))
  f.add(gold, torus([0, 151, -7], 41, 3))
  f.add(lapis, ellipsoid([0, 145, 0], [23, 27, 20]))
  f.add(bone, ellipsoid([0, 143, 13], [15, 19, 13]))
  f.add(pit, ellipsoid([0, 143, 24], [12, 5, 4]))
  f.add(light, ellipsoid([0, 143, 28], [7, 2, 1]))
  f.add(gold, prism([0, 154, 17], [0, 198, 30], 7))
  f.both((s) => {
    // Three wings per shoulder with different pitches.
    for (const [x, y, u, v, angle] of [
      [24, 127, 89, 201, 30],
      [22, 112, 119, 118, 14],
      [17, 98, 82, 22, -17]
    ]) {
      f.add(gold, cone([s * x, y, -8], [s * (x + 19), y + angle, -11], 9, 6))
      for (let i = 0; i < 5; i++) {
        const endX = u + i * (angle > 18 ? 6 : -5)
        const endY = v - i * (angle < 0 ? 4 : 9)
        const start: V3 = [s * (x + 19 - i * 4), y + angle - i * 4, -12]
        f.add(
          ivory,
          spike(
            [start, [s * (endX * 0.56 + 19), endY * 0.46 + y * 0.54, -14], [s * endX, endY, -17]],
            10
          )
        )
        f.add(gold, ellipsoid(start, 6))
      }
    }
    f.add(
      gold,
      spike(
        [
          [s * 9, 152, 19],
          [s * 20, 165, 15],
          [s * 23, 181, 2]
        ],
        6
      )
    )
    f.add(gold, ellipsoid([s * 14, 127, 15], 5))
    f.add(lapis, cone([s * 19, 116, 6], [s * 36, 80, 8], 8, 12))
    f.add(gold, cone([s * 36, 80, 8], [s * 11, 99, 29], 6, 4))
    f.add(ivory, ellipsoid([s * 9, 100, 30], 6))
  })
  f.add(light, prism([0, 79, 34], [0, 132, 34], 5))
  f.add(gold, torus([0, 106, 34], 14, 3))
  return { figure: f, width: 252, height: 215, yaw: -14, pitch: 5, rim: [137, 227, 251] }
}

export const heavens: Record<string, () => Scene> = { orrery, comet, hourglass, eclipse, seraph }
