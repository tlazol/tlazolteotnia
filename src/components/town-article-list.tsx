import { Link } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import type { InfoLocale } from '#/lib/info-pages'

const listText = {
  ja: {
    heading: '記事一覧',
    failed: '島を表示できないため、記事一覧を表示しています。',
    empty: '記事がありません。'
  },
  en: {
    heading: 'Posts',
    failed: "The island couldn't be shown, so here is the list of posts.",
    empty: 'No posts yet.'
  }
} satisfies Record<InfoLocale, unknown>

export function TownArticleList({
  locale = 'ja',
  posts,
  newestSlug,
  failed,
  openPost
}: {
  locale?: InfoLocale
  posts: BlogPostSummary[]
  newestSlug?: string
  failed: boolean
  openPost: (event: MouseEvent<HTMLAnchorElement>) => void
}) {
  const text = listText[locale]
  return (
    <section className="town-list" aria-labelledby="town-list-heading">
      <h2 id="town-list-heading">
        {text.heading} <small>{posts.length}</small>
      </h2>
      {failed && (
        <p role="status" className="town-list__status">
          {text.failed}
        </p>
      )}
      <div className="town-list__posts">
        {posts.map((post) =>
          locale === 'en' ? (
            <Link key={post.slug} to="/en/blog/$slug" params={{ slug: post.slug }} preload={false}>
              <span>{post.title}</span>
              {post.slug === newestSlug && <small>New</small>}
            </Link>
          ) : (
            <Link
              key={post.slug}
              to="/blog/$slug"
              params={{ slug: post.slug }}
              preload={false}
              aria-haspopup="dialog"
              onClick={openPost}
            >
              <span>{post.title}</span>
              {post.slug === newestSlug && <small>New</small>}
            </Link>
          )
        )}
        {!posts.length && <p role="status">{text.empty}</p>}
      </div>
    </section>
  )
}
