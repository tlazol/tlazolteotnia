import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArticleContent } from '#/components/article-content'
import {
  getEnglishBlogPosts,
  loadEnglishHomeData,
  loadEnglishPostData,
  loadHomeData,
  loadPostData
} from '#/lib/blog.server'
import { designResidents } from '#/lib/island-residents'
import { getEnglishPostHead, getPostHead } from '#/lib/seo'

describe('public article data', () => {
  it('loads and renders an article without visitor state or a database', () => {
    const result = loadPostData('react-router-renewal')
    expect(result).not.toBeNull()
    expect(Object.keys(result ?? {})).toEqual(['post', 'hasEnglish'])
    if (!result) throw new Error('Expected a published article')
    expect(result.post.slug).toBe('react-router-renewal')
    const html = renderToStaticMarkup(<ArticleContent post={result.post} />)
    expect(html).toContain(result.post.description)
    expect(html).not.toContain('読んだ気分を、絵文字でぽちっと。')
    expect(html).not.toContain('aria-label="リアクションを追加"')
  })

  it('shows the YouTube Shorts version at the top of the article', () => {
    const result = loadPostData('give-the-ai-precise-instructions')
    if (!result) throw new Error('Expected a published article')
    expect(result.post.youtubeShort).toBe('https://www.youtube.com/shorts/OsaolOHHW3M')

    const html = renderToStaticMarkup(<ArticleContent post={result.post} />)
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/OsaolOHHW3M"')
    expect(html).toContain('href="https://www.youtube.com/shorts/OsaolOHHW3M"')
    expect(html.indexOf('class="article-short"')).toBeGreaterThan(html.indexOf('</header>'))
    expect(html.indexOf('class="article-short"')).toBeLessThan(
      html.indexOf('class="markdown-body"')
    )
  })

  it('omits the Shorts player for posts without one', () => {
    const result = loadPostData('react-router-renewal')
    if (!result) throw new Error('Expected a published article')
    expect(renderToStaticMarkup(<ArticleContent post={result.post} />)).not.toContain(
      'article-short'
    )
  })

  it('returns null for an unknown article', () => {
    expect(loadPostData('missing-post')).toBeNull()
  })

  it('lists published articles without visitor state', () => {
    const result = loadHomeData()
    expect(Object.keys(result)).toEqual(['posts'])
    expect(result.posts.length).toBeGreaterThan(20)
    expect(result.posts.some((post) => post.slug === 'react-router-renewal')).toBe(true)
  })

  it('gives the English town only English posts, each with its Japanese resident', () => {
    const { posts, designPosts } = loadEnglishHomeData()
    expect(posts.map((post) => post.slug)).toEqual(getEnglishBlogPosts().map((post) => post.slug))
    expect(posts.every((post) => !('body' in post))).toBe(true)
    const japanese = designResidents(loadHomeData().posts)
    const english = designResidents(designPosts)
    for (const post of posts) expect(english.get(post.slug)).toEqual(japanese.get(post.slug))
  })

  it('serves English editions only for published originals', () => {
    expect(loadEnglishPostData('missing-post')).toBeNull()
    for (const post of getEnglishBlogPosts()) {
      expect(loadPostData(post.slug)?.hasEnglish).toBe(true)
      expect(loadEnglishPostData(post.slug)?.post.slug).toBe(post.slug)
    }
  })

  it('links a Japanese post to its English edition only when one exists', () => {
    const result = loadPostData('react-router-renewal')
    if (!result) throw new Error('Expected a published article')
    expect(renderToStaticMarkup(<ArticleContent post={result.post} />)).not.toContain('/en/blog/')
    expect(renderToStaticMarkup(<ArticleContent post={result.post} hasEnglish />)).toContain(
      'href="/en/blog/react-router-renewal" hrefLang="en" lang="en" aria-label="Read this post in English"'
    )
  })

  it('pairs the two editions with hreflang and keeps each canonical to itself', () => {
    const result = loadPostData('react-router-renewal')
    if (!result) throw new Error('Expected a published article')
    const alternates = [
      { rel: 'alternate', hrefLang: 'ja', href: 'https://0rga.org/blog/react-router-renewal' },
      { rel: 'alternate', hrefLang: 'en', href: 'https://0rga.org/en/blog/react-router-renewal' },
      {
        rel: 'alternate',
        hrefLang: 'x-default',
        href: 'https://0rga.org/blog/react-router-renewal'
      }
    ]

    expect(getPostHead(result.post)).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/blog/react-router-renewal' }
    ])
    expect(getPostHead(result.post, { hasEnglish: true })).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/blog/react-router-renewal' },
      ...alternates
    ])

    const english = getEnglishPostHead(result.post)
    expect(english).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/en/blog/react-router-renewal' },
      ...alternates
    ])
    expect(english.meta).toContainEqual({ property: 'og:locale', content: 'en_US' })
    expect(english.meta).toContainEqual({
      property: 'og:url',
      content: 'https://0rga.org/en/blog/react-router-renewal'
    })
  })
})
