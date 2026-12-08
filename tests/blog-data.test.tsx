import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ArticleContent } from '#/components/article-content'
import { loadHomeData, loadPostData } from '#/lib/blog.server'

describe('public article data', () => {
  it('loads and renders an article without visitor state or a database', () => {
    const result = loadPostData('react-router-renewal')
    expect(result).not.toBeNull()
    expect(Object.keys(result ?? {})).toEqual(['post'])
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
})
