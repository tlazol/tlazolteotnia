import { describe, expect, it } from 'vitest'
import { resizedImage } from '#/lib/resized-image'

describe('resizedImage', () => {
  it('serves resized copies through Cloudflare with a fallback to the original', () => {
    expect(resizedImage('/images/og/a.png', [480, 960], true)).toEqual({
      src: '/cdn-cgi/image/width=960,fit=scale-down,format=auto,onerror=redirect/images/og/a.png',
      srcSet:
        '/cdn-cgi/image/width=480,fit=scale-down,format=auto,onerror=redirect/images/og/a.png 480w, ' +
        '/cdn-cgi/image/width=960,fit=scale-down,format=auto,onerror=redirect/images/og/a.png 960w'
    })
  })

  it('leaves out srcset for a single width', () => {
    expect(resizedImage('/images/blog/b.jpg', [1600], true)).toEqual({
      src: '/cdn-cgi/image/width=1600,fit=scale-down,format=auto,onerror=redirect/images/blog/b.jpg'
    })
  })

  it('keeps the original path outside production and for other paths', () => {
    expect(resizedImage('/images/og/a.png', [480], false)).toEqual({ src: '/images/og/a.png' })
    expect(resizedImage('https://example.com/c.png', [480], true)).toEqual({
      src: 'https://example.com/c.png'
    })
  })
})
