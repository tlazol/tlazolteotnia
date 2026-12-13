import { Link } from '@tanstack/react-router'
import type { MouseEvent, Ref } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import type { InfoLocale } from '#/lib/info-pages'
import type { SceneSize } from '#/lib/scene-math'
import { PixelIcon } from './island-icons'

// Above the resident's head when it fits, otherwise below its feet; always on screen.
export function placeTownBubble(
  point: { x: number; y: number; bottom: number },
  bubble: SceneSize,
  viewport: SceneSize
) {
  const left = Math.max(
    12,
    Math.min(viewport.width - bubble.width - 12, point.x - bubble.width / 2)
  )
  const above = point.y - bubble.height - 18 >= 76
  const top = Math.max(
    76,
    Math.min(
      viewport.height - bubble.height - 90,
      above ? point.y - bubble.height - 18 : point.bottom + 18
    )
  )
  return { left, top, above, tail: Math.max(22, Math.min(bubble.width - 22, point.x - left)) }
}

const bubbleText = {
  ja: { firstPerson: 'この住民の視点で見る', close: '吹き出しを閉じる', read: '記事を読む' },
  en: { firstPerson: "See through this resident's eyes", close: 'Close', read: 'Read the post' }
} satisfies Record<InfoLocale, unknown>

export function TownBubble({
  locale = 'ja',
  post,
  newestSlug,
  bubble,
  onFirstPerson,
  onClose,
  openPost
}: {
  locale?: InfoLocale
  post: BlogPostSummary
  newestSlug?: string
  bubble: Ref<HTMLDivElement>
  onFirstPerson: () => void
  onClose: () => void
  openPost: (event: MouseEvent<HTMLAnchorElement>) => void
}) {
  const text = bubbleText[locale]
  const content = (
    <>
      <span className="town-bubble__title">{post.title}</span>
      <span className="town-bubble__description">{post.description}</span>
      <span className="town-bubble__read">
        {text.read} <span aria-hidden="true">↗</span>
      </span>
    </>
  )
  return (
    <div ref={bubble} id="town-bubble" className="town-bubble" data-side="above" data-island-ui>
      <div className="town-bubble__meta">
        <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
        {post.slug === newestSlug && <span>NEW</span>}
        <button
          type="button"
          aria-label={text.firstPerson}
          title={text.firstPerson}
          onClick={onFirstPerson}
        >
          <PixelIcon name="camera" size={24} />
        </button>
        <button type="button" aria-label={text.close} onClick={onClose}>
          ×
        </button>
      </div>
      {locale === 'en' ? (
        <Link
          to="/en/blog/$slug"
          params={{ slug: post.slug }}
          preload={false}
          aria-haspopup="dialog"
          onClick={openPost}
        >
          {content}
        </Link>
      ) : (
        <Link
          to="/blog/$slug"
          params={{ slug: post.slug }}
          preload={false}
          aria-haspopup="dialog"
          onClick={openPost}
        >
          {content}
        </Link>
      )}
    </div>
  )
}
