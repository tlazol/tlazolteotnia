import { Link } from '@tanstack/react-router'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { artStationUrl, authorAccount, authorName, siteName, xUrl } from '#/lib/site'
import { SiteLogoMark } from './site-logo-mark'

export function SiteHeader({
  children,
  revealMenu,
  toggleRef
}: {
  children: ReactNode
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
      <div className="site-header__bar">
        <Link className="site-wordmark" to="/" aria-label={`${siteName} — ホーム`}>
          <SiteLogoMark className="site-wordmark__mark" />
          {siteName}
        </Link>
        <button
          ref={toggleRef}
          type="button"
          className="site-menu-toggle"
          aria-label={open ? 'メニューを閉じる' : 'メニューを開く'}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? '−' : '+'}
        </button>
      </div>
      <div className="site-menu" id="site-menu" hidden={!open}>
        <div className="site-menu__profile">
          <strong>{authorName}</strong>
          <span>@{authorAccount} · Art, code & little experiments.</span>
        </div>
        <nav
          aria-label="サイトメニュー"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) setOpen(false)
          }}
        >
          <Link to="/">Town</Link>
          <a href={artStationUrl}>ArtStation ↗</a>
          <a href={xUrl}>X / Twitter ↗</a>
          <a href="/rss.xml">RSS</a>
          <a href="/atom.xml">Atom</a>
          <Link to="/privacy">プライバシーポリシー</Link>
        </nav>
        {children}
      </div>
    </header>
  )
}
