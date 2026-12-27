import { describe, expect, it } from 'vitest'
import { getPublishedPosts } from '../src/lib/blog.server'
import { getBlogPostModifiedDate } from '../src/lib/blog-post'
import { createSitemapResponse } from '../src/lib/sitemap.server'

describe('sitemap', () => {
  it('lists the home page and every published post with its last significant change', async () => {
    const posts = getPublishedPosts('ja')
    const englishPosts = getPublishedPosts('en')
    const response = createSitemapResponse()
    const xml = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8')
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml.match(/<url>/g)).toHaveLength(posts.length + englishPosts.length + 7)
    expect(xml).toContain('<loc>https://0rga.org/</loc>')
    for (const post of posts) {
      expect(xml).toContain(
        `<url><loc>https://0rga.org/blog/${post.slug}</loc><lastmod>${getBlogPostModifiedDate(post)}</lastmod></url>`
      )
    }
    for (const post of englishPosts) {
      expect(xml).toContain(
        `<url><loc>https://0rga.org/en/blog/${post.slug}</loc><lastmod>${getBlogPostModifiedDate(post)}</lastmod></url>`
      )
    }
    for (const path of [
      '/en',
      '/about',
      '/privacy',
      '/en/about',
      '/en/privacy',
      '/app/buff-de-buff'
    ]) {
      expect(xml).toContain(`<loc>https://0rga.org${path}</loc>`)
    }
    expect(xml).not.toContain('<priority>')
    expect(xml).not.toContain('<changefreq>')
  })
})
