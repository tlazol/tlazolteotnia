import { Link } from '@tanstack/react-router'
import { marked } from 'marked'
import { useMemo } from 'react'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import { getRelatedPosts } from '#/lib/related-posts'
import { resizedImage } from '#/lib/resized-image'
import { authorName, getBlogPostOgImagePath, getEnglishBlogPostPath } from '#/lib/site'
import { ArticleShort } from './article-short'
import { TranslateMark } from './translate-mark'
import { ArticleSticker } from './article-sticker'
import { MarkdownBlocks } from './markdown-body'

// Related posts show their og-image at most 440px wide: one copy for screens
// at 1x, one for 2x and more.
const relatedImageWidths = [480, 960] as const

const labels = {
  ja: { updated: '更新', tags: 'タグ', related: 'あわせて読みたい' },
  en: { updated: 'Updated', tags: 'Tags', related: 'Related posts' }
} as const

export function ArticleContent({
  post,
  posts = [],
  locale = 'ja',
  hasEnglish = false
}: {
  post: BlogPost
  posts?: BlogPostSummary[]
  /** 'en' renders the English edition, which links back to the Japanese original. */
  locale?: 'ja' | 'en'
  hasEnglish?: boolean
}) {
  const text = labels[locale]
  const tokens = useMemo(() => marked.lexer(post.body), [post.body])
  const relatedPosts = useMemo(() => getRelatedPosts(post, posts), [post, posts])
  return (
    <article lang={locale === 'en' ? 'en' : undefined}>
      <header className="article-heading">
        <ArticleSticker post={post} />
        <p className="article-byline">
          <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
          {post.updated && (
            <span>
              {text.updated}{' '}
              <time dateTime={post.updated}>{post.updated.replaceAll('-', '.')}</time>
            </span>
          )}
          <span>{authorName}</span>
          {locale === 'ja' && hasEnglish && (
            // A plain link: the English edition is its own page outside the town.
            <a
              className="article-translation-link"
              href={getEnglishBlogPostPath(post.slug)}
              hrefLang="en"
              lang="en"
              aria-label="Read this post in English"
              title="Read this post in English"
            >
              <TranslateMark />
            </a>
          )}
          {locale === 'en' && (
            <Link
              className="article-translation-link"
              to="/blog/$slug"
              params={{ slug: post.slug }}
              hrefLang="ja"
              preload={false}
              aria-label="Read the Japanese original"
              title="Read the Japanese original"
            >
              <TranslateMark to="ja" />
            </Link>
          )}
        </p>
        <p className="article-description">{post.description}</p>
        {locale === 'en' && (
          <p className="article-language">
            Translated from the{' '}
            <Link to="/blog/$slug" params={{ slug: post.slug }} hrefLang="ja" preload={false}>
              Japanese original
            </Link>
            .
          </p>
        )}
        <ul className="article-tags" aria-label={text.tags}>
          {/* English editions carry English tags in their own frontmatter. */}
          {post.tags.map((tag) => (
            <li key={tag}>#{tag}</li>
          ))}
        </ul>
      </header>
      {post.youtubeShort && <ArticleShort url={post.youtubeShort} title={post.title} />}
      <MarkdownBlocks tokens={tokens} imageLoading="lazy" />
      {relatedPosts.length > 0 && (
        <section className="related-posts" aria-labelledby="related-posts-heading">
          <h2 id="related-posts-heading">{text.related}</h2>
          <ul className="related-posts__list">
            {relatedPosts.map((related) => (
              <li key={related.slug}>
                <Link to="/blog/$slug" params={{ slug: related.slug }} preload={false}>
                  <img
                    className="related-posts__image"
                    {...resizedImage(getBlogPostOgImagePath(related.slug), relatedImageWidths)}
                    sizes="(max-width: 500px) 88vw, 440px"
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
  )
}
