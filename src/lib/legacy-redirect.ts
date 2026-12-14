// The home page used to filter articles with `?topic=` and `?q=`. Those URLs were
// indexed as duplicates of the home page, so they now move permanently to the
// same path without the old parameters.
const legacyParams = ['topic', 'q']

export function isLegacyBlogIndex(pathname: string) {
  return /^\/blog\/?$/i.test(pathname)
}

export function getLegacyRedirect(request: Request): Response | undefined {
  if (request.method !== 'GET' && request.method !== 'HEAD') return
  const url = new URL(request.url)
  if (url.pathname !== '/') return
  if (!legacyParams.some((name) => url.searchParams.has(name))) return
  for (const name of legacyParams) url.searchParams.delete(name)
  return Response.redirect(url.toString(), 301)
}
