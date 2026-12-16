import type { Plugin } from 'vite'

// The production Worker is also the renderer used by scripts/prerender.ts.
// Start with an empty table so that rendering takes the normal SSR path.
export function pageModule(): Plugin {
  const id = 'virtual:public-pages'
  const empty = 'export default new Map()'
  return {
    name: 'public-pages',
    resolveId(source) {
      if (source !== id) return
      if (this.environment.config.command === 'serve') return `\0${id}`
      return { id: './pages.js', external: true }
    },
    load(source) {
      if (source === `\0${id}`) return empty
    },
    generateBundle() {
      if (this.environment.name === 'ssr') {
        this.emitFile({ type: 'asset', fileName: 'pages.js', source: empty })
      }
    }
  }
}
