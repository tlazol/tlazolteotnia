import { mkdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import sharp from 'sharp'
import { beasts } from './beasts.ts'
import { fiends } from './fiends.ts'
import { fortress } from './fortress.ts'
import { heavens } from './heavens.ts'
import { type Picture, render } from './sculpt.ts'
import { spiders } from './spiders.ts'
import { wilds } from './wilds.ts'

// Bakes the enemies of /app/buff-de-buff into small PNG files.
//   npm run buff-de-buff:foes            every enemy, about 18 minutes on 4 cores
//   npm run buff-de-buff:foes -- ogre    only the named ones

const figures = { ...beasts, ...fiends, ...spiders, ...wilds, ...fortress, ...heavens }
const folder = fileURLToPath(new URL('../../src/lib/buff-de-buff/foes/', import.meta.url))

/** Empty rows and columns only waste texture. */
function trim({ width, height, data }: Picture) {
  let [left, right, top, bottom] = [width, -1, height, -1]
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3]) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

/** Room around each figure, so that no horn or tail is cut off. */
const MARGIN = 30

async function bake(name: string) {
  const scene = figures[name]()
  const [x, y] = scene.origin ?? [scene.width / 2, 4]
  const picture = render({
    samples: 3,
    ...scene,
    width: scene.width + MARGIN * 2,
    height: scene.height + MARGIN * 2,
    origin: [x + MARGIN, y + MARGIN]
  })
  await sharp(picture.data, {
    raw: { width: picture.width, height: picture.height, channels: 4 }
  })
    .extract(trim(picture))
    .png({ palette: true, colours: 256, dither: 0, effort: 10 })
    .toFile(`${folder}${name}.png`)
}

if (isMainThread) {
  const asked = process.argv.slice(2)
  const names = asked.length ? asked : Object.keys(figures)
  for (const name of names) if (!figures[name]) throw new Error(`Unknown enemy: ${name}`)
  mkdirSync(folder, { recursive: true })
  const queue = [...names]
  const lanes = Math.min(availableParallelism(), queue.length)
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        await new Promise<void>((done, fail) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: name })
          worker.on('error', fail).on('exit', () => done())
        })
        console.log(name)
      }
    })
  )
} else {
  await bake(workerData as string)
  parentPort?.close()
}
