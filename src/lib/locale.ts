export const locales = ['ja', 'en'] as const
export type Locale = (typeof locales)[number]

export const localeRoutes = {
  ja: { home: '/', post: '/blog/$slug', indexId: '/_town/', postId: '/_town/blog/$slug' },
  en: { home: '/en', post: '/en/blog/$slug', indexId: '/en/_town/', postId: '/en/_town/blog/$slug' }
} as const satisfies Record<Locale, { home: string; post: string; indexId: string; postId: string }>

export function getDocumentLang(pathname: string): Locale {
  const englishHome = localeRoutes.en.home
  // TanStack matches static route segments case-insensitively.
  const path = pathname.toLowerCase()
  return path === englishHome || path.startsWith(`${englishHome}/`) ? 'en' : 'ja'
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'ja' ? 'en' : 'ja'
}

export function getBlogPostPath(slug: string, locale: Locale) {
  return localeRoutes[locale].post.replace('$slug', encodeURIComponent(slug))
}
