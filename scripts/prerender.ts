import { readFile, rename, writeFile } from 'node:fs/promises'
import type { Manifest } from 'vite'
import type { PageTemplate } from '../src/lib/public-page'
import { createTestHarness } from 'wrangler'
import { siteOrigin } from '../src/lib/site'

// Run the real production bundle locally. Never read a live page, forward a
// visitor's cookie, or allow a non-200 response into the published documents.
const server = createTestHarness({ workers: [{ configPath: 'dist/server/wrangler.json' }] })

async function render(path: string) {
  const response = await server.fetch(new URL(path, siteOrigin).href, {
    headers: { Accept: path.endsWith('.xml') ? '*/*' : 'text/html' },
    redirect: 'manual'
  })
  if (response.status !== 200 || response.headers.has('Set-Cookie')) {
    throw new Error(`Cannot prerender ${path} (${response.status})`)
  }
  return response
}

// TanStack preloads the route components. The live island is a lazy child
// of the layout, so let the browser start its imports on the two home pages
// without waiting for the router, hydration and then the connection effect.
function islandPreloads(manifest: Manifest, html: string) {
  const files = new Set<string>()
  function add(id: string) {
    const { file, imports } = manifest[id]
    if (files.has(file) || html.includes(`href="/${file}"`)) return
    files.add(file)
    imports?.forEach(add)
  }
  add('src/components/article-town.tsx')
  add('src/lib/island-connection.client.ts')
  add('src/lib/island-three.client.ts')
  return [...files].map((file) => `</${file}>; rel=modulepreload`).join(', ')
}

async function buildPages() {
  await rename('dist/client/.vite/manifest.json', 'dist/client-manifest.json')
  const manifest: Manifest = JSON.parse(await readFile('dist/client-manifest.json', 'utf8'))
  const pages = new Map<string, PageTemplate>()
  const sitemap = await (await render('/sitemap.xml')).text()
  // Sitemap paths are derived from validated slugs and static routes.
  for (const [, location] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(location)
    if (url.origin !== siteOrigin || url.search || url.hash) throw new Error(location)
    const response = await render(url.pathname)
    const policy = response.headers.get('Content-Security-Policy')
    const nonce = policy?.match(/'nonce-([^']+)'/)?.[1]
    const html = await response.text()
    if (
      !nonce ||
      !html.includes(`nonce="${nonce}"`) ||
      !html.includes('</html>') ||
      html.includes('<!--$!-->') ||
      (url.pathname.includes('/blog/') && !html.includes('<article'))
    ) {
      throw new Error(`Invalid page at ${location}`)
    }
    // Split on the renderer's random token, not a placeholder an article
    // could contain. The token itself never enters the deployed module.
    const preload =
      url.pathname === '/' || url.pathname === '/en' ? islandPreloads(manifest, html) : undefined
    pages.set(url.pathname, { parts: html.split(nonce), preload })
  }
  if (!pages.has('/') || !pages.has('/en')) throw new Error('Missing home pages')
  await writeFile('dist/server/pages.js', `export default new Map(${JSON.stringify([...pages])})\n`)
  for (const name of ['rss.xml', 'atom.xml', 'sitemap.xml']) {
    const xml = name === 'sitemap.xml' ? sitemap : await (await render(`/${name}`)).text()
    if (!xml.startsWith('<?xml')) throw new Error(`Invalid XML in ${name}`)
    await writeFile(`dist/client/${name}`, xml)
  }
  console.log(`Prerendered ${pages.size} public pages and 3 XML documents.`)
}

try {
  await server.listen()
  await buildPages()
} finally {
  await server.close()
}
