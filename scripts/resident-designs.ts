import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isValidSlug } from '../src/lib/blog-slug.ts'
import {
  defaultSilhouette,
  designFor,
  type ResidentDesign,
  silhouetteCode,
  silhouetteCount,
  validDesign
} from '../src/lib/island-resident-design.ts'
import { paintResidentSheet } from '../src/lib/island-residents.ts'
import { readPosts } from './read-posts.ts'

export const registryPath = 'content/blog/residents.json'

// Hoods can hide hair and outfit details. Compare all poses as they are drawn.
function signature(design: ResidentDesign) {
  return createHash('sha256')
    .update(paintResidentSheet(design).data)
    .update(paintResidentSheet(design, true).data)
    .digest('hex')
}

// A published design owns its slot even if the article is temporarily withdrawn.
// Dates break ties only among originals being assigned for the first time.
export function assignResidentDesigns(
  posts: readonly { slug: string; date: string }[],
  saved: ReadonlyMap<string, ResidentDesign> = new Map()
) {
  const designs = new Map(saved)
  const silhouettes = new Set<number>()
  const looks = new Set<string>()
  for (const [slug, design] of saved) {
    if (!validDesign(design)) throw new Error(`Invalid resident design: ${slug}`)
    const key = signature(design)
    if (looks.has(key)) throw new Error(`Duplicate resident design: ${slug}`)
    looks.add(key)
    silhouettes.add(silhouetteCode(design))
  }
  if (silhouettes.size < silhouetteCount && silhouettes.size < saved.size) {
    throw new Error('Duplicate resident silhouette')
  }
  const newcomers = posts
    .filter(({ slug }) => !saved.has(slug))
    .sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug))
  for (const { slug } of newcomers) {
    let code = defaultSilhouette(slug)
    // The stride visits all 1,280 silhouettes. Once all are taken, distinguish by color.
    for (let i = 0; i < silhouetteCount; i++, code = (code + 397) % silhouetteCount) {
      if (silhouettes.size < silhouetteCount && silhouettes.has(code)) continue
      const design = designFor(slug, code)
      const key = signature(design)
      if (looks.has(key)) continue
      designs.set(slug, design)
      silhouettes.add(code)
      looks.add(key)
      break
    }
    if (!designs.has(slug)) throw new Error(`No unique resident design available: ${slug}`)
  }
  return designs
}

export type ResidentDesignCache = {
  latest?: { key: string; designs: Map<string, ResidentDesign> }
}

export async function readResidentDesigns(
  root: string,
  originals: readonly { slug: string; date: string; draft?: boolean }[],
  mode: 'check' | 'preview' | 'write',
  cache?: ResidentDesignCache
) {
  const file = join(root, registryPath)
  const source = await readFile(file, 'utf8')
  const published = originals.filter((post) => !post.draft)
  // Compare the actual inputs so registry edits and publication changes are
  // visible even across watch builds that reuse the same Vite plugin.
  const key =
    cache && mode !== 'write'
      ? JSON.stringify([file, mode, source, published.map(({ slug, date }) => [slug, date])])
      : null
  if (cache?.latest?.key === key) return cache.latest.designs
  const registry = JSON.parse(source)
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
    throw new Error(`Invalid resident registry: ${registryPath}`)
  }
  const saved = new Map(Object.entries<ResidentDesign>(registry))
  for (const slug of saved.keys()) {
    if (!isValidSlug(slug)) throw new Error(`Invalid resident slug: ${slug}`)
  }
  const designs = assignResidentDesigns(published, saved)
  if (designs.size !== saved.size) {
    const added = [...designs.keys()].slice(saved.size)
    if (mode === 'check') {
      throw new Error(`${registryPath}: missing ${added.join(', ')}. Run npm run residents.`)
    }
    if (mode === 'write') {
      await writeFile(file, `${JSON.stringify(Object.fromEntries(designs), null, 2)}\n`)
    }
  }
  if (cache && key) cache.latest = { key, designs }
  return designs
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1] ?? '')) {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const designs = await readResidentDesigns(root, await readPosts('ja', root), 'write')
  console.log(`Registered ${designs.size} resident designs in ${registryPath}.`)
}
