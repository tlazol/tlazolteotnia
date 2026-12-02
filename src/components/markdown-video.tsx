import { createContext, useContext } from 'react'

export const VideoEnabled = createContext(true)

export function MarkdownVideo({ href, embedUrl }: { href: string; embedUrl: string }) {
  const enabled = useContext(VideoEnabled)
  return (
    <figure>
      {enabled && (
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="aspect-video w-full border-0"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={embedUrl}
          title="YouTube 動画プレーヤー"
        />
      )}
      <figcaption className="mt-2 text-sm">
        <a href={href}>YouTube で見る</a>
      </figcaption>
    </figure>
  )
}
