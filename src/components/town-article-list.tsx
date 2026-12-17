import type { TownPostSummary } from '#/lib/blog-post'
import type { Locale } from '#/lib/locale'
import { TownPostLink } from './town-post-link'

export const listText = {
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
} satisfies Record<Locale, unknown>

export function TownArticleList({
  locale,
  posts,
  newestSlug,
  failed
}: {
  locale: Locale
  posts: TownPostSummary[]
  newestSlug?: string
  failed: boolean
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
        {posts.map((post) => (
          <TownPostLink key={post.slug} locale={locale} slug={post.slug}>
            <span>{post.title}</span>
            {post.slug === newestSlug && <small>New</small>}
          </TownPostLink>
        ))}
        {!posts.length && <p role="status">{text.empty}</p>}
      </div>
    </section>
  )
}
