const videoIdPattern = /^[\w-]{11}$/
const youtubeHosts = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com'])

export function getYouTubeEmbedUrlForId(videoId: string) {
  return `https://www.youtube-nocookie.com/embed/${videoId}`
}

/** Embeds a regular video URL (watch or youtu.be). Shorts URLs are not embedded inline. */
export function getYouTubeEmbedUrl(value: string) {
  const url = parseHttpUrl(value)
  if (!url) return undefined

  const videoId =
    url.hostname === 'youtu.be'
      ? url.pathname.slice(1)
      : (url.hostname === 'www.youtube.com' || url.hostname === 'youtube.com') &&
          url.pathname === '/watch'
        ? url.searchParams.get('v')
        : null

  return videoId && videoIdPattern.test(videoId) ? getYouTubeEmbedUrlForId(videoId) : undefined
}

/** The video ID of a YouTube Shorts URL such as https://youtube.com/shorts/<id>?si=... */
export function getYouTubeShortId(value: string) {
  const url = parseHttpUrl(value)
  if (!url || !youtubeHosts.has(url.hostname)) return undefined

  const match = /^\/shorts\/([\w-]{11})\/?$/.exec(url.pathname)
  return match?.[1]
}

/** Canonical Shorts URL without tracking parameters. */
export function getYouTubeShortUrl(videoId: string) {
  return `https://www.youtube.com/shorts/${videoId}`
}

function parseHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : undefined
  } catch {
    return undefined
  }
}
