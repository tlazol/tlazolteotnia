import { Outlet, useMatch } from '@tanstack/react-router'
import { Component, lazy, type ReactNode, Suspense, useLayoutEffect, useRef } from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import { getBlogPostPath, type Locale, localeRoutes } from '#/lib/locale'
import { Island } from '#/lib/town-routes'
import { PostModal } from './post-modal'
import { townText } from './town-text'
import { usePostNavigation } from './use-post-navigation'

// ArticleTown loads the header normally. Keep it out of direct post visits,
// even though the layout also needs it if the island fails to load.
const FallbackHeader = lazy<typeof import('./site-header').SiteHeader>(async () => {
  const header = await import('./site-header').catch(() => null)
  return { default: header?.SiteHeader ?? PostLinks }
})

// The island and its header may both be unavailable after a failed download.
function PostLinks({ posts, locale }: { posts: TownPostSummary[]; locale: Locale }) {
  return (
    <nav className="site-header site-menu town-list__posts" aria-label={townText[locale].island}>
      {posts.map(({ slug, title }) => (
        <a key={slug} href={getBlogPostPath(slug, locale)}>
          {title}
        </a>
      ))}
    </nav>
  )
}

// Even the lazy island module itself may fail to load. Keep the catalog and
// the post outlet in the layout so both are still usable after that failure.
class IslandBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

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
  const fallbackMenu = useRef<HTMLElement>(null)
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
        document.querySelector<HTMLElement>('.site-wordmark')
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
      <IslandBoundary
        fallback={
          <main className="sticker-page town-page island-page">
            {!openSlug && <h1 className="sr-only">{text.island}</h1>}
            <Suspense fallback={<PostLinks posts={catalog.posts} locale={locale} />}>
              <FallbackHeader
                posts={catalog.posts}
                locale={locale}
                revealMenu
                toggleRef={fallbackMenu}
              />
            </Suspense>
            {dialog}
          </main>
        }
      >
        <Island
          locale={locale}
          posts={catalog.posts}
          openSlug={openSlug}
          initialSlug={target.current}
        >
          {dialog}
        </Island>
      </IslandBoundary>
    )
  }
  // Let the index render its error boundary if the catalog failed to load.
  if (!dialog) return <Outlet />
  return <main className="sticker-page town-page island-page">{dialog}</main>
}
