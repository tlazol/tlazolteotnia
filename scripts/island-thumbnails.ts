import sharp from 'sharp'
import type { Plugin } from 'vite'
import type { PixelBuffer } from '../src/lib/island-art'
import { decorThumbnail, groundThumbnail } from '../src/lib/island-thumbnails.ts'
import { decorInfo, decorKinds, landGrounds } from '../src/lib/island-world.ts'

const moduleId = 'virtual:island-thumbnails'
const resolvedId = `\0${moduleId}`

async function png({ data, width, height }: PixelBuffer) {
  const bytes = await sharp(data, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
  return `data:image/png;base64,${bytes.toString('base64')}`
}

// Ship the palette as one lazy chunk. Its pixels depend on the island art,
// never on a visitor's world, so voxelize and encode each look once per build.
export async function buildThumbnails() {
  const grounds = await Promise.all(
    landGrounds.map(async (ground) => [ground, await png(groundThumbnail(ground, 9))] as const)
  )
  const decor = await Promise.all(
    decorKinds.map(async (kind) => {
      const looks = Array.from({ length: decorInfo[kind].looks }, (_, look) =>
        png(decorThumbnail(kind, look))
      )
      return [kind, await Promise.all(looks)] as const
    })
  )
  return { grounds: Object.fromEntries(grounds), decor: Object.fromEntries(decor) }
}

export function islandThumbnails(): Plugin {
  return {
    name: 'island-thumbnails',
    resolveId(id) {
      if (id === moduleId) return resolvedId
    },
    async load(id) {
      if (id === resolvedId) return `export default ${JSON.stringify(await buildThumbnails())}`
    }
  }
}
