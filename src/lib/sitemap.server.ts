import { getPublishedPosts } from '#/lib/blog.server'
import { buffDeBuffPath, buffDeBuffUpdatedAt } from '#/lib/buff-de-buff/page'
import { infoPagePaths, infoPages, infoPageUpdatedAt } from '#/lib/info-pages'
import { localeRoutes, locales } from '#/lib/locale'
import { getBlogPostModifiedDate, getLatestPostModifiedDate } from '#/lib/post-dates'
import { getAbsoluteUrl, getBlogPostUrl } from '#/lib/site'

let document: string | undefined

export function createSitemapResponse() {
  document ??= buildSitemap()

  return new Response(document, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
      'Content-Type': 'application/xml; charset=utf-8'
    }
  })
}

function buildSitemap() {
  const towns = locales.flatMap((locale) => {
    const posts = getPublishedPosts(locale)
    return [
      { loc: getAbsoluteUrl(localeRoutes[locale].home), lastmod: getLatestPostModifiedDate(posts) },
      ...posts.map((post) => ({
        loc: getBlogPostUrl(post.slug, locale),
        lastmod: getBlogPostModifiedDate(post)
      }))
    ]
  })
  const info = infoPages.flatMap((page) =>
    locales.map((locale) => ({
      loc: getAbsoluteUrl(infoPagePaths[page][locale]),
      lastmod: infoPageUpdatedAt[page]
    }))
  )

  const apps = [{ loc: getAbsoluteUrl(buffDeBuffPath), lastmod: buffDeBuffUpdatedAt }]

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...towns, ...info, ...apps].map(
      ({ loc, lastmod }) =>
        `  <url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
    ),
    '</urlset>',
    ''
  ].join('\n')
}

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
