// Usage after building either tree: npm run benchmark -- [project-directory]
// Local production handlers only. No access to Cloudflare or user data.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = resolve(process.argv[2] ?? '.')
const file = (name: string) => pathToFileURL(resolve(root, name)).href
const median = (samples: number[]) => samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)]

// The Worker also exports the room class. Its base class only exists in
// workerd. HTML requests must never instantiate it.
registerHooks({
  resolve(source, context, next) {
    if (source === 'cloudflare:workers')
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export class DurableObject { constructor(){ throw Error("Unexpected DO access") } }'
      }
    return next(source, context)
  }
})

const { default: worker } = await import(file('dist/server/index.js'))
async function page(path: string) {
  const timings = []
  let html = new ArrayBuffer(0)
  for (let i = 0; i < 111; i++) {
    const request = new Request(new URL(path, 'https://0rga.org'), {
      headers: { Accept: 'text/html' }
    })
    const start = performance.now()
    const response: Response = await worker.fetch(request, {})
    html = await response.arrayBuffer()
    if (i >= 10) timings.push(performance.now() - start)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type') ?? '', /^text\/html/)
  }
  const document = new TextDecoder().decode(html)
  assert.ok(document.includes(path.includes('/blog/') ? '<article' : 'island-loading'))
  return {
    path,
    bytes: html.byteLength,
    gzip: gzipSync(new Uint8Array(html)).length,
    medianMs: median(timings)
  }
}

console.log(root, process.version)
const results = []
for (const path of ['/', '/en', '/blog/react-router-renewal', '/blog/rpg-attack-logic']) {
  results.push(await page(path))
}
console.table(results)

const { createDefaultIsland, WATER, GRASS, SAND, TILE_SIZE } = await import(
  file('src/lib/island-world.ts')
)
const { createShoreField, updateShoreField, SHORE_CELL } = await import(
  file('src/lib/island-art.ts')
)
const world = createDefaultIsland()
const field = createShoreField(world)
updateShoreField(world, field)
function measure(task: string, iterations: number, run: (i: number) => void) {
  const times = []
  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    run(i)
    times.push(performance.now() - start)
  }
  return { task, medianMs: median(times) }
}

function edit(task: string, x: number, ground: number) {
  const y = 30
  const i = y * world.columns + x
  const cells = TILE_SIZE / SHORE_CELL
  assert.equal(world.ground[i], ground)
  const result = measure(task, 200, (k) => {
    world.ground[i] = k % 2 ? ground : SAND
    updateShoreField(
      world,
      field,
      (x - 1) * cells,
      (y - 1) * cells,
      (x + 2) * cells,
      (y + 2) * cells
    )
  })
  const expected = createShoreField(world)
  updateShoreField(world, expected)
  assert.deepEqual(field.sea, expected.sea)
  return result
}
console.table([
  measure('Build shoreline', 21, () => updateShoreField(world, createShoreField(world))),
  edit('Coast (water / sand)', 65, WATER),
  edit('Inland (grass / sand)', 34, GRASS)
])
