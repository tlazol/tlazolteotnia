import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { type Locale, localeRoutes } from '#/lib/locale'
import { shouldOpenPostModal } from '#/lib/post-modal'

export function TownPostLink({
  locale,
  slug,
  children
}: {
  locale: Locale
  slug: string
  children: ReactNode
}) {
  return (
    <Link
      to={localeRoutes[locale].post}
      params={{ slug }}
      preload={false}
      aria-haspopup="dialog"
      onClick={(event) => {
        // Safari does not focus clicked links. The modal restores focus here on close.
        if (shouldOpenPostModal(event)) event.currentTarget.focus({ preventScroll: true })
      }}
    >
      {children}
    </Link>
  )
}
