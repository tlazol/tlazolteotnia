import { Link } from '@tanstack/react-router'
import { memo, type RefObject, useEffect, useRef } from 'react'
import type { TownPostSummary } from '#/lib/blog-post'
import { loadMenuFonts } from '#/lib/fonts'
import { infoPageLabels, infoPagePaths, infoPages } from '#/lib/info-pages'
import { type Locale, localeRoutes } from '#/lib/locale'
import { artStationUrl, authorAccount, authorName, siteName, xUrl } from '#/lib/site'
import { SiteWordmark } from './site-wordmark'
import { listText, TownArticleList } from './town-article-list'

const MemoArticleList = memo(TownArticleList)
const profile = `@${authorAccount} · Art, code & little experiments.`
const menuLinks = [
  [artStationUrl, 'ArtStation ↗'],
  [xUrl, 'X / Twitter ↗'],
  ['/rss.xml', 'RSS'],
  ['/atom.xml', 'Atom']
]

function menuLabels(locale: Locale) {
  return [
    authorName,
    profile,
    'Town',
    ...menuLinks.map(([, label]) => label),
    ...infoPages.map((page) => infoPageLabels[page][locale]),
    ...Object.values(listText[locale])
  ].join(' ')
}

export function SiteHeader({
  posts,
  revealMenu,
  toggleRef,
  locale
}: {
  posts: TownPostSummary[]
  locale: Locale
  revealMenu: boolean
  toggleRef: RefObject<HTMLElement | null>
}) {
  const menu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    if (revealMenu && menu.current) menu.current.open = true
  }, [revealMenu])

  useEffect(() => {
    const element = menu.current
    if (!element) return
    // The reader may already have expanded the native menu before hydration.
    const loadFonts = () => {
      if (element.open) void loadMenuFonts(menuLabels(locale), posts)
    }
    loadFonts()
    function dismiss(event: PointerEvent) {
      if (!element?.open) return
      if (event.target instanceof Element && event.target.closest('dialog')) return
      if (event.target instanceof Node && !element.contains(event.target)) element.open = false
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && element?.open && !document.querySelector('dialog[open]')) {
        event.preventDefault()
        element.open = false
        toggleRef.current?.focus()
      }
    }
    element.addEventListener('toggle', loadFonts)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', handleEscape, true)
    return () => {
      element.removeEventListener('toggle', loadFonts)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', handleEscape, true)
    }
  }, [toggleRef, locale, posts])

  return (
    <header className="site-header">
      <details ref={menu}>
        <summary ref={toggleRef} className="site-wordmark">
          <SiteWordmark className="site-wordmark__logo" />
          <span className="sr-only">{siteName} </span>
          <span className="site-wordmark__posts">{listText[locale].heading}</span>
        </summary>
        <div className="site-menu" id="site-menu">
          <div className="site-menu__profile">
            <strong>{authorName}</strong>
            <span>{profile}</span>
          </div>
          <nav
            aria-label={locale === 'en' ? 'Site menu' : 'サイトメニュー'}
            onClick={(event) => {
              if (menu.current && event.target instanceof Element && event.target.closest('a'))
                menu.current.open = false
            }}
          >
            <Link to={localeRoutes[locale].home} activeOptions={{ exact: true }}>
              Town
            </Link>
            {menuLinks.map(([href, label]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
            {infoPages.map((page) => (
              <Link key={page} to={infoPagePaths[page][locale]}>
                {infoPageLabels[page][locale]}
              </Link>
            ))}
          </nav>
          <MemoArticleList
            locale={locale}
            posts={posts}
            newestSlug={posts[0]?.slug}
            failed={revealMenu}
          />
        </div>
      </details>
    </header>
  )
}
