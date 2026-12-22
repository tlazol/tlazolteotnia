import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AppError } from '#/components/error-page'
import { getHomeData } from '#/lib/blog.functions'
import { textFontsHref } from '#/lib/fonts'
import type { Locale } from '#/lib/locale'
import { routeTree } from '#/routeTree.gen'

vi.mock('../src/app.css?url', () => ({ default: '/app.css' }))
vi.mock('../src/stickers.css?url', () => ({ default: '/stickers.css' }))
vi.mock('virtual:title-fonts', () => ({
  default: { ja: '/assets/titles-ja.woff2', en: '/assets/titles-en.woff2' }
}))

vi.mock('#/lib/blog.functions', async () => {
  const { getRelatedPosts } = await import('#/lib/related-posts')
  const post = {
    slug: 'sample',
    title: 'Sample article',
    description: 'Sample description',
    date: '2026-10-01',
    tags: ['CSS', 'React'],
    body: 'Article body'
  }
  // Deliberately unsorted, with single-tag matches and a newer unrelated article.
  const posts = [
    { ...post, slug: 'old', date: '2020-01-01' },
    post,
    { ...post, slug: 'related', title: 'Related article', date: '2026-09-01' },
    { ...post, slug: 'unrelated', date: '2026-11-01', tags: ['SQL'] },
    { ...post, slug: 'css-only', date: '2026-10-02', tags: ['CSS', 'HTML'] },
    { ...post, slug: 'react-only', date: '2026-10-03', tags: ['React'] },
    { ...post, slug: 'untagged', tags: [] },
    { ...post, slug: 'revised', tags: ['Revised'], updated: '2026-11-20' }
  ]
  const english = [
    { ...post, title: 'English sample', updated: '2026-12-11', body: 'English body' },
    { ...post, slug: 'css-only', title: 'English CSS article' }
  ]
  return {
    getHomeData: vi.fn(async ({ data }: { data: Locale }) => ({
      posts: data === 'ja' ? posts : english
    })),
    getPostData: async ({ data }: { data: { slug: string; locale: Locale } }) => {
      if (data.slug === 'broken') throw new Error('Failed to load post')
      const catalog = data.locale === 'ja' ? posts : english
      const found = catalog.find((candidate) => candidate.slug === data.slug)
      return found
        ? {
            post: found,
            relatedPosts: getRelatedPosts(found, catalog),
            hasTranslation: english.some((entry) => entry.slug === found.slug)
          }
        : null
    }
  }
})

async function renderRoute(url: string) {
  const router = createRouter({
    routeTree,
    defaultErrorComponent: AppError,
    history: createMemoryHistory({ initialEntries: [url] })
  })
  await router.load()
  return renderToString(<RouterProvider router={router} />)
}

describe('post modal routes', () => {
  it.each([
    ['/', '記事一覧', '/blog/sample'],
    ['/en', 'Posts', '/en/blog/sample']
  ])('offers a native article menu before hydration at %s', async (url, label, path) => {
    const html = await renderRoute(url)
    const menu = html.match(/<details\b[^>]*>([\s\S]*?)<\/details>/)?.[1] ?? ''
    expect(menu.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)?.[1]).toContain(label)
    expect(menu).toContain(`href="${path}"`)
    expect(menu).not.toMatch(/<(?:div|section|a)\b[^>]*\shidden\b/)
  })

  it.each(['/', '/en'])(
    'keeps full font stylesheets out of the initial head at %s',
    async (url) => {
      const html = await renderRoute(url)
      const head = html.slice(0, html.indexOf('</head>'))
      expect(head).toMatch(/<link rel="preload" as="style" href="[^"]*&amp;text=/)
      expect(head).not.toContain(encodeURIComponent(textFontsHref))
      expect(head).not.toContain('as="font"')
    }
  )

  it.each([
    ['/', 'ja'],
    ['/blog/sample', 'ja'],
    ['/en', 'en'],
    ['/en/blog/sample', 'en']
  ])('declares the local title font for the edition at %s', async (path, locale) => {
    const html = await renderRoute(path)
    expect(html).toContain(`src:url(/assets/titles-${locale}.woff2)`)
    expect(html).not.toContain('WDXL%2BLubrifont')
  })

  it.each(['/blog/sample', '/en/blog/sample', '/about', '/en/privacy'])(
    'requests the full text fonts on a direct visit to %s',
    async (url) => {
      const html = await renderRoute(url)
      expect(html).toContain(`/load-fonts.js?href=${encodeURIComponent(textFontsHref)}`)
    }
  )

  it.each([
    [
      '/blog/broken',
      '/',
      '記事を閉じる',
      '記事を読み込めませんでした',
      '記事を読み込めませんでした。'
    ],
    [
      '/en/blog/broken',
      '/en',
      'Close the post',
      'Post could not be loaded',
      'This post could not be loaded.'
    ]
  ])(
    'renders the loader error at %s in a closable modal',
    async (url, home, close, title, details) => {
      const html = await renderRoute(url)
      expect(html).toContain('<dialog')
      expect(html).toContain(`<title>${title} | Tlazolteotnia</title>`)
      expect(html).toContain(details)
      expect(html).toContain(
        `<a href="${home}" class="post-modal__close"><span class="sr-only">${close}</span></a>`
      )
    }
  )

  it('renders the 404 page for missing articles', async () => {
    const html = await renderRoute('/blog/missing')
    expect(html.match(/<title>(.*?)<\/title>/g)).toEqual([
      '<title>ページが見つかりません | Tlazolteotnia</title>'
    ])
    expect(html).toContain('お探しのページが見つかりませんでした。')
  })

  it('renders the 404 page for malformed slugs', async () => {
    const html = await renderRoute('/blog/INVALID')
    expect(html).toContain('お探しのページが見つかりませんでした。')
  })

  it('keeps the English language and canonical URL for case-insensitive routes', async () => {
    const html = await renderRoute('/EN/BLOG/sample')
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('rel="canonical" href="https://0rga.org/en/blog/sample"')
    expect(html).toContain('hrefLang="en" href="https://0rga.org/en/blog/sample"')
  })

  it.each([
    ['/', '再試行'],
    ['/en', 'Retry']
  ])('localizes the retry action when the island loader fails at %s', async (url, retry) => {
    vi.mocked(getHomeData).mockRejectedValueOnce(new Error('Failed to load the island'))
    const html = await renderRoute(url)
    expect(html).toContain(`<button type="button">${retry}</button>`)
  })

  it('renders direct visits as the full article inside the modal', async () => {
    vi.mocked(getHomeData).mockClear()
    const html = await renderRoute('/blog/sample')
    expect(getHomeData).not.toHaveBeenCalled()
    expect(html).not.toContain('class="town-list"')
    expect(html.match(/<dialog\b/g)).toHaveLength(1)
    expect(html).not.toContain('<details')
    expect(html).not.toContain('記事ショート')
    expect(html).toContain('class="article-sticker__fallback">Sample article</span>')
    expect(html.match(/class="article-sticker"/g)).toHaveLength(1)
    expect(html).toContain('Article body')
    expect(html.replaceAll('<!-- -->', '')).toContain('<li>#CSS</li>')
    expect(html).not.toContain('?topic=')
  })

  it.each([
    ['/', '記事の住人がいる島'],
    ['/blog/sample', 'Sample article'],
    ['/en/blog/sample', 'English sample']
  ])('renders exactly one h1 on %s', async (url, heading) => {
    const html = (await renderRoute(url)).replaceAll('<!-- -->', '')
    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)]
    expect(h1s).toHaveLength(1)
    expect(h1s[0][1]).toContain(heading)
  })

  it('ignores old filter URLs and displays all articles without search controls', async () => {
    const html = await renderRoute('/?topic=missing&q=missing')
    expect(html).toContain('Sample article')
    expect(html).not.toContain('type="search"')
    expect(html).not.toContain('絞り込みを解除')
  })

  it('renders recommendations after the body as og-image links', async () => {
    const html = await renderRoute('/blog/sample')
    const article = html.slice(html.indexOf('<article>'), html.indexOf('</article>'))
    expect(article).toContain('あわせて読みたい')
    expect(article).toContain('href="/blog/related"')
    expect(article.indexOf('Article body')).toBeLessThan(article.indexOf('あわせて読みたい'))
    expect(article).not.toContain('href="/blog/sample"')
    expect([...article.matchAll(/href="\/blog\/([^"]+)"/g)].map((match) => match[1])).toEqual([
      'react-only',
      'css-only',
      'related',
      'old'
    ])
    expect(article).toContain('src="/images/og/related.png"')
    expect(article).toContain('alt="Related article"')
    // Only the og-image is shown; the title is exposed as alt text.
    expect(article).not.toContain('共通のタグ')
    expect(article).not.toContain('#HTML')
  })

  it.each(['unrelated', 'untagged'])(
    'hides recommendations for %s when no other published article shares a tag',
    async (slug) => {
      const html = await renderRoute(`/blog/${slug}`)
      expect(html).toContain('Article body')
      expect(html).not.toContain('あわせて読みたい')
    }
  )

  it('describes articles to search engines with canonical, article meta, and JSON-LD', async () => {
    const html = await renderRoute('/blog/revised')
    const head = html.slice(0, html.indexOf('</head>'))
    expect(head).toContain('<link rel="canonical" href="https://0rga.org/blog/revised"/>')
    expect(head).toContain('<meta property="og:site_name" content="Tlazolteotnia"/>')
    expect(head).toContain('<meta name="twitter:site" content="@0rga"/>')
    expect(head).toContain('<meta property="article:published_time" content="2026-10-01"/>')
    expect(head).toContain('<meta property="article:modified_time" content="2026-11-20"/>')
    expect(head).toContain('application/ld+json')

    const jsonLd = getJsonLd(head)
    expect(jsonLd).toMatchObject({
      '@type': 'BlogPosting',
      headline: 'Sample article',
      datePublished: '2026-10-01',
      dateModified: '2026-11-20',
      image: 'https://0rga.org/images/og/revised.png',
      keywords: ['Revised'],
      author: { '@type': 'Person', name: '0rga' }
    })
    expect(html).toContain('dateTime="2026-11-20"')
  })

  it('falls back to the publish date when an article has not been revised', async () => {
    const html = await renderRoute('/blog/sample')
    expect(getJsonLd(html)).toMatchObject({ dateModified: '2026-10-01' })
    expect(html).not.toContain('更新')
  })

  it('describes the home page as a Japanese website with a canonical URL', async () => {
    const html = await renderRoute('/')
    const head = html.slice(0, html.indexOf('</head>'))
    expect(head).toContain('<link rel="canonical" href="https://0rga.org/"/>')
    expect(head).toMatch(/<meta name="description" content="[^"]*技術ブログ/)
    expect(getJsonLd(head)['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual([
      'WebSite',
      'Person'
    ])
  })

  it.each([
    ['ja', '/blog/sample', 'en', '/en/blog/sample', 'Read this post in English'],
    ['en', '/en/blog/sample', 'ja', '/blog/sample', 'この記事を日本語で読む']
  ])('links the %s post to its translation', async (locale, path, other, target, label) => {
    const html = await renderRoute(path)
    expect(html).toContain(`<html lang="${locale}">`)
    const link = /<header class="article-heading">(<a [^>]*>)/.exec(html)?.[1]
    expect(link).toContain('class="article-translation-link"')
    expect(link).toContain(`href="${target}"`)
    expect(link).toContain(`hrefLang="${other}"`)
    expect(link).toContain(`lang="${other}"`)
    expect(link).toContain(`aria-label="${label}"`)
  })

  it('omits the translation link for untranslated posts', async () => {
    expect(await renderRoute('/blog/related')).not.toContain('article-translation-link')
  })

  it('renders English island controls and links to posts in a dialog', async () => {
    const html = await renderRoute('/en')
    expect(html).toContain('aria-label="Edit island"')
    expect(html).toContain('Sailing to the island')
    expect(html).toMatch(
      /<a(?=[^>]*href="\/en\/blog\/sample")(?=[^>]*aria-haspopup="dialog")[^>]*>/
    )
  })

  it('renders the English edition in the post modal of the English town', async () => {
    const html = await renderRoute('/en/blog/sample')
    expect(html).toContain('<html lang="en">')
    expect(html.match(/<dialog\b/g)).toHaveLength(1)
    expect(html).toMatch(
      /<a href="\/en" class="post-modal__close"><span[^>]*>Close the post<\/span><\/a>/
    )
    expect(html).toContain('<article lang="en">')
    expect(html).toContain('English body')
    expect(html).not.toContain('class="island-loading')
    expect(html).toContain('Updated')
    expect(html).toContain('aria-label="Tags"')
    expect(html).toContain('href="/blog/sample"')
    const related = html.slice(
      html.indexOf('<section class="related-posts"'),
      html.indexOf('</article>')
    )
    expect(getJsonLd(html).image).toBe('https://0rga.org/images/og/en/sample.png')
    expect(related).toContain('Related posts')
    expect(related).toContain('src="/images/og/en/css-only.png"')
    expect(related).toContain('class="related-posts__title">English CSS article</span>')
    expect(related).toContain('href="/en/blog/css-only"')
    expect(related).not.toContain('href="/blog/')
  })

  it('renders the 404 page for posts without an English edition', async () => {
    const html = await renderRoute('/en/blog/related')
    expect(html.match(/<title>(.*?)<\/title>/g)).toEqual([
      '<title>Page not found | Tlazolteotnia</title>'
    ])
    expect(html).toContain('The requested page could not be found.')
  })
})

function getJsonLd(html: string) {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)
  if (!match) throw new Error('JSON-LD is missing')
  return JSON.parse(
    match[1]
      .replaceAll('&quot;', '"')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&')
  )
}
