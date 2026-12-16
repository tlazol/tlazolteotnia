import { createHash } from 'node:crypto'
import { relative } from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'
import { sortBlogPostsNewestFirst, toPublicBlogPost } from '../src/lib/blog-post.ts'
import type { PixelBuffer } from '../src/lib/island-art'
import {
  BOAT_FRAME,
  BOAT_FRAMES,
  paintBoat,
  paintSea,
  paintShimmer,
  SEA_TILE
} from '../src/lib/island-loading.ts'
import {
  getResidentDesign,
  getResidentSilhouetteOverrides,
  type ResidentDesign
} from '../src/lib/island-resident-design.ts'
import { type Locale, locales } from '../src/lib/locale.ts'
import { readPosts } from './read-posts.ts'

const fallbackRower: ResidentDesign = {
  hair: 'short',
  accessory: 'strawHat',
  outfit: 'pants',
  hairColor: '#6a4535',
  top: '#e0574f',
  bottom: '#f4f0e6',
  accent: '#f2c84b',
  skin: '#fbd7bd'
}

// YAML and unpublished sources stay in the build process. The catalog and the
// loading boat must agree on both ordering and the Japanese silhouette assignment.
async function readEditions(root: string) {
  async function read(locale: Locale) {
    const records = await readPosts(locale, root)
    return sortBlogPostsNewestFirst(records.filter((post) => !post.draft)).map(toPublicBlogPost)
  }
  const [ja, translations] = await Promise.all([read('ja'), read('en')])
  const originals = new Set(ja.map((post) => post.slug))
  return { ja, en: translations.filter((post) => originals.has(post.slug)) }
}

export function publishedContent(): Plugin {
  const postsId = 'virtual:published-posts'
  const artId = 'virtual:loading-art'
  return {
    name: 'published-content',
    resolveId(id) {
      if (id === postsId || id === artId) return `\0${id}`
    },
    // A newly added or removed file changes the newest rower too. Invalidate
    // both modules without making Markdown a dependency of the browser.
    hotUpdate({ file, modules }) {
      const path = relative(this.environment.config.root, file).replaceAll('\\', '/')
      if (!/^content\/blog\/(ja|en)\/[^/]+\.md$/.test(path)) return
      const result = [...modules]
      for (const id of [postsId, artId]) {
        const mod = this.environment.moduleGraph.getModuleById(`\0${id}`)
        if (mod) result.push(mod)
      }
      return result
    },
    async load(id) {
      if (id !== `\0${postsId}` && id !== `\0${artId}`) return
      const editions = await readEditions(this.environment.config.root)
      if (id === `\0${postsId}`) {
        if (this.environment.name === 'client') this.error('Article bodies are server-only')
        return `export default ${JSON.stringify(editions)}`
      }
      // Content-addressed URLs are identical in the server and client builds.
      const image = async ({ data, width, height }: PixelBuffer) => {
        const bytes = await sharp(data, { raw: { width, height, channels: 4 } })
          .png({ compressionLevel: 9 })
          .toBuffer()
        if (this.environment.config.command === 'serve')
          return `url(data:image/png;base64,${bytes.toString('base64')})`
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
        const fileName = `assets/loading-${hash}.png`
        if (this.environment.name === 'client')
          this.emitFile({ type: 'asset', fileName, source: bytes })
        return `url(/${fileName})`
      }
      const sea = await image(paintSea())
      const shimmer = await image(paintShimmer())
      const silhouettes = getResidentSilhouetteOverrides(editions.ja)
      const styles = await Promise.all(
        locales.map(async (locale) => {
          const slug = editions[locale][0]?.slug
          const rower = slug
            ? getResidentDesign({ slug, residentSilhouette: silhouettes.get(slug) })
            : fallbackRower
          return [
            locale,
            {
              '--loading-sea': sea,
              '--loading-shimmer': shimmer,
              '--loading-boat': await image(paintBoat(rower)),
              '--loading-tile': SEA_TILE,
              '--loading-boat-w': BOAT_FRAME.width,
              '--loading-boat-h': BOAT_FRAME.height,
              '--loading-boat-frames': BOAT_FRAMES
            }
          ]
        })
      )
      return `export default ${JSON.stringify(Object.fromEntries(styles))}`
    }
  }
}
