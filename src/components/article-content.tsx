import { Link } from '@tanstack/react-router'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import { designResidents } from '#/lib/island-residents'
import { getRelatedPosts } from '#/lib/related-posts'
import { authorName, getBlogPostOgImagePath } from '#/lib/site'
import { ArticleSticker } from './article-sticker'
import { FlashReader } from './flash-reader'
import { MarkdownBody } from './markdown-body'

export function ArticleContent({
  post,
  posts = []
}: {
  post: BlogPost
  posts?: BlogPostSummary[]
}) {
  const relatedPosts = getRelatedPosts(post, posts)
  const recommendations = relatedPosts.slice(0, 2)
  if (recommendations.length < 2) {
    const excluded = new Set([post.slug, ...recommendations.map((item) => item.slug)])
    recommendations.push(
      ...posts.filter((item) => !excluded.has(item.slug)).slice(0, 2 - recommendations.length)
    )
  }
  // The same resident that stands for this article on the island reads it aloud.
  const resident = designResidents(
    posts.some((item) => item.slug === post.slug) ? posts : [...posts, post]
  ).get(post.slug)
  return (
    <FlashReader post={post} recommendations={recommendations} resident={resident}>
      <article>
        <header className="article-heading">
          <ArticleSticker post={post} />
          <p className="article-byline">
            <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
            {post.updated && (
              <span>
                更新 <time dateTime={post.updated}>{post.updated.replaceAll('-', '.')}</time>
              </span>
            )}
            <span>{authorName}</span>
          </p>
          <p className="article-description">{post.description}</p>
          <ul className="article-tags" aria-label="タグ">
            {post.tags.map((tag) => (
              <li key={tag}>#{tag}</li>
            ))}
          </ul>
        </header>
        <MarkdownBody body={post.body} />
        {relatedPosts.length > 0 && (
          <section className="related-posts" aria-labelledby="related-posts-heading">
            <h2 id="related-posts-heading">あわせて読みたい</h2>
            <ul className="related-posts__list">
              {relatedPosts.map((related) => (
                <li key={related.slug}>
                  <Link to="/blog/$slug" params={{ slug: related.slug }} preload={false}>
                    <img
                      className="related-posts__image"
                      src={getBlogPostOgImagePath(related.slug)}
                      alt={related.title}
                      width={1200}
                      height={630}
                      loading="lazy"
                      decoding="async"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </FlashReader>
  )
}
