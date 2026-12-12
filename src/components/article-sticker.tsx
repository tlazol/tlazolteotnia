import { createClientOnlyFn } from '@tanstack/react-start'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import { loadDisplayFont, loadTextFonts } from '#/lib/fonts'
import { afterPageSettles } from '#/lib/page-settled'
import { createSticker, stickerPadding } from '#/lib/sticker-design'
import type { createStickerScene } from '#/lib/sticker-three.client'
import { observeVisibility } from './observe-visibility'

const loadRenderer = createClientOnlyFn(() => import('#/lib/sticker-three.client'))

export function ArticleSticker({ post }: { post: BlogPostSummary }) {
  const sticker = useMemo(() => createSticker(post), [post])
  const heading = useRef<HTMLHeadingElement>(null)
  const [ready, setReady] = useState(false)
  const width = sticker.width + stickerPadding
  const height = sticker.height + stickerPadding

  useEffect(() => {
    const element = heading.current
    if (!element) return
    let cancelled = false
    let visible = false
    let starting = false
    // three.js (about 130 KB) and the scene wait until the page has loaded, so the
    // article's text and images come first; the plain heading shows until then.
    // Pointing at the heading starts it at once, so a hover still tilts it.
    let wanted = false
    let renderer: ReturnType<typeof createStickerScene> | undefined
    setReady(false)

    async function initialize(surface: HTMLElement) {
      try {
        const [module] = await Promise.all([
          loadRenderer(),
          // The font faces exist only once their stylesheets have loaded.
          loadDisplayFont().then(() =>
            document.fonts.load('400 31px "WDXL Lubrifont JP N"', post.title)
          ),
          loadTextFonts().then(() => document.fonts.load('700 12px "IBM Plex Mono"', '0123456789.'))
        ])
        if (cancelled || !visible) {
          starting = false
          return
        }
        renderer = module.createStickerScene(surface, sticker, () => {
          setReady(false)
        })
        setReady(true)
      } catch {
        // Keep the real heading visible when fonts or WebGL are unavailable.
        if (!cancelled) setReady(false)
      }
    }
    const start = () => {
      if (cancelled || renderer || starting || !visible || !wanted) return
      starting = true
      void initialize(element)
    }
    const want = () => {
      wanted = true
      start()
    }
    void afterPageSettles().then(want)
    element.addEventListener('pointerenter', want)
    element.addEventListener('pointerdown', want)
    const stopObserving = observeVisibility(element, (inView) => {
      visible = inView
      if (renderer) renderer.setVisible(inView)
      else start()
    })
    return () => {
      cancelled = true
      stopObserving()
      element.removeEventListener('pointerenter', want)
      element.removeEventListener('pointerdown', want)
      renderer?.dispose()
    }
  }, [post.title, sticker])

  return (
    <h1
      ref={heading}
      className={`article-sticker${ready ? ' is-ready' : ''}`}
      style={{
        aspectRatio: `${width} / ${height}`,
        width: `min(460px, calc(${width / height} * var(--sticker-max-height, 420px)))`
      }}
    >
      <span className={ready ? 'sr-only' : 'article-sticker__fallback'}>{post.title}</span>
    </h1>
  )
}
