import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  type InfoLocale,
  type InfoPage as InfoPageName,
  infoPageLabels,
  infoPagePaths,
  infoPageUpdatedAt
} from '#/lib/info-pages'
import { siteName } from '#/lib/site'
import { headingResetClassName, siteShellClassName } from '#/lib/styles'

const updatedLabel: Record<InfoLocale, string> = { ja: '最終更新日', en: 'Last updated' }
const otherLanguageLabel: Record<InfoLocale, { label: string; lang: InfoLocale }> = {
  ja: { label: 'English', lang: 'en' },
  en: { label: '日本語', lang: 'ja' }
}

/** Shared layout for the about page and the privacy policy, in either language. */
export function InfoPage({
  page,
  locale,
  children
}: {
  page: InfoPageName
  locale: InfoLocale
  children: ReactNode
}) {
  const other = otherLanguageLabel[locale]
  return (
    <main
      className={`${siteShellClassName} leading-[1.9] [&_a]:underline [&_a]:underline-offset-4 [&_p]:my-3 [&_ul]:list-disc`}
    >
      <nav className="flex gap-4" aria-label={locale === 'ja' ? 'サイト' : 'Site'}>
        <Link
          className="mr-auto text-[var(--muted)] !no-underline"
          to={locale === 'en' ? '/en' : '/'}
          activeOptions={{ exact: true }}
        >
          ← {siteName}
        </Link>
        <a
          className="text-[var(--muted)] !no-underline"
          href={infoPagePaths[page][other.lang]}
          hrefLang={other.lang}
          lang={other.lang}
        >
          {other.label}
        </a>
      </nav>
      <h1 className={`${headingResetClassName} mt-6 text-[clamp(1.8rem,6vw,2.6rem)]`}>
        {infoPageLabels[page][locale]}
      </h1>
      <p className="text-[var(--muted)]">
        {updatedLabel[locale]}: {infoPageUpdatedAt[page]}
      </p>
      {children}
      <InfoPageLinks className="mt-14 text-[var(--muted)]" locale={locale} />
    </main>
  )
}

/** Links to the about page and the privacy policy, so both can be reached from every page. */
export function InfoPageLinks({ locale, className }: { locale: InfoLocale; className?: string }) {
  const pages: InfoPageName[] = ['about', 'privacy']
  return (
    <nav className={className} aria-label={locale === 'ja' ? 'サイト情報' : 'Site information'}>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0">
        {pages.map((page) => (
          <li key={page}>
            <a href={infoPagePaths[page][locale]}>{infoPageLabels[page][locale]}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className={`${headingResetClassName} text-[1.3rem]`}>{title}</h2>
      {children}
    </section>
  )
}
