import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArticleContent } from '#/components/article-content'
import { getPublishedPosts, loadHomeData, loadPostData } from '#/lib/blog.server'
import { getResidentDesign } from '#/lib/island-resident-design'
import { getPostHead } from '#/lib/seo'

describe('public article data', () => {
  it('loads and renders an article without visitor state or a database', () => {
    const result = loadPostData('ja', 'react-router-renewal')
    expect(result).not.toBeNull()
    expect(Object.keys(result ?? {})).toEqual(['post', 'hasTranslation', 'relatedPosts'])
    if (!result) throw new Error('Expected a published article')
    expect(result.post.slug).toBe('react-router-renewal')
    expect(result.relatedPosts.length).toBeGreaterThan(0)
    for (const related of result.relatedPosts)
      expect(Object.keys(related)).toEqual(['slug', 'title'])
    const html = renderToStaticMarkup(<ArticleContent post={result.post} />)
    expect(html).toContain(result.post.description)
    expect(html).not.toContain('読んだ気分を、絵文字でぽちっと。')
    expect(html).not.toContain('aria-label="リアクションを追加"')
  })

  it('shows the YouTube Shorts version at the top of the article', () => {
    const result = loadPostData('ja', 'give-the-ai-precise-instructions')
    if (!result) throw new Error('Expected a published article')
    expect(result.post.youtubeShort).toBe('https://www.youtube.com/shorts/OsaolOHHW3M')

    const html = renderToStaticMarkup(<ArticleContent post={result.post} />)
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/OsaolOHHW3M"')
    expect(html).toContain('href="https://www.youtube.com/shorts/OsaolOHHW3M"')
    expect(renderToStaticMarkup(<ArticleContent post={result.post} locale="en" />)).toContain(
      'Watch on YouTube'
    )
    expect(html.indexOf('class="article-short"')).toBeGreaterThan(html.indexOf('</header>'))
    expect(html.indexOf('class="article-short"')).toBeLessThan(
      html.indexOf('class="markdown-body"')
    )
  })

  it('omits the Shorts player for posts without one', () => {
    const result = loadPostData('ja', 'react-router-renewal')
    if (!result) throw new Error('Expected a published article')
    expect(renderToStaticMarkup(<ArticleContent post={result.post} />)).not.toContain(
      'article-short'
    )
  })

  it('returns null for an unknown article', () => {
    expect(loadPostData('ja', 'missing-post')).toBeNull()
  })

  it('lists published articles without visitor state', () => {
    const result = loadHomeData('ja')
    expect(Object.keys(result)).toEqual(['posts'])
    expect(result.posts.length).toBeGreaterThan(20)
    expect(result.posts.some((post) => post.slug === 'react-router-renewal')).toBe(true)
  })

  it('gives the English town only English posts, each with its Japanese resident', () => {
    const english = loadHomeData('en')
    expect(Object.keys(english)).toEqual(['posts'])
    expect(english.posts.map((post) => post.slug)).toEqual(
      getPublishedPosts('en').map((post) => post.slug)
    )
    const originals = new Map(
      loadHomeData('ja').posts.map((post) => [post.slug, getResidentDesign(post)])
    )
    for (const post of english.posts) {
      expect(post).not.toHaveProperty('body')
      expect(getResidentDesign(post)).toEqual(originals.get(post.slug))
    }
  })

  it('serves English editions only for published originals', () => {
    expect(loadPostData('en', 'missing-post')).toBeNull()
    for (const post of getPublishedPosts('en')) {
      expect(loadPostData('ja', post.slug)?.hasTranslation).toBe(true)
      expect(loadPostData('en', post.slug)?.post.slug).toBe(post.slug)
    }
  })

  it('pairs the two editions with hreflang and keeps each canonical to itself', () => {
    const result = loadPostData('ja', 'react-router-renewal')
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

    expect(getPostHead('ja', result.post)).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/blog/react-router-renewal' }
    ])
    expect(getPostHead('ja', result.post, true)).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/blog/react-router-renewal' },
      ...alternates
    ])

    const english = getPostHead('en', result.post)
    expect(english).toHaveProperty('links', [
      { rel: 'canonical', href: 'https://0rga.org/en/blog/react-router-renewal' },
      ...alternates
    ])
    expect(english.meta).toContainEqual({
      'script:ld+json': expect.objectContaining({
        isPartOf: { '@id': 'https://0rga.org/en#website' }
      })
    })
    expect(english.meta).toContainEqual({ property: 'og:locale', content: 'en_US' })
    expect(english.meta).toContainEqual({
      property: 'og:url',
      content: 'https://0rga.org/en/blog/react-router-renewal'
    })
  })
})
