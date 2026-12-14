import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  type InfoPage as InfoPageName,
  infoPageLabels,
  infoPagePaths,
  infoPages,
  infoPageUpdatedAt
} from '#/lib/info-pages'
import { type Locale, localeRoutes, otherLocale } from '#/lib/locale'
import { siteName } from '#/lib/site'
import { headingResetClassName, siteShellClassName } from '#/lib/styles'

const updatedLabel: Record<Locale, string> = { ja: '最終更新日', en: 'Last updated' }
const languageName: Record<Locale, string> = { ja: '日本語', en: 'English' }

/** Shared layout for the about page and the privacy policy, in either language. */
export function InfoPage({
  page,
  locale,
  children
}: {
  page: InfoPageName
  locale: Locale
  children: ReactNode
}) {
  const other = otherLocale(locale)
  return (
    <main
      className={`${siteShellClassName} leading-[1.9] [&_a]:underline [&_a]:underline-offset-4 [&_p]:my-3 [&_ul]:list-disc`}
    >
      <nav className="flex gap-4" aria-label={locale === 'ja' ? 'サイト' : 'Site'}>
        <Link
          className="mr-auto text-[var(--muted)] !no-underline"
          to={localeRoutes[locale].home}
          activeOptions={{ exact: true }}
        >
          ← {siteName}
        </Link>
        <Link
          className="text-[var(--muted)] !no-underline"
          to={infoPagePaths[page][other]}
          hrefLang={other}
          lang={other}
        >
          {languageName[other]}
        </Link>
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
export function InfoPageLinks({ locale, className }: { locale: Locale; className?: string }) {
  return (
    <nav className={className} aria-label={locale === 'ja' ? 'サイト情報' : 'Site information'}>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0">
        {infoPages.map((page) => (
          <li key={page}>
            <Link to={infoPagePaths[page][locale]}>{infoPageLabels[page][locale]}</Link>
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
