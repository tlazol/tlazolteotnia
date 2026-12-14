import type { Ref } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import type { Locale } from '#/lib/locale'
import type { SceneSize } from '#/lib/scene-math'
import { PixelIcon } from './island-icons'
import { TownPostLink } from './town-post-link'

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
} satisfies Record<Locale, unknown>

export function TownBubble({
  locale,
  post,
  newestSlug,
  bubble,
  onFirstPerson,
  onClose
}: {
  locale: Locale
  post: BlogPostSummary
  newestSlug?: string
  bubble: Ref<HTMLDivElement>
  onFirstPerson: () => void
  onClose: () => void
}) {
  const text = bubbleText[locale]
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
      <TownPostLink locale={locale} slug={post.slug}>
        <span className="town-bubble__title">{post.title}</span>
        <span className="town-bubble__description">{post.description}</span>
        <span className="town-bubble__read">
          {text.read} <span aria-hidden="true">↗</span>
        </span>
      </TownPostLink>
    </div>
  )
}
