import { mix, Pixels, type Rgb, rgb } from './pixels.ts'

// A dusk view of the pass. Paint at the screen's aspect ratio so that even
// a narrow phone keeps both the summit and the pagoda in view.
export function paintLandscape(w: number, h: number) {
  const picture = new Pixels(w, h)
  const { round, floor, sin, min, max, abs } = Math
  const horizon = round(h * 0.77)
  const path = round(h * 0.9)
  let seed = 441
  function roll(range: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return floor((seed / 4294967296) * range)
  }
  function band(top: number, bottom: number, a: Rgb, b: Rgb) {
    for (let y = top; y < bottom; y++) {
      picture.rect(0, y, w, 1, mix(a, b, (y - top) / (bottom - top)))
    }
  }

  const sky = ['101734', '2f3066', '53478a', 'a16395', 'f98c81', 'ffc184', 'ffde97'].map(rgb)
  const stops = [0, 0.22, 0.38, 0.53, 0.63, 0.7, 0.77].map((t) => round(t * h))
  for (let i = 1; i < stops.length; i++) band(stops[i - 1], stops[i], sky[i - 1], sky[i])
  const moonX = round(w * 0.82)
  const moonY = round(h * (w < h * 1.35 ? 0.12 : 0.18))
  const r = max(1, floor(min(h * 0.076, w * 0.093)))
  const moon = ['fffad6', 'ffebb3', 'fed591', 'ffb57e'].map(rgb)
  for (let y = -r * 2; y <= r * 2; y++) {
    const at = (moonY + y) * w * 4
    const skyColor: Rgb = [picture.data[at], picture.data[at + 1], picture.data[at + 2]]
    for (let x = -r * 2; x <= r * 2; x++) {
      const d = Math.hypot(x, y)
      if (d > 2 * r) continue
      if (d > r) {
        picture.set(moonX + x, moonY + y, mix(skyColor, moon[3], (2 - d / r) ** 3 * 0.32))
      } else {
        const mark = sin(x / 2.4) + sin(y / 1.7) + sin((x + y) / 4)
        const shade = y / r + (d / r) ** 3 + mark * 0.15
        picture.set(moonX + x, moonY + y, moon[d > r - 1 || shade > 1.65 ? 2 : shade > 0.6 ? 1 : 0])
      }
    }
  }

  const stars = ['625992', '9681b9', 'b3b1ff', 'ffedbe'].map(rgb)
  for (let i = 0; i < (w * h) / 530; i++) {
    const x = roll(w)
    const y = roll(h * 0.42)
    const size = roll(24)
    if (Math.hypot(x - moonX, y - moonY) <= r * 1.3) continue
    if (size === 0) {
      picture.rect(x - 1, y, 3, 1, stars[1])
      picture.rect(x, y - 2, 1, 5, stars[1])
    }
    picture.set(x, y, stars[size ? size % 4 : 3])
  }

  // Long wind-swept bands with broken sunlit edges.
  function cloud(cx: number, y: number, size: number, colors: Rgb[]) {
    for (let j = 0; j < 15; j++) {
      const x = cx + roll(size) - size / 2
      const length = 3 + roll(size * 0.6)
      const thickness = max(1, floor(roll(size) / 22))
      const top = y - roll(size / 10) + abs(x - cx) * 0.1
      picture.rect(x - length / 2, top, length, thickness, colors[roll(2)])
      if (!roll(3)) picture.rect(x - length / 2 + 4, top + thickness, length - 2, 1, colors[2])
    }
  }
  // Keep the clouds in place when resizing changes the star count.
  seed = 127
  const high = ['4c4480', '62518c', '976097'].map(rgb)
  const low = ['a76398', 'c76c99', 'ffad8a'].map(rgb)
  cloud(w * 0.04, h * 0.29, w * 0.33, high)
  cloud(w * 0.96, moonY + r * 0.8, w * 0.26, high)
  cloud(w * 0.72, h * 0.39, w * 0.2, high)
  cloud(0, h * 0.5, w * 0.31, low)
  cloud(w * 0.95, h * 0.54, w * 0.4, low)
  for (let i = 0; i < 23; i++) {
    picture.rect(roll(w), h * 0.58 + roll(h * 0.1), 2 + roll(w / 9), 1 + roll(2), low[2])
  }

  // Distant snowcap. The snow follows the gullies down from a flat summit.
  const peak = round(w * (w < h ? 0.13 : 0.17))
  const base = round(h * 0.7)
  const summit = round(h * (w > h ? 0.51 : 0.5))
  const stone = ['714f89', '915e96', 'ca7798', 'ff9c96', 'ffcd9b'].map(rgb)
  const span = min(w * 0.47, h * 0.43)
  for (let x = 0; x < w; x++) {
    const d = abs(x - peak) / span
    const y = summit + round((base - summit) * (1 - max(0, min(1, 1.06 - d)) ** 1.7))
    for (let row = y; row < base; row++) {
      const t = (row - summit) / (base - summit)
      const gully = sin((x - peak) / (0.35 + t)) + sin((x - peak) / (1 + t * 3))
      const ice = t < (x > peak ? 0.33 : 0.22) + gully * 0.09
      const light = x > peak && gully > -0.4
      picture.set(x, row, stone[ice ? (light ? 4 : 3) : light ? 2 : gully > 0 ? 1 : 0])
    }
  }

  band(horizon, path, rgb('e89193'), rgb('503f7e'))
  for (let i = 0; i < w / 2; i++) {
    picture.rect(roll(w), horizon + roll(path - horizon), 2 + roll(12), 1, low[roll(3)])
  }
  // Ridges recede toward the river. The nearest carries the temple.
  const cliffs = ['8c5685', '644780', '40386e', '282455', '181937'].map(rgb)
  const templeX = round(w * (w > h ? 0.84 : 0.89))
  const templeY = round(h * (w > h ? 0.65 : 0.6))
  for (let layer = 0; layer < 3; layer++) {
    const edge = horizon + round((0.02 + layer * 0.03) * h)
    const tint = mix(cliffs[layer], low[1], 0.55)
    for (let x = 0; x < w; x++) {
      const t = x / w
      const ripple = sin(t * 22 + layer * 5) + 0.4 * sin(t * 43 + layer) + 0.2 * sin(t * 104)
      const banks = abs(t - 0.53) * 2
      let top = floor(h * (0.68 + layer * 0.072 + ripple * 0.022 - banks * 0.12)) + roll(3)
      if (layer === 2 && t > 0.55) {
        top = min(top, templeY + floor(max(0, abs(t - 0.84) - 0.105) * h * 1.5) + roll(2))
      }
      if (top >= edge) continue
      const crag = 0.7 + 0.15 * sin(x / 3) + 0.1 * sin(x / 9) + roll(4) * 0.03
      for (let y = top; y <= edge; y++) {
        const fog = ((y - top) / (edge - top + 1)) ** 2
        const wall = layer === 2 && y < top + crag * (edge - top) * 0.7
        picture.set(x, y, mix(cliffs[layer], tint, fog + (wall && crag < 0.6 ? 0.16 : 0)))
      }
      if (layer && !roll(5)) {
        const length = 2 + roll(layer * 4)
        picture.line(x, top - length, x, top, cliffs[layer])
        picture.rect(x - 1, top - length * 0.6, 3, round(length * 0.6), cliffs[layer])
      }
      if (layer && !roll(7)) picture.rect(x, edge - 2 - roll(6), 2, 1, moon[3])
    }
  }

  function pagoda(x: number, foot: number) {
    const ink = rgb('25204c')
    const tiles = rgb('4c325f')
    const edge = rgb('b8647c')
    const lamp = rgb('ffb45d')
    const n = max(5, round(min(w * 0.047, h * 0.04)))
    for (let i = 0; i < 5; i++) {
      const y = foot - i * n
      const roof = round(n * (2 - 0.19 * i))
      const room = round(roof * 0.56)
      picture.rect(x - room, y - n, room * 2 + 1, n, ink)
      picture.rect(x - room + 1, y - n * 0.45, room * 2 - 1, n * 0.3, edge)
      for (let j = -room; j <= room; j += 3) {
        picture.rect(x + j, y - n * 0.45, 1, n * 0.4, ink)
        if (roll(4)) picture.rect(x + j + 1, y - n * 0.45, 1, n * 0.22, lamp)
      }
      picture.rect(x - room - 2, y - 1, room * 2 + 5, 2, ink)
      for (let dx = -roof; dx <= roof; dx++) {
        const t = abs(dx / roof)
        const up = round(n * (0.74 + (1 - t) ** 2 * (i === 4 ? 1 : 0.58) + t ** 8 * 0.32))
        const depth = round(n * (0.22 + (1 - t) * 0.27))
        picture.rect(x + dx, y - up, 1, depth + 1, ink)
        picture.set(x + dx, y - up, dx < 0 ? edge : tiles)
        picture.set(x + dx, y - up + 1, tiles)
      }
    }
    picture.rect(x, foot - n * 7, 1, n * 2, ink)
    for (let i = 0; i < 4; i++) picture.rect(x - 1, foot - n * 6 - i * 2, 3, 1, ink)
    picture.set(x, foot - n * 7, lamp)
  }
  pagoda(templeX, templeY)

  // Dark trees in the wings frame the pass.
  function pine(x: number, y: number, size: number, color: Rgb) {
    picture.rect(x, y - size, 1, size, color)
    for (let i = 1; i < size; i++) {
      const t = i / size
      const spread = (1 + size * t * 0.29) * (0.75 + sin(t * 39) * 0.27)
      const center = y - size + i
      for (const side of [-1, 1]) {
        const length = round(spread * (0.3 + roll(8) / 10))
        const end = center + length * 0.6 + roll(2)
        picture.line(x, center, x + side * length, end, color)
        if (size > 20) picture.line(x, center - 1, x + side * length, end - roll(5), color)
      }
    }
  }
  for (const [layer, color] of cliffs.slice(-2).entries()) {
    for (let x = 0; x < w; x++) {
      const t = x / w
      const banks = abs(t - 0.54) * 2
      const y = floor(h * (0.89 + layer * 0.06 - banks * 0.14 + sin(t * 16 + layer * 3) * 0.03))
      if (y > path) continue
      picture.rect(x, y, 1, path - y + 1, color)
      if (!roll(4)) pine(x, y + 3, 5 + roll(12), color)
    }
  }
  pine(w * 0.035, path, h * 0.36, cliffs[4])
  pine(w * 0.093, path, h * 0.27, cliffs[4])
  pine(w * 0.99, path, h * 0.36, cliffs[4])
  pine(w * 0.93, path, h * 0.25, cliffs[4])

  const rock = ['0f122e', '211f40', '3a3052', '64435e', '89566c'].map(rgb)
  band(path, h, rock[1], rock[0])
  for (let x = 0; x < w; ) {
    const size = 7 + roll(16)
    const depth = 4 + roll(5)
    picture.rect(x, path + 3, size - 1, depth, rock[2])
    picture.rect(x + 1, path + 2, size - 3, depth, rock[3])
    picture.rect(x + roll(5), path + 3, 2 + roll(5), 2, rock[4])
    x += size
  }
  const grass = ['234052', '39645b', '78a359', 'b7c963'].map(rgb)
  for (let x = 0; x < w; x++) {
    picture.rect(x, path, 1, 4 + roll(3), grass[0])
    picture.rect(x, path, 1, 2 + roll(3), grass[1])
    picture.rect(x, path - (roll(5) ? 0 : 1), 1, 1 + roll(2), grass[2])
    if (!roll(3)) picture.set(x, path, grass[3])
  }
  return picture
}
