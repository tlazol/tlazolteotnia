import { getYouTubeEmbedUrlForId, getYouTubeShortId } from '#/lib/youtube'

/** The post's YouTube Shorts version, shown as a vertical player at the top of the article. */
export function ArticleShort({ url, title }: { url: string; title: string }) {
  const videoId = getYouTubeShortId(url)
  if (!videoId) return null

  return (
    <figure className="article-short">
      <div className="article-short__frame">
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={getYouTubeEmbedUrlForId(videoId)}
          title={`ショート動画: ${title}`}
        />
      </div>
      <figcaption className="article-short__caption">
        この記事のショート動画 · <a href={url}>YouTube で見る</a>
      </figcaption>
    </figure>
  )
}
