import { Link } from '@tanstack/react-router'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { infoPageLabels, infoPagePaths, infoPages } from '#/lib/info-pages'
import { type Locale, localeRoutes } from '#/lib/locale'
import { artStationUrl, authorAccount, authorName, siteName, xUrl } from '#/lib/site'
import { SiteWordmark } from './site-wordmark'

export function SiteHeader({
  children,
  revealMenu,
  toggleRef,
  locale
}: {
  children: ReactNode
  locale: Locale
  revealMenu: boolean
  toggleRef: RefObject<HTMLButtonElement | null>
}) {
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)

  useEffect(() => {
    if (revealMenu) setOpen(true)
  }, [revealMenu])

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && event.target.closest('dialog')) return
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false)
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, toggleRef])

  return (
    <header className="site-header" ref={header}>
      <button
        ref={toggleRef}
        type="button"
        className="site-wordmark"
        aria-label={
          locale === 'en'
            ? `${open ? 'Close' : 'Open'} the ${siteName} menu`
            : `${siteName} のメニューを${open ? '閉じる' : '開く'}`
        }
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((current) => !current)}
      >
        <SiteWordmark className="site-wordmark__logo" />
      </button>
      <div className="site-menu" id="site-menu" hidden={!open}>
        <div className="site-menu__profile">
          <strong>{authorName}</strong>
          <span>@{authorAccount} · Art, code & little experiments.</span>
        </div>
        <nav
          aria-label={locale === 'en' ? 'Site menu' : 'サイトメニュー'}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) setOpen(false)
          }}
        >
          <Link to={localeRoutes[locale].home} activeOptions={{ exact: true }}>
            Town
          </Link>
          <a href={artStationUrl}>ArtStation ↗</a>
          <a href={xUrl}>X / Twitter ↗</a>
          <a href="/rss.xml">RSS</a>
          <a href="/atom.xml">Atom</a>
          {infoPages.map((page) => (
            <Link key={page} to={infoPagePaths[page][locale]}>
              {infoPageLabels[page][locale]}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </header>
  )
}
