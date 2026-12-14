import type { Locale } from '#/lib/locale'

/** The site's standalone pages about itself, each with a Japanese and an English edition. */
export const infoPages = ['about', 'privacy'] as const
export type InfoPage = (typeof infoPages)[number]

export const infoPagePaths = {
  about: { ja: '/about', en: '/en/about' },
  privacy: { ja: '/privacy', en: '/en/privacy' }
} as const satisfies Record<InfoPage, Record<Locale, string>>

export const infoPageUpdatedAt: Record<InfoPage, string> = {
  about: '2026-12-12',
  privacy: '2026-12-12'
}

export const infoPageLabels: Record<InfoPage, Record<Locale, string>> = {
  about: { ja: 'このサイトについて', en: 'About' },
  privacy: { ja: 'プライバシーポリシー', en: 'Privacy Policy' }
}
