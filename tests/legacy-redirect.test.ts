import { describe, expect, it } from 'vitest'
import { getLegacyRedirect } from '#/lib/legacy-redirect'

describe('getLegacyRedirect', () => {
  it('moves old home filter URLs to the home page', () => {
    const response = getLegacyRedirect(new Request('https://0rga.org/?topic=%E8%BB%A2%E8%81%B7'))
    expect(response?.status).toBe(301)
    expect(response?.headers.get('Location')).toBe('https://0rga.org/')
  })

  it('drops both old parameters and keeps the others', () => {
    const response = getLegacyRedirect(
      new Request('https://0rga.org/?q=css&topic=CSS&utm_source=x')
    )
    expect(response?.headers.get('Location')).toBe('https://0rga.org/?utm_source=x')
  })

  it('leaves other URLs alone', () => {
    expect(getLegacyRedirect(new Request('https://0rga.org/'))).toBeUndefined()
    expect(getLegacyRedirect(new Request('https://0rga.org/blog/a?topic=CSS'))).toBeUndefined()
    expect(
      getLegacyRedirect(new Request('https://0rga.org/?topic=CSS', { method: 'POST' }))
    ).toBeUndefined()
  })
})
