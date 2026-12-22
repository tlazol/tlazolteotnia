import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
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
import { getResidentDesign, type ResidentDesign } from '../src/lib/island-resident-design.ts'
import { type Locale, locales } from '../src/lib/locale.ts'
import { readPosts } from './read-posts.ts'
import { readResidentDesigns, registryPath, type ResidentDesignCache } from './resident-designs.ts'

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
// loading boat must agree on both ordering and the Japanese resident assignment.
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
  const fontsId = 'virtual:title-fonts'
  const ids = [postsId, artId, fontsId]
  const designCache: ResidentDesignCache = {}
  return {
    name: 'published-content',
    sharedDuringBuild: true,
    resolveId(id) {
      if (ids.includes(id)) return `\0${id}`
    },
    // A new post can change both the newest rower and the title glyphs.
    hotUpdate({ file, modules }) {
      const path = relative(this.environment.config.root, file).replaceAll('\\', '/')
      if (path !== registryPath && !/^content\/blog\/(ja|en)\/[^/]+\.md$/.test(path)) return
      const result = [...modules]
      for (const id of path === registryPath ? [postsId, artId] : ids) {
        const mod = this.environment.moduleGraph.getModuleById(`\0${id}`)
        if (mod && !result.includes(mod)) result.push(mod)
      }
      return result
    },
    async load(id) {
      if (!ids.some((name) => id === `\0${name}`)) return
      const { root, command } = this.environment.config
      const editions = await readEditions(root)
      // Content-addressed URLs are identical in the server and client builds.
      const assetUrl = (bytes: Buffer, name: string, mime: string) => {
        if (command === 'serve') return `data:${mime};base64,${bytes.toString('base64')}`
        const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
        const fileName = `assets/${name}-${hash}.${mime.split('/')[1]}`
        if (this.environment.name === 'client')
          this.emitFile({ type: 'asset', fileName, source: bytes })
        return `/${fileName}`
      }
      if (id === `\0${fontsId}`) {
        // The speech bubbles and stickers use the same typeface as the OG images.
        // Include only the published titles in each edition, never article bodies.
        const { default: subsetFont } = await import('subset-font')
        const dir = join(root, 'scripts/assets')
        const source = await readFile(join(dir, 'WDXLLubrifontJPN-Regular.ttf'))
        if (command === 'build' && this.environment.name === 'client') {
          this.emitFile({
            type: 'asset',
            fileName: 'assets/WDXLLubrifontJPN-OFL.txt',
            source: await readFile(join(dir, 'WDXLLubrifontJPN-OFL.txt'))
          })
        }
        const fonts = await Promise.all(
          locales.map(async (locale) => {
            const titles = editions[locale].map((post) => post.title).join(' ')
            const bytes = await subsetFont(source, titles || ' ', {
              targetFormat: 'woff2',
              preserveNameIds: [0, 13, 14]
            })
            return [locale, assetUrl(bytes, `titles-${locale}`, 'font/woff2')]
          })
        )
        return `export default ${JSON.stringify(Object.fromEntries(fonts))}`
      }
      this.addWatchFile(join(root, registryPath))
      const designs = await readResidentDesigns(
        root,
        editions.ja,
        command === 'build' ? 'check' : 'preview',
        designCache
      )
      if (id === `\0${postsId}`) {
        if (this.environment.name === 'client') this.error('Article bodies are server-only')
        // Keep the registry in the build process. Only published, non-default
        // designs need to travel with the town's catalog.
        const overrides = editions.ja
          .filter(({ slug }) => !isDeepStrictEqual(designs.get(slug), getResidentDesign({ slug })))
          .map(({ slug }) => [slug, designs.get(slug)])
        return `export const residentOverrides = new Map(${JSON.stringify(overrides)})
          export default ${JSON.stringify(editions)}`
      }
      const image = async ({ data, width, height }: PixelBuffer) => {
        const bytes = await sharp(data, { raw: { width, height, channels: 4 } })
          .png({ compressionLevel: 9 })
          .toBuffer()
        return `url(${assetUrl(bytes, 'loading', 'image/png')})`
      }
      const sea = await image(paintSea())
      const shimmer = await image(paintShimmer())
      const styles = await Promise.all(
        locales.map(async (locale) => {
          const slug = editions[locale][0]?.slug
          const rower = (slug && designs.get(slug)) || fallbackRower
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
