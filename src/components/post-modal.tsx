import { type ReactNode, useLayoutEffect, useRef } from 'react'
import type { InfoLocale } from '#/lib/info-pages'
import { getPostAccent } from '#/lib/post-accent'
import { shouldOpenPostModal } from '#/lib/post-modal'
import { PixelIcon } from './island-icons'

const modalText = {
  ja: { backdrop: '記事を閉じて街に戻る', close: '記事を閉じる', town: '/' },
  en: { backdrop: 'Close the post and return to the island', close: 'Close the post', town: '/en' }
} satisfies Record<InfoLocale, unknown>

export function PostModal({
  slug,
  title,
  locale = 'ja',
  onClose,
  fallbackFocus,
  children
}: {
  slug: string
  title: string
  locale?: InfoLocale
  onClose: () => void
  // Used when nothing had focus before opening, e.g. a post opened by URL.
  fallbackFocus?: () => HTMLElement | null | undefined
  children: ReactNode
}) {
  const text = modalText[locale]
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const fallback = useRef(fallbackFocus)
  fallback.current = fallbackFocus

  // Before paint, so the dialog never shows a frame as a non-modal (open attribute) dialog.
  useLayoutEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    // SSR renders the dialog open so the article is readable before hydration;
    // reopen it in the top layer once the browser takes over.
    if (element?.open) element.close()
    element?.showModal()
    panel.current?.focus({ preventScroll: true })
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = previousOverflow
      const target =
        // Strict Mode remounts can record the modal's own panel.
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected &&
        previousFocus.getClientRects().length > 0 &&
        previousFocus !== document.body &&
        !element?.contains(previousFocus)
          ? previousFocus
          : fallback.current?.()
      target?.focus({ preventScroll: true })
    }
  }, [])

  // Keep the same modal across recommendations, but start each article at its top.
  useLayoutEffect(() => {
    if (!slug || !panel.current) return
    if (!window.location.hash) panel.current.scrollTop = 0
    const focus = document.activeElement
    if (focus === panel.current || focus === dialog.current || focus === document.body) {
      panel.current.focus({ preventScroll: true })
    }
  }, [slug])

  return (
    <dialog
      ref={dialog}
      className="post-modal"
      aria-label={title}
      open
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <button
        className="post-modal__backdrop"
        type="button"
        aria-label={text.backdrop}
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        ref={panel}
        className="post-modal__panel"
        data-post-accent={getPostAccent(slug)}
        tabIndex={-1}
      >
        <div className="post-modal__toolbar">
          <PixelIcon name="camera" size={22} />
          <span className="post-modal__title">{title}</span>
          <a
            href={text.town}
            className="post-modal__close"
            onClick={(event) => {
              if (!shouldOpenPostModal(event)) return
              event.preventDefault()
              onClose()
            }}
          >
            <span className="sr-only">{text.close}</span>
          </a>
        </div>
        <div className="article-page post-modal__article">{children}</div>
      </div>
    </dialog>
  )
}
