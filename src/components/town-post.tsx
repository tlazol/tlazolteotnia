import type { ComponentProps } from 'react'
import type { Locale } from '#/lib/locale'
import { ArticleContent } from './article-content'

export function TownPost(props: ComponentProps<typeof ArticleContent>) {
  return <ArticleContent key={props.post.slug} {...props} />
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
