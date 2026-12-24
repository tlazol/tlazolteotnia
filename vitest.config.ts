import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { publishedContent } from './scripts/published-content.ts'
import { ichiretsuFonts } from './scripts/ichiretsu-fonts.ts'
import { islandThumbnails } from './scripts/island-thumbnails.ts'

const projectDirectory = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [publishedContent(), islandThumbnails(), ichiretsuFonts()],
  resolve: { alias: { '#': path.join(projectDirectory, 'src') } },
  test: { environment: 'node' }
})
