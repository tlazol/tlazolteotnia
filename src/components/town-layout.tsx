import { Outlet, useMatch } from '@tanstack/react-router'
import { useLayoutEffect, useRef } from 'react'
import { type Locale, localeRoutes } from '#/lib/locale'
import { Island } from '#/lib/town-routes'
import { PostModal } from './post-modal'
import { townText } from './town-text'
import { usePostNavigation } from './use-post-navigation'

// The index owns the catalog. Keep the last committed island mounted under a
// post, but a direct visit needs neither the catalog nor the island modules.
export function TownLayout({ locale }: { locale: Locale }) {
  const { openSlug, loaded, closePost, title } = usePostNavigation(locale)
  const home = useMatch({
    from: localeRoutes[locale].indexId,
    shouldThrow: false,
    select: (match) => match.loaderData
  })
  const lastHome = useRef(home)
  const target = useRef(openSlug)
  useLayoutEffect(() => {
    if (home) lastHome.current = home
    else if (openSlug) target.current = openSlug
  }, [home, openSlug])

  const catalog = home ?? (openSlug ? lastHome.current : undefined)
  const text = townText[locale]
  const dialog = openSlug && (
    <PostModal
      slug={openSlug}
      title={title ?? catalog?.posts.find((post) => post.slug === openSlug)?.title ?? text.post}
      locale={locale}
      onClose={closePost}
      fallbackFocus={() =>
        document.querySelector<HTMLAnchorElement>('#town-bubble a') ??
        document.querySelector<HTMLButtonElement>('.site-wordmark')
      }
    >
      {loaded ? (
        <Outlet />
      ) : (
        <p className="post-modal__status" role="status">
          {text.loading}
        </p>
      )}
    </PostModal>
  )

  if (catalog) {
    return (
      <Island
        locale={locale}
        posts={catalog.posts}
        openSlug={openSlug}
        initialSlug={target.current}
      >
        {dialog}
      </Island>
    )
  }
  // Let the index render its error boundary if the catalog failed to load.
  if (!dialog) return <Outlet />
  return <main className="sticker-page town-page island-page">{dialog}</main>
}
