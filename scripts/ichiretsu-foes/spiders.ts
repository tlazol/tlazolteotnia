import { bone, glow, goldLeaf, metal, scales, spike, strands } from './kit.ts'
import {
  add,
  cone,
  ellipsoid,
  Figure,
  lerp,
  type Material,
  ramp,
  type Scene,
  torus,
  tube,
  type V3
} from './sculpt.ts'

// The three spiders carry a clock, a sun and a crescent moon on their backs.
function clock(f: Figure, gold: Material) {
  const ivory: Material = { ramp: ramp(88, 0.05, { low: 0.3, high: 0.99 }), gloss: 0.8 }
  const ink: Material = { ramp: ramp(290, 0.04, { low: 0.08, high: 0.5 }) }
  const dial: V3 = [22, 62, 15]
  const face = { x: -16, y: 4 }
  f.add(gold, torus(dial, 19, 3.2, face))
  f.add(ivory, ellipsoid(dial, [18.4, 18.4, 3.6], face))
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    f.add(
      i % 3 ? ink : gold,
      ellipsoid(
        [22 + Math.cos(a) * 14.4, 62 + Math.sin(a) * 14, 17.4 - Math.sin(a) * 4],
        i % 3 ? 1.4 : 2.1
      )
    )
  }
  f.add(ink, cone([22, 62, 19.5], [24, 73, 16.5], 1.7, 1))
  f.add(ink, cone([22, 62, 19.5], [14, 58, 21], 1.9, 1.2))
  f.add(gold, ellipsoid([22, 62, 20], 2.4))
  f.add(
    gold,
    tube(
      [
        [20, 81, 8],
        [23, 88, 6],
        [29, 86, 4]
      ],
      () => 2.2
    )
  )
}

function sun(f: Figure, gold: Material) {
  const dial: V3 = [24, 65, 16]
  const face = { x: -16, y: 8 }
  // A fiery wheel with four long rays and eight short ones.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const onRay = (r: number): V3 =>
      add(dial, [r * Math.cos(a), r * Math.sin(a), -r * Math.sin(a) * 0.32])
    f.add(gold, cone(onRay(13), onRay(i % 3 ? 25 : 33), 4.4, 0.35))
  }
  f.add(gold, torus(dial, 14, 3.2, face))
  f.add(glow(60, 0.55), ellipsoid(dial, [13, 13, 6.5], face))
  f.add(glow(92, 0.86), ellipsoid([25, 66, 21], [9, 9, 3], face))
}

function moon(f: Figure, silver: Material) {
  const face = { x: -16, y: 8 }
  const dial: V3 = [22, 68, 15]
  const star = glow(92, 0.9)
  const light = glow(203, 0.82, 0.09)
  f.add(silver, torus(dial, 23, 2, face))
  f.add(metal(275, 0.085, 0.3, { high: 0.57 }), ellipsoid(dial, [22, 22, 5], face))
  f.add(
    light,
    tube(
      [
        [26, 86, 15],
        [13, 79, 17],
        [10, 66, 20],
        [18, 55, 24],
        [32, 54, 24],
        [39, 61, 22]
      ],
      (t) => 0.4 + Math.sin(Math.PI * t) * 6
    )
  )
  const center: V3 = [29, 73, 19]
  for (const tip of [
    [-7, 0, 0],
    [7, 0, 0],
    [0, 10, -3],
    [0, -10, 3]
  ] as const) {
    f.add(star, cone(center, add(center, tip), 3, 0.35))
  }
}

function spider(time: 'morning' | 'noon' | 'night'): Scene {
  const f = new Figure()
  const noon = time === 'noon'
  const night = time === 'night'
  const hue = { morning: 300, noon: 35, night: 256 }[time]
  const shell = scales(hue, noon ? 0.15 : 0.09, 9, { low: 0.1, high: 0.86 })
  const legs = strands(
    hue + 10,
    noon ? 0.11 : 0.05,
    { low: 0.1, high: 0.84 },
    { width: 1.2, long: 3, along: 'x' }
  )
  const trim = night ? metal(218, 0.07) : goldLeaf()
  const light = glow(night ? 182 : noon ? 102 : 25, time === 'morning' ? 0.6 : 0.8)
  const fang = time === 'morning' ? bone : metal(night ? 182 : 94, 0.16, 0.6, { low: 0.33 })

  if (night) {
    f.add(shell, ellipsoid([26, 59, -16], [32, 40, 33], { z: -25 }))
    for (const x of [13, 49]) {
      const offset = x - 31
      f.add(
        trim,
        spike(
          [
            [x, 80, -10],
            [x + offset, 102, -16],
            [x + offset / 2, 122, -20]
          ],
          9
        )
      )
    }
    moon(f, trim)
  } else if (noon) {
    f.add(shell, ellipsoid([26, 55, -16], [40, 31, 31]))
    f.add(
      shell,
      spike(
        [
          [54, 52, -10],
          [72, 51, -12],
          [83, 63, -20]
        ],
        15
      ),
      6
    )
    sun(f, trim)
  } else {
    f.add(shell, ellipsoid([26, 52, -16], [33, 29, 32]))
    f.add(shell, ellipsoid([50, 48, -26], [16, 16, 16]), 9)
    clock(f, trim)
  }

  // Body and head
  f.add(shell, ellipsoid([-14, 42, 10], [19, 14, 17]), 5)
  f.add(shell, ellipsoid([-32, 38, 20], [13, 11.5, 12]), 5)
  for (const [x, y, z, r] of [
    [-41, 41, 27, 2.8],
    [-35, 43, 31, 2.8],
    [-44, 38, 23, 2],
    [-30, 42.6, 32, 2],
    [-40, 46, 25, 1.9],
    [-34, 47.4, 28, 1.9],
    [-41, 36, 29, 1.7],
    [-35, 38, 33, 1.7]
  ] as const)
    f.add(light, ellipsoid([x, y, z], r))
  for (const s of [-1, 1]) {
    const x = -36 + s * (time === 'morning' ? 4 : 6)
    const z = 28 + s * 4
    const curl = time === 'morning' ? 6 : (night ? 13 : 10) - s * 2
    f.add(
      shell,
      tube(
        [
          [x, 33, z],
          [x - 5, 26, z + 4],
          [x - 5, 20, z + 3]
        ],
        (t) => 5 - t * 1.4
      ),
      1.5
    )
    f.add(
      fang,
      spike(
        [
          [x - 5, 21, z + 3],
          [x - curl, 12, z + 4],
          [x - 1, night ? 3 : 6, z + 2]
        ],
        time === 'morning' ? 2.8 : 4
      )
    )
  }
  // Eight jointed legs
  const leg = (a: V3, joint: V3, ankle: V3, foot: V3) => {
    // The noon spider crouches under thick armor. The night spider stands tall.
    const knee = add(joint, [0, noon ? -16 : night ? 10 : 0, 0])
    f.add(legs, cone(a, knee, noon ? 6.8 : 4.4, noon ? 5 : 3.4), 1)
    f.add(trim, ellipsoid(knee, noon ? 6 : 4.2))
    f.add(legs, cone(knee, ankle, noon ? 5.4 : 3.6, 2.4), 0.6)
    f.add(legs, ellipsoid(ankle, 2.8), 0.6)
    if (noon) f.add(trim, cone(knee, add(knee, [-6, 13, 1]), 5, 0.4))
    if (night) f.add(light, ellipsoid(add(knee, [0, 0, 3.5]), 2.5))
    f.add(bone, spike([ankle, lerp(ankle, foot, 1 / 3), foot], 2.2, 3))
    for (let i = 1; i < 5; i++) {
      const p = lerp(knee, ankle, i / 5)
      f.add(legs, cone(p, [p[0] - 4, p[1] + 3, p[2] + 2], 1, 0.3))
    }
  }
  leg([-22, 42, 22], [-48, 76, 38], [-62, 30, 48], [-66, 0, 48])
  leg([-10, 42, 26], [-14, 78, 52], [-24, 32, 66], [-26, 0, 66])
  leg([2, 42, 24], [10, 66, 56], [14, 28, 68], [15, 0, 68])
  leg([8, 40, 18], [58, night ? 42 : 60, 36], [74, 28, 44], [80, 0, 44])
  leg([-24, 44, 2], [-62, 82, -4], [-82, 36, 2], [-88, 0, 4])
  leg([-16, 44, -4], [-40, 92, -34], [-58, 44, -44], [-62, 0, -44])
  leg([0, 44, -8], [40, 94, -44], [66, 44, -52], [74, 0, -52])
  leg([6, 44, 0], [72, 86, -16], [92, 36, -16], [98, 0, -16])
  return {
    width: 212,
    height: night ? 160 : 126,
    origin: [104, 22],
    figure: f,
    yaw: -18,
    pitch: 14,
    rim: night ? [100, 210, 255] : noon ? [255, 184, 58] : [170, 110, 230]
  }
}

export const spiders: Record<string, () => Scene> = {
  spider: () => spider('morning'),
  'spider-noon': () => spider('noon'),
  'spider-night': () => spider('night')
}
