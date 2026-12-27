import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import subsetFont from 'subset-font'
import type { Plugin } from 'vite'

const moduleId = 'virtual:buff-de-buff-fonts'
const resolvedId = `\0${moduleId}`
const assets = 'scripts/assets'

export const gameFonts = {
  display: { file: 'ZenOldMincho-Black.ttf', license: 'ZenOldMincho-OFL.txt' },
  number: { file: 'BarlowCondensed-BoldItalic.ttf', license: 'BarlowCondensed-OFL.txt' }
}
type FontName = keyof typeof gameFonts

const latin = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')

/** Every character the game can show. Its sources are commented in English, so the rest is text. */
async function gameText(root: string) {
  const folders = ['src/components/buff-de-buff', 'src/lib/buff-de-buff']
  const sources = await Promise.all(
    folders.map(async (folder) => {
      const names = (await readdir(join(root, folder))).filter((name) => /\.tsx?$/.test(name))
      return Promise.all(names.map((name) => readFile(join(root, folder, name), 'utf8')))
    })
  )
  const text = new Set(
    sources
      .flat()
      .join('')
      .match(/[^\0-\x7f]/gu)
  )
  return latin + [...text].sort().join('')
}

/** The headings look the same on every device: the game brings its own two faces. */
export async function subsetGameFont(root: string, name: FontName) {
  const source = await readFile(join(root, assets, gameFonts[name].file))
  const text = name === 'display' ? await gameText(root) : `${latin}×`
  return subsetFont(source, text, { targetFormat: 'woff2', preserveNameIds: [0, 13, 14] })
}

export function buffDeBuffFonts(): Plugin {
  return {
    name: 'buff-de-buff-fonts',
    sharedDuringBuild: true,
    resolveId(id) {
      if (id === moduleId) return resolvedId
    },
    async load(id) {
      if (id !== resolvedId) return
      const { root, command } = this.environment.config
      const urls = await Promise.all(
        (Object.keys(gameFonts) as FontName[]).map(async (name) => {
          const { file, license } = gameFonts[name]
          // New words appear without a restart while the dev server sends the whole face.
          if (command === 'serve') return [name, `/${assets}/${file}`]
          const bytes = await subsetGameFont(root, name)
          // Content-addressed URLs are identical in the server and client builds.
          const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
          const fileName = `assets/buff-de-buff-${name}-${hash}.woff2`
          if (this.environment.name === 'client') {
            this.emitFile({ type: 'asset', fileName, source: bytes })
            this.emitFile({
              type: 'asset',
              fileName: `assets/${license}`,
              source: await readFile(join(root, assets, license))
            })
          }
          return [name, `/${fileName}`]
        })
      )
      return `export default ${JSON.stringify(Object.fromEntries(urls))}`
    }
  }
}
