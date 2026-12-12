// Images under /images/ go through Cloudflare's image transformations, which
// shrink them to the width shown and send WebP or AVIF where the browser takes
// them. Each width of each image counts once a month against the zone's free
// allowance of 5,000, so every caller keeps to a few fixed widths. If a
// transformation fails, for example past that allowance, Cloudflare redirects
// to the original file.
export function resizedImage(
  path: string,
  widths: readonly number[],
  enabled = import.meta.env.PROD
): { src: string; srcSet?: string } {
  if (!enabled || !path.startsWith('/images/') || !widths.length) return { src: path }
  const url = (width: number) =>
    `/cdn-cgi/image/width=${width},fit=scale-down,format=auto,onerror=redirect${path}`
  const src = url(widths[widths.length - 1])
  // With one width, leave out srcset: its width would set the image's size on
  // the page, and an image smaller than that width would show too small.
  if (widths.length === 1) return { src }
  return { src, srcSet: widths.map((width) => `${url(width)} ${width}w`).join(', ') }
}
