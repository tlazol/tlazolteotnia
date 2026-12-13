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
        publicImagePaths: new Set(['/images/blog/image.png']),
        ogImageSlugs: new Set(['source', 'target'])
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
      publicImagePaths: new Set(),
      ogImageSlugs: new Set(['source'])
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
      publicImagePaths: new Set(),
      ogImageSlugs: new Set(['draft', 'orphan'])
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
      publicImagePaths: new Set(),
      ogImageSlugs: new Set(['source'])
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
      publicImagePaths: new Set(),
      ogImageSlugs: new Set(['original'])
    })

    expect(issues).toEqual([
      {
        path: 'content/blog/en/original.md',
        reference: '/blog/gone',
        message: 'linked public post does not exist'
      }
    ])
  })

  it('rejects English editions without a published original', () => {
    const draft = makePost('draft', 'Draft body.', true)
    const issues = validateContent({
      posts: [draft],
      translations: [
        makePost('draft', 'Body.', false, 'content/blog/en'),
        makePost('orphan', 'Body.', false, 'content/blog/en')
      ],
      publicImagePaths: new Set(),
      ogImageSlugs: new Set()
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
    const original = makePost('original', 'Body.', false, 'content/blog', ['AI エージェント'])
    const issues = validateContent({
      posts: [original],
      translations: [
        makePost('original', 'Body.', false, 'content/blog/en', ['AI エージェント', 'SSOT'])
      ],
      publicImagePaths: new Set(),
      ogImageSlugs: new Set(['original'])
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
  directory = 'content/blog',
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
