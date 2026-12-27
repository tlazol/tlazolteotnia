import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { buffDeBuffFonts } from './scripts/buff-de-buff-fonts.ts'
import { islandThumbnails } from './scripts/island-thumbnails.ts'
import { pageModule } from './scripts/page-module.ts'
import { publishedContent } from './scripts/published-content.ts'

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    pageModule(),
    publishedContent(),
    islandThumbnails(),
    buffDeBuffFonts(),
    tailwindcss(),
    tanstackStart(),
    viteReact()
  ],
  // Coalesce static dependencies without pulling in any lazy route or renderer.
  environments: {
    client: {
      build: {
        manifest: true,
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: 'app', tags: ['$initial'] },
                // Both the island and direct posts need the modal and its controls.
                { name: 'town-layout', test: '/src/components/town-layout.tsx' }
              ]
            }
          }
        }
      }
    }
  },
  resolve: { tsconfigPaths: true }
})
