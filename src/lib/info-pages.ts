/** The site's standalone pages about itself, each with a Japanese and an English edition. */
export type InfoPage = 'about' | 'privacy'
export type InfoLocale = 'ja' | 'en'

export const infoPagePaths: Record<InfoPage, Record<InfoLocale, string>> = {
  about: { ja: '/about', en: '/en/about' },
  privacy: { ja: '/privacy', en: '/en/privacy' }
}

export const infoPageUpdatedAt: Record<InfoPage, string> = {
  about: '2026-12-12',
  privacy: '2026-12-12'
}

export const infoPageLabels: Record<InfoPage, Record<InfoLocale, string>> = {
  about: { ja: 'このサイトについて', en: 'About' },
  privacy: { ja: 'プライバシーポリシー', en: 'Privacy Policy' }
}
