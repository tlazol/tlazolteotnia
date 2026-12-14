import type { Locale } from '#/lib/locale'
import { getYouTubeEmbedUrlForId, getYouTubeShortId } from '#/lib/youtube'

const labels = {
  ja: {
    player: 'YouTube 動画プレーヤー',
    short: 'ショート動画',
    caption: 'この記事のショート動画',
    watch: 'YouTube で見る'
  },
  en: {
    player: 'YouTube video player',
    short: 'Short video',
    caption: 'A short video about this post',
    watch: 'Watch on YouTube'
  }
}

function YouTubePlayer({
  src,
  title,
  className
}: {
  src: string
  title: string
  className?: string
}) {
  return (
    <iframe
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      className={className}
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      src={src}
      title={title}
    />
  )
}

export function MarkdownVideo({
  href,
  embedUrl,
  locale
}: {
  href: string
  embedUrl: string
  locale: Locale
}) {
  const text = labels[locale]
  return (
    <figure>
      <YouTubePlayer src={embedUrl} title={text.player} className="aspect-video w-full border-0" />
      <figcaption className="mt-2 text-sm">
        <a href={href}>{text.watch}</a>
      </figcaption>
    </figure>
  )
}

export function ArticleShort({
  url,
  title,
  locale
}: {
  url: string
  title: string
  locale: Locale
}) {
  const videoId = getYouTubeShortId(url)
  if (!videoId) return null
  const text = labels[locale]
  return (
    <figure className="article-short">
      <div className="article-short__frame">
        <YouTubePlayer src={getYouTubeEmbedUrlForId(videoId)} title={`${text.short}: ${title}`} />
      </div>
      <figcaption className="article-short__caption">
        {text.caption} · <a href={url}>{text.watch}</a>
      </figcaption>
    </figure>
  )
}
