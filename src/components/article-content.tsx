import { Link } from '@tanstack/react-router'
import { useMemo } from 'react'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import { type Locale, localeRoutes, otherLocale } from '#/lib/locale'
import { getRelatedPosts } from '#/lib/related-posts'
import { resizedImage } from '#/lib/resized-image'
import { authorName, getBlogPostOgImagePath } from '#/lib/site'
import { ArticleSticker } from './article-sticker'
import { MarkdownBody } from './markdown-body'
import { TranslateMark } from './translate-mark'
import { ArticleShort } from './youtube-video'

// Related posts show their og-image at most 440px wide: one copy for screens
// at 1x, one for 2x and more.
const relatedImageWidths = [480, 960] as const

const labels = {
  ja: {
    updated: '更新',
    tags: 'タグ',
    related: 'あわせて読みたい',
    read: 'この記事を日本語で読む'
  },
  en: {
    updated: 'Updated',
    tags: 'Tags',
    related: 'Related posts',
    read: 'Read this post in English'
  }
} as const

export function ArticleContent({
  post,
  posts = [],
  locale = 'ja',
  hasTranslation = false
}: {
  post: BlogPost
  posts?: BlogPostSummary[]
  locale?: Locale
  hasTranslation?: boolean
}) {
  const text = labels[locale]
  const translationLocale = otherLocale(locale)
  const relatedPosts = useMemo(() => getRelatedPosts(post, posts), [post, posts])
  return (
    <article lang={locale === 'en' ? 'en' : undefined}>
      <header className="article-heading">
        {hasTranslation && (
          <Link
            className="article-translation-link"
            to={localeRoutes[translationLocale].post}
            params={{ slug: post.slug }}
            preload={false}
            hrefLang={translationLocale}
            lang={translationLocale}
            aria-label={labels[translationLocale].read}
            title={labels[translationLocale].read}
          >
            <TranslateMark to={translationLocale} />
          </Link>
        )}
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
        </p>
        <p className="article-description">{post.description}</p>
        <ul className="article-tags" aria-label={text.tags}>
          {post.tags.map((tag) => (
            <li key={tag}>#{tag}</li>
          ))}
        </ul>
      </header>
      {post.youtubeShort && (
        <ArticleShort locale={locale} url={post.youtubeShort} title={post.title} />
      )}
      <MarkdownBody body={post.body} locale={locale} imageLoading="lazy" />
      {relatedPosts.length > 0 && (
        <section className="related-posts" aria-labelledby="related-posts-heading">
          <h2 id="related-posts-heading">{text.related}</h2>
          <ul className="related-posts__list">
            {relatedPosts.map((related) => (
              <li key={related.slug}>
                <Link
                  to={localeRoutes[locale].post}
                  params={{ slug: related.slug }}
                  preload={false}
                >
                  <img
                    className="related-posts__image"
                    {...resizedImage(
                      getBlogPostOgImagePath(related.slug, locale),
                      relatedImageWidths
                    )}
                    sizes="(max-width: 500px) 88vw, 440px"
                    alt={locale === 'ja' ? related.title : ''}
                    width={1200}
                    height={630}
                    loading="lazy"
                    decoding="async"
                  />
                  {locale === 'en' && <span className="related-posts__title">{related.title}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  )
}
