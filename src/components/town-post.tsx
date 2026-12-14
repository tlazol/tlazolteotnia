import { useLoaderData } from '@tanstack/react-router'
import type { BlogPost } from '#/lib/blog-post'
import { type Locale, localeRoutes } from '#/lib/locale'
import { ArticleContent } from './article-content'

export function TownPost({
  locale,
  post,
  hasTranslation
}: {
  locale: Locale
  post: BlogPost
  hasTranslation: boolean
}) {
  const posts = useLoaderData({
    from: localeRoutes[locale].townId,
    select: (catalog) => catalog.posts
  })
  return (
    <ArticleContent
      key={post.slug}
      locale={locale}
      post={post}
      posts={posts}
      hasTranslation={hasTranslation}
    />
  )
}

export function PostLoadError({ locale }: { locale: Locale }) {
  return (
    <p className="post-modal__status" role="alert">
      {locale === 'en'
        ? 'This post could not be loaded. Please try again later.'
        : '記事を読み込めませんでした。時間をおいてもう一度お試しください。'}
    </p>
  )
}
