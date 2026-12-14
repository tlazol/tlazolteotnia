import { describe, expect, it } from 'vitest'
import { type BlogPostRecord, parseBlogPost } from '../src/lib/blog-post'
import { validateContent } from '../src/lib/content-validation'

describe('content validation', () => {
  it('accepts valid public links and existing images while ignoring code fences', () => {
    const post = makePost(
      'source',
      '[Target](/blog/target)\n\n![Image](/images/blog/image.png)\n\n```md\n[Missing](/blog/missing)\n```'
    )
    const target = makePost('target', 'Target body.')

    expect(
      validateContent({
        posts: [post, target],
        publicImagePaths: new Set([
          '/images/blog/image.png',
          '/images/og/source.png',
          '/images/og/target.png'
        ])
      })
    ).toEqual([])
  })

  it('reports missing and draft links without duplicate messages', () => {
    const source = makePost(
      'source',
      '[Missing](/blog/missing) [again](/blog/missing) [Draft](/blog/draft)'
    )
    const draft = makePost('draft', 'Draft body.', true)
    const issues = validateContent({
      posts: [source, draft],
      publicImagePaths: new Set(['/images/og/source.png'])
    })

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reference: '/blog/missing',
          message: expect.stringContaining('does not exist')
        }),
        expect.objectContaining({
          reference: '/blog/draft',
          message: expect.stringContaining('draft')
        })
      ])
    )
    expect(issues.filter((issue) => issue.reference === '/blog/missing')).toHaveLength(1)
  })

  it('reports missing local images, missing OG images, orphan OG images, and draft OG images', () => {
    const published = makePost('published', '![Missing](/images/blog/missing.png)')
    const draft = makePost('draft', 'Draft body.', true)
    const issues = validateContent({
      posts: [published, draft],
      publicImagePaths: new Set(['/images/og/draft.png', '/images/og/orphan.png'])
    })

    expect(issues.map((issue) => issue.message)).toEqual(
      expect.arrayContaining([
        'local image does not exist',
        'OG image is missing',
        'draft posts must not have OG images',
        'OG image has no published post'
      ])
    )
  })

  it('rejects unsafe external protocols without network access', () => {
    const post = makePost('source', '[unsafe](javascript:alert(1))')
    const issues = validateContent({
      posts: [post],
      publicImagePaths: new Set(['/images/og/source.png'])
    })

    expect(issues[0]?.message).toContain('protocol is not allowed')
  })
})

describe('translation validation', () => {
  it('accepts an English edition of a published post and checks its links', () => {
    const original = makePost('original', 'Body.')
    const translation = makePost('original', '[Gone](/blog/gone)', false, 'content/blog/en')
    const issues = validateContent({
      posts: [original],
      translations: [translation],
      publicImagePaths: new Set(['/images/og/original.png', '/images/og/en/original.png'])
    })

    expect(issues).toEqual([
      {
        path: 'content/blog/en/original.md',
        reference: '/blog/gone',
        message: 'linked public post does not exist'
      }
    ])
  })

  it('resolves links to the edition named in the URL', () => {
    const source = makePost('source', '[English](/en/blog/live/?ref=test#section)')
    const originals = ['live', 'draft', 'untranslated'].map((slug) => makePost(slug, 'Body.'))
    const issues = validateContent({
      posts: [source, ...originals],
      translations: [
        makePost('draft', 'Body.', true, 'content/blog/en'),
        makePost(
          'live',
          '[Draft](/en/blog/draft) [Missing](/en/blog/untranslated)',
          false,
          'content/blog/en'
        )
      ],
      publicImagePaths: new Set([
        '/images/og/source.png',
        '/images/og/live.png',
        '/images/og/draft.png',
        '/images/og/untranslated.png',
        '/images/og/en/live.png'
      ])
    })

    expect(issues.map(({ reference, message }) => [reference, message])).toEqual([
      ['/en/blog/draft', 'link points to a draft post'],
      ['/en/blog/untranslated', 'linked public post does not exist']
    ])
  })

  it('resolves links against the current edition, including relative and same-site URLs', () => {
    const source = makePost('source', 'Body.')
    const other = makePost('other', 'Body.')
    const translation = makePost(
      'source',
      [
        '[self](#section) [query](?ref=test) [valid](../../blog/other/)',
        '[missing translation](./other?ref=test#section) [encoded](/%65n/%62log/other)',
        '[missing post](https://0rga.org/blog/gone) [case](/EN/BLOG/SOURCE)',
        '[invalid encoding](/en/blog/%ff) [no English index](/en/blog)',
        '[home](/BLOG/) [external](https://example.org/en/blog/missing)'
      ].join('\n'),
      false,
      'content/blog/en'
    )
    const issues = validateContent({
      posts: [source, other],
      translations: [translation],
      publicImagePaths: new Set([
        '/images/og/source.png',
        '/images/og/other.png',
        '/images/og/en/source.png'
      ])
    })
    expect(issues.map((issue) => issue.reference).sort()).toEqual(
      [
        './other?ref=test#section',
        '/%65n/%62log/other',
        '/EN/BLOG/SOURCE',
        '/en/blog',
        '/en/blog/%ff',
        'https://0rga.org/blog/gone'
      ].sort()
    )
  })

  it('rejects English editions without a published original', () => {
    const draft = makePost('draft', 'Draft body.', true)
    const issues = validateContent({
      posts: [draft],
      translations: [
        makePost('draft', 'Body.', false, 'content/blog/en'),
        makePost('orphan', 'Body.', false, 'content/blog/en')
      ],
      publicImagePaths: new Set()
    })

    expect(issues).toEqual([
      {
        path: 'content/blog/en/draft.md',
        reference: 'draft',
        message: 'translation of a draft post'
      },
      {
        path: 'content/blog/en/orphan.md',
        reference: 'orphan',
        message: 'translation has no published original'
      }
    ])
  })

  it('rejects English editions that keep Japanese tags', () => {
    const original = makePost('original', 'Body.', false, 'content/blog/ja', ['AI エージェント'])
    const issues = validateContent({
      posts: [original],
      translations: [
        makePost('original', 'Body.', false, 'content/blog/en', ['AI エージェント', 'SSOT'])
      ],
      publicImagePaths: new Set(['/images/og/original.png', '/images/og/en/original.png'])
    })

    expect(issues).toEqual([
      {
        path: 'content/blog/en/original.md',
        reference: 'AI エージェント',
        message: 'English edition tags must be in English'
      }
    ])
  })
})

function makePost(
  slug: string,
  body: string,
  draft = false,
  directory = 'content/blog/ja',
  tags: string[] = []
): BlogPostRecord {
  return parseBlogPost(
    [
      '---',
      `title: "${slug}"`,
      'date: "2026-05-15"',
      'description: "Description"',
      `tags: ${JSON.stringify(tags)}`,
      `draft: ${draft}`,
      '---',
      body
    ].join('\n'),
    `${directory}/${slug}.md`
  )
}
