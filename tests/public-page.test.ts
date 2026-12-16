import { describe, expect, it } from 'vitest'
import { type PageTemplate, publicPage } from '#/lib/public-page'
import { createHtmlSecurityHeaders } from '#/lib/security-headers'

const parts = [
  '<html><head><meta name="csp-nonce" content="',
  '"></head><body>島と記事 🏝<script nonce="',
  '"></script></body></html>'
]
const preload = '</assets/renderer.js>; rel=modulepreload'
const pages = new Map<string, PageTemplate>([
  ['/', { parts, preload }],
  ['/blog/sample', { parts }]
])

function get(path: string, method = 'GET') {
  return publicPage(new Request(new URL(path, 'https://0rga.org'), { method }), pages)
}

describe('prerendered documents', () => {
  it('gives each response a matching, unique nonce without changing the template', async () => {
    const responses = [get('/'), get('/blog/sample'), get('/')]
    const nonces = new Set()
    for (const response of responses) {
      if (!response) throw new Error('Missing page')
      const csp = response.headers.get('Content-Security-Policy')
      const nonce = csp?.match(/'nonce-([^']+)'/)?.[1]
      if (!nonce) throw new Error('Missing nonce')
      nonces.add(nonce)
      expect(await response.text()).toBe(parts.join(nonce))
      for (const [key, value] of Object.entries(createHtmlSecurityHeaders(nonce))) {
        expect(response.headers.get(key)).toBe(value)
      }
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8')
    }
    expect(nonces.size).toBe(responses.length)
    expect(responses[0]?.headers.get('Link')).toBe(preload)
    expect(responses[1]?.headers.has('Link')).toBe(false)
  })

  it('returns only headers for HEAD', () => {
    const response = get('/', 'HEAD')
    expect(response?.status).toBe(200)
    expect(response?.headers.has('Content-Security-Policy')).toBe(true)
    expect(response?.body).toBeNull()
  })

  it('leaves all other requests to the API, redirects or router', () => {
    for (const path of [
      '/?q=old',
      '/blog/sample?extra=1',
      '/blog',
      '/blog/unknown',
      '/api/island',
      '/api/island/ws',
      '/_serverFn/test'
    ]) {
      expect(get(path)).toBeUndefined()
    }
    expect(get('/', 'POST')).toBeUndefined()
    expect(get('/blog/sample', 'DELETE')).toBeUndefined()
  })
})
