import { createMemoryHistory, createRouter } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'
import { getDocumentLang } from '#/lib/locale'
import { requireRouteData } from '#/lib/route-helpers'
import { createCspNonce, createHtmlSecurityHeaders } from '#/lib/security-headers'
import { getLegacyBlogRedirect } from '#/routes/blog'
import { routeTree } from '#/routeTree.gen'

describe('TanStack route and server integration primitives', () => {
  it('redirects only the exact legacy blog URL with status 301', () => {
    expect(getLegacyBlogRedirect('/blog')).toMatchObject({ status: 301 })
    expect(getLegacyBlogRedirect('/BLOG')).toMatchObject({ status: 301 })
    expect(getLegacyBlogRedirect('/blog/')).toMatchObject({ status: 301 })
    expect(getLegacyBlogRedirect('/blog/react-router-renewal')).toBeUndefined()
  })

  it('serves the town and posts from the same layout without changing public URLs', () => {
    const router = createRouter({ routeTree, history: createMemoryHistory() })
    expect(router.routesByPath['/'].id).toBe('/_town/')
    expect(router.routesByPath['/blog/$slug'].id).toBe('/_town/blog/$slug')
    expect(router.routesById['/_town/blog/$slug'].parentRoute.id).toBe('/_town')
    expect(router.routesByPath['/privacy'].id).toBe('/privacy')
    expect(router.routesByPath['/about'].id).toBe('/about')
    expect(router.routesById['/en/privacy'].parentRoute.id).toBe('__root__')
    expect(router.routesById['/en/about'].parentRoute.id).toBe('__root__')
    // English editions open over the English town, the same way posts open over the Japanese one.
    expect(router.routesByPath['/en'].id).toBe('/en/_town/')
    expect(router.routesByPath['/en/blog/$slug'].id).toBe('/en/_town/blog/$slug')
    expect(router.routesById['/en/_town/blog/$slug'].parentRoute.id).toBe('/en/_town')
  })

  it('marks English pages with lang="en" and everything else with lang="ja"', () => {
    expect(getDocumentLang('/en/blog/some-post')).toBe('en')
    expect(getDocumentLang('/en')).toBe('en')
    expect(getDocumentLang('/EN/about')).toBe('en')
    expect(getDocumentLang('/English')).toBe('ja')
    expect(getDocumentLang('/blog/some-post')).toBe('ja')
    expect(getDocumentLang('/english-post')).toBe('ja')
  })

  it('creates a different CSP nonce for each request', () => {
    const first = createCspNonce()
    const second = createCspNonce()
    expect(first).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(second).not.toBe(first)
  })

  it('turns missing route resources into TanStack 404 responses', () => {
    expect(requireRouteData('present')).toBe('present')
    let thrown: unknown
    try {
      requireRouteData(null)
    } catch (error) {
      thrown = error
    }
    expect(thrown).toMatchObject({ isNotFound: true })
  })

  it('includes the nonce and all security headers in HTML responses', () => {
    const headers = createHtmlSecurityHeaders('request-nonce')
    expect(headers['Content-Security-Policy']).toContain("'nonce-request-nonce'")
    expect(headers['Content-Security-Policy']).toContain(
      "frame-src 'self' https://www.youtube-nocookie.com;"
    )
    expect(headers['Content-Security-Policy']).toMatch(
      /script-src [^;]*https:\/\/www\.googletagmanager\.com/
    )
    expect(headers['Content-Security-Policy']).toMatch(
      /connect-src [^;]*https:\/\/\*\.google-analytics\.com/
    )
    for (const host of [
      'https://analytics.google.com',
      'https://www.google.com',
      'https://stats.g.doubleclick.net'
    ]) {
      expect(headers['Content-Security-Policy']).toMatch(
        new RegExp(`connect-src [^;]*${host.replaceAll('.', '\\.')}( |;|$)`)
      )
    }
    expect(headers).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Strict-Transport-Security': 'max-age=31536000'
    })
  })
})
