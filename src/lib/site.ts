export const siteName = 'Tlazolteotnia'
export const siteOrigin = 'https://0rga.org'
export const authorName = '0rga'
export const authorAccount = '0rga'
export const artStationUrl = 'https://www.artstation.com/orga'
export const xUrl = 'https://x.com/0rga'
export const xHandle = '@0rga'
export const siteDescription =
  '0rga の技術ブログ。Claude Code や Codex などの AI コーディング、CSS・JavaScript・SvelteKit などのフロントエンド、Google アシスタント開発の記録。'
export const englishSiteDescription =
  "0rga's tech blog: notes from building apps and data models with AI coding tools like Claude Code and Codex, plus front-end development."
export const copyrightStartYear = 2026
export const copyrightCurrentYear = 2026

export function getAbsoluteUrl(pathname: string) {
  return new URL(pathname, siteOrigin).toString()
}

// Captured from the live island, so it lives outside the per-post images in /images/og.
export const siteOgImageUrl = getAbsoluteUrl('/images/og-top.png')

export function getBlogPostUrl(slug: string) {
  return getAbsoluteUrl(`/blog/${encodeURIComponent(slug)}`)
}

export function getEnglishBlogPostPath(slug: string) {
  return `/en/blog/${encodeURIComponent(slug)}`
}

export function getEnglishBlogPostUrl(slug: string) {
  return getAbsoluteUrl(getEnglishBlogPostPath(slug))
}

export function getBlogPostOgImagePath(slug: string) {
  return `/images/og/${encodeURIComponent(slug)}.png`
}

export function getBlogPostOgImageUrl(slug: string) {
  return getAbsoluteUrl(getBlogPostOgImagePath(slug))
}

export function getCopyrightYears(currentYear: number) {
  return currentYear === copyrightStartYear
    ? String(copyrightStartYear)
    : `${copyrightStartYear}–${currentYear}`
}

export function getCopyrightText(currentYear: number) {
  return `© ${getCopyrightYears(currentYear)} ${authorName}`
}
