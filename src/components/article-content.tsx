import { Link } from '@tanstack/react-router'
import { marked } from 'marked'
import { useMemo } from 'react'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import { buildFlashCards } from '#/lib/flash-reader'
import type { ResidentDesign } from '#/lib/island-residents'
import { getArticleRecommendations } from '#/lib/related-posts'
import { authorName, getBlogPostOgImagePath } from '#/lib/site'
import { ArticleSticker } from './article-sticker'
import { FlashReader } from './flash-reader'
import { MarkdownBlocks } from './markdown-body'

export function ArticleContent({
  post,
  resident,
  posts = []
}: {
  post: BlogPost
  resident?: ResidentDesign
  posts?: BlogPostSummary[]
}) {
  const tokens = useMemo(() => marked.lexer(post.body), [post.body])
  const cards = useMemo(() => buildFlashCards(post.title, tokens), [post.title, tokens])
  const { relatedPosts, nextPosts } = useMemo(
    () => getArticleRecommendations(post, posts),
    [post, posts]
  )
  return (
    <FlashReader post={post} cards={cards} recommendations={nextPosts} resident={resident}>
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
        <MarkdownBlocks tokens={tokens} imageLoading="lazy" />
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
