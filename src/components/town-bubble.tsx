import type { Ref } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import type { Locale } from '#/lib/locale'
import { PixelIcon } from './island-icons'
import { TownPostLink } from './town-post-link'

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
      <div key={post.slug} className="town-bubble__content">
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
    </div>
  )
}
