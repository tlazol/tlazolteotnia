import { townText } from '#/components/town-text'
import type { TownPostSummary } from '#/lib/blog-post'
import { localeRoutes, locales } from '#/lib/locale'

// Text fonts come from Google Fonts. Their stylesheets are added by public/load-fonts.js
// (an async first-party script, so the CSP allows it by host) instead of a <link> in
// the HTML: a parser-inserted stylesheet blocks the first paint until Google answers,
// so text first paints in a fallback font and swaps in when the font arrives.

const googleFonts = 'https://fonts.googleapis.com/css2'

// Share the variable range so both stylesheets contribute glyphs to the same face.
// A static 700 subset would take precedence over the full range for bold text.
const noto = 'family=Noto+Sans+JP:wght@400..700'
export const textFontsHref = `${googleFonts}?family=IBM+Plex+Mono:wght@400;500;600;700&${noto}&display=swap`

// Only static public characters belong in a third-party URL. Never include a
// visitor's selection, island state or quota.
function islandFontsHref(labels: string) {
  const text = encodeURIComponent([...new Set(labels)].join(''))
  return `${googleFonts}?family=IBM+Plex+Mono:wght@700&${noto}&text=${text}&display=swap`
}

/** Only the loading message, editor tab and NEW badge are visible on arrival. */
export function initialTextFontsHref(routeId: string | undefined) {
  const locale = locales.find((key) => localeRoutes[key].indexId === routeId)
  if (!locale) return textFontsHref
  const { sailing, editor } = townText[locale]
  return islandFontsHref(`${sailing}${editor}NEW`)
}

function loaderScript(href: string) {
  return { src: `/load-fonts.js?href=${encodeURIComponent(href)}`, async: true }
}

/** Head entries for every page: fetch the text fonts early without blocking the paint. */
export function getTextFontHead(routeId: string | undefined) {
  const href = initialTextFontsHref(routeId)
  return {
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' as const },
      { rel: 'preload', as: 'style', href }
    ],
    scripts: [loaderScript(href)]
  }
}

const stylesheets = new Map<string, Promise<void>>()

function findStylesheet(href: string) {
  return Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).find(
    (element) => element.getAttribute('href') === href
  )
}

/**
 * Adds a font stylesheet once (unless load-fonts.js already did) and resolves when it
 * has loaded, so document.fonts.load() can find its faces. Resolves on error too;
 * callers already fall back when a font is missing.
 */
function loadStylesheet(href: string) {
  let loading = stylesheets.get(href)
  if (loading) return loading
  loading = new Promise<void>((resolve) => {
    let link = findStylesheet(href)
    if (link?.sheet) {
      resolve()
      return
    }
    if (!link) {
      link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      // Later @font-face rules win. Keep the small UI subsets last so opening
      // a post doesn't fetch the same toolbar glyphs again in much larger files.
      const before =
        href === textFontsHref
          ? document.head.querySelector('link[rel="stylesheet"][href*="&text="]')
          : null
      document.head.insertBefore(link, before)
    }
    link.addEventListener('load', () => resolve(), { once: true })
    link.addEventListener('error', () => resolve(), { once: true })
    // A stylesheet that failed before this listened never fires again; don't wait forever.
    setTimeout(resolve, 10_000)
  })
  stylesheets.set(href, loading)
  return loading
}

export function loadTextFonts() {
  return loadStylesheet(textFontsHref)
}

export function loadEditorFonts(labels: string) {
  if (findStylesheet(textFontsHref)?.sheet) return
  return loadStylesheet(islandFontsHref(labels))
}

// Use the same sorted character set for everyone viewing this edition. Split
// long URLs between code points, keeping the count and New badge together in
// the first request. Only those labels need the monospace face.
export function loadMenuFonts(labels: string, posts: readonly Pick<TownPostSummary, 'title'>[]) {
  if (findStylesheet(textFontsHref)?.sheet) return
  const mono = '0123456789New'
  const chars = new Set(labels + posts.map((post) => post.title).join(''))
  for (const char of mono) chars.delete(char)
  const requests = []
  let families = `family=IBM+Plex+Mono:wght@400&${noto}`
  let text = mono
  for (const char of [...chars].sort()) {
    const encoded = encodeURIComponent(char)
    if (text.length + encoded.length > 1800) {
      requests.push(loadStylesheet(`${googleFonts}?${families}&text=${text}&display=swap`))
      families = noto
      text = ''
    }
    text += encoded
  }
  requests.push(loadStylesheet(`${googleFonts}?${families}&text=${text}&display=swap`))
  return Promise.all(requests)
}
