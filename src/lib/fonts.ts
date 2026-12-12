// Web fonts come from Google Fonts. Their stylesheets are added by public/load-fonts.js
// (an async first-party script, so the CSP allows it by host) instead of a <link> in
// the HTML: a parser-inserted stylesheet blocks the first paint until Google answers,
// and the full stylesheet is over 100 KB compressed. Text first paints in a fallback
// font and swaps in when the font arrives, as display=swap already did.

const googleFonts = 'https://fonts.googleapis.com/css2'

/** Body text (Noto Sans JP) and code, bylines and labels (IBM Plex Mono), on every page. */
export const textFontsHref = `${googleFonts}?family=IBM+Plex+Mono:wght@400;500;600;700&family=Noto+Sans+JP:wght@400;500;700&display=swap`

/** Article title stickers and the town's speech bubbles only. */
export const displayFontHref = `${googleFonts}?family=WDXL+Lubrifont+JP+N&display=swap`

function loaderScript(href: string) {
  return { src: `/load-fonts.js?href=${encodeURIComponent(href)}`, async: true }
}

/** Head entries for every page: fetch the text fonts early without blocking the paint. */
export function getTextFontHead() {
  return {
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' as const },
      { rel: 'preload', as: 'style', href: textFontsHref }
    ],
    scripts: [loaderScript(textFontsHref)]
  }
}

/** Head scripts for article pages, whose title shows the display font before JS runs. */
export function getDisplayFontScripts() {
  return [loaderScript(displayFontHref)]
}

const stylesheets = new Map<string, Promise<void>>()

/**
 * Adds a font stylesheet once (unless load-fonts.js already did) and resolves when it
 * has loaded, so document.fonts.load() can find its faces. Resolves on error too;
 * callers already fall back when a font is missing.
 */
function loadStylesheet(href: string) {
  let loading = stylesheets.get(href)
  if (loading) return loading
  loading = new Promise<void>((resolve) => {
    let link = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
    ).find((element) => element.getAttribute('href') === href)
    if (link?.sheet) {
      resolve()
      return
    }
    if (!link) {
      link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      document.head.appendChild(link)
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

export function loadDisplayFont() {
  return loadStylesheet(displayFontHref)
}
