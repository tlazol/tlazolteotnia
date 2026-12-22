import { getBlogPostPath, type Locale } from '#/lib/locale'

export const siteName = 'Tlazolteotnia'
// The language switcher shares these strokes without needing the full logo.
export const wordmarkLayers = [
  { offset: 12, color: '#175632' },
  { offset: 6, color: '#23a355' }
]
export const siteOrigin = 'https://0rga.org'
export const authorName = '0rga'
export const authorAccount = '0rga'
export const artStationUrl = 'https://www.artstation.com/orga'
export const xUrl = 'https://x.com/0rga'
export const xHandle = '@0rga'
export const siteDescriptions = {
  ja: '0rga の技術ブログ。Claude Code や Codex などの AI コーディング、CSS・JavaScript・SvelteKit などのフロントエンド、Google アシスタント開発の記録。',
  en: "0rga's tech blog: notes from building apps and data models with AI coding tools like Claude Code and Codex, plus front-end development."
} satisfies Record<Locale, string>
export const copyrightStartYear = 2026
export const copyrightCurrentYear = 2026

export function getAbsoluteUrl(pathname: string) {
  return new URL(pathname, siteOrigin).toString()
}

// Captured from the live island, so it lives outside the per-post images in /images/og.
export const siteOgImageUrl = getAbsoluteUrl('/images/og-top.png')

export function getBlogPostUrl(slug: string, locale: Locale = 'ja') {
  return getAbsoluteUrl(getBlogPostPath(slug, locale))
}

export function getBlogPostOgImagePath(slug: string, locale: Locale = 'ja') {
  return `/images/og/${locale === 'en' ? 'en/' : ''}${encodeURIComponent(slug)}.png`
}

export function getBlogPostOgImageUrl(slug: string, locale: Locale = 'ja') {
  return getAbsoluteUrl(getBlogPostOgImagePath(slug, locale))
}

export function getCopyrightYears(currentYear: number) {
  return currentYear === copyrightStartYear
    ? String(copyrightStartYear)
    : `${copyrightStartYear}–${currentYear}`
}

export function getCopyrightText(currentYear: number) {
  return `© ${getCopyrightYears(currentYear)} ${authorName}`
}
