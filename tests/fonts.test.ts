import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { editorFontText } from '#/components/island-toolbar'
import { townText } from '#/components/town-text'
import {
  getTextFontHead,
  loadEditorFonts,
  loadMenuFonts,
  loadTextFonts,
  textFontsHref
} from '#/lib/fonts'
import { localeRoutes, locales } from '#/lib/locale'

type FakeLink = { rel: string; href: string; getAttribute: (name: string) => string }

// Just enough of a document for the initial script and the on-demand loader.
function fakeDocument(scriptSrc: string, existing: string[] = []) {
  const links: FakeLink[] = []
  const createLink = (href = ''): FakeLink => {
    const link = {
      rel: 'stylesheet',
      href,
      sheet: href ? {} : null,
      getAttribute: () => link.href,
      addEventListener: (event: string, callback: () => void) => {
        if (event === 'load') callback()
      }
    }
    return link
  }
  for (const href of existing) links.push(createLink(href))
  const appended: string[] = []
  const append = (link: FakeLink, before: FakeLink | null = null) => {
    links.splice(before ? links.indexOf(before) : links.length, 0, link)
    appended.push(link.href)
  }
  const document = {
    currentScript: { src: `https://0rga.org${scriptSrc}` },
    querySelectorAll: () => links,
    createElement: () => createLink(),
    head: {
      append,
      insertBefore: append,
      querySelector: () => links.find((link) => link.href.includes('&text=')) ?? null
    }
  }
  return { document, appended, links }
}

const loader = readFileSync(new URL('../public/load-fonts.js', import.meta.url), 'utf8')

describe('font loading', () => {
  it.each(locales)('subsets the %s island fonts to the initial labels', (locale) => {
    const head = getTextFontHead(localeRoutes[locale].indexId)
    const [script] = head.scripts
    const page = fakeDocument(script.src)
    runInNewContext(loader, { document: page.document, URL })
    expect(page.appended).toHaveLength(1)
    const [href] = page.appended
    expect(head.links).toContainEqual({ rel: 'preload', as: 'style', href })
    const query = new URL(href).searchParams
    const { sailing, editor } = townText[locale]
    expect(query.get('text')).toBe([...new Set(`${sailing}${editor}NEW`)].join(''))
    expect(query.getAll('family')).toEqual(['IBM Plex Mono:wght@700', 'Noto Sans JP:wght@400..700'])
    expect(query.get('display')).toBe('swap')
  })

  it.each(locales)(
    'loads the %s editor labels once without the article font ranges',
    async (locale) => {
      const labels = editorFontText(locale)
      const page = fakeDocument('')
      vi.stubGlobal('document', page.document)
      try {
        await loadEditorFonts(labels)
        await loadEditorFonts(labels)
        expect(page.appended).toHaveLength(1)
        const [href] = page.appended
        const chars = new URL(href).searchParams.get('text')
        expect(chars).toBe([...new Set(labels)].join(''))
        const examples =
          locale === 'ja' ? '土地溶岩石真鍮盛る撤去' : 'LandLava rockBrassRaiseRemove'
        for (const char of `${examples}0123456789 /:,`) expect(chars).toContain(char)
      } finally {
        vi.unstubAllGlobals()
      }
    }
  )

  it('uses one stable set of characters across menu openings, even for long lists', async () => {
    const titles = [
      { title: 'A & B + #1? % 🎨', description: '非公開', slug: 'ignored' },
      { title: Array.from({ length: 450 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join('') }
    ]
    const page = fakeDocument('')
    vi.stubGlobal('document', page.document)
    try {
      await loadMenuFonts('記事一覧', titles)
      const urls = [...page.appended]
      expect(urls.length).toBeGreaterThan(1)
      const chars = urls
        .map((href) => {
          expect(href.length).toBeLessThan(2048)
          return new URL(href).searchParams.get('text')
        })
        .join('')
      expect(new Set(chars)).toEqual(
        new Set(`0123456789New記事一覧${titles[0].title}${titles[1].title}`)
      )
      expect(chars.length).toBe([...new Set(chars)].join('').length)
      await loadMenuFonts('記事一覧', [...titles].reverse())
      expect(page.appended).toEqual(urls)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('reuses the full fonts if an article was opened first', async () => {
    const page = fakeDocument('', [textFontsHref])
    vi.stubGlobal('document', page.document)
    try {
      await loadEditorFonts('test')
      await loadMenuFonts('test', [])
      expect(page.appended).toEqual([])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps the loaded subsets ahead of full fonts in CSS precedence', async () => {
    const page = fakeDocument('', ['https://fonts.googleapis.com/css2?family=Example&text=NEW'])
    vi.stubGlobal('document', page.document)
    try {
      await loadTextFonts()
      expect(page.links.map((link) => link.href)).toEqual([
        textFontsHref,
        'https://fonts.googleapis.com/css2?family=Example&text=NEW'
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('preloads the full text fonts on articles and adds them from a first-party async script', () => {
    const head = getTextFontHead(localeRoutes.ja.postId)
    expect(textFontsHref).not.toContain('text=')
    expect(textFontsHref).toContain('Noto+Sans+JP:wght@400..700')
    expect(head.links).toContainEqual({ rel: 'preload', as: 'style', href: textFontsHref })
    expect(head.links.some((link) => link.rel === 'stylesheet')).toBe(false)
    expect(head.scripts).toEqual([
      { src: `/load-fonts.js?href=${encodeURIComponent(textFontsHref)}`, async: true }
    ])
  })

  it('keeps the title font out of Google Fonts requests', () => {
    expect(textFontsHref).not.toContain('Lubrifont')
    expect(textFontsHref).toContain('display=swap')
  })

  it('adds the stylesheet named in its URL once', () => {
    const [script] = getTextFontHead(localeRoutes.ja.postId).scripts
    const fresh = fakeDocument(script.src)
    runInNewContext(loader, { document: fresh.document, URL })
    expect(fresh.appended).toEqual([textFontsHref])

    const again = fakeDocument(script.src, [textFontsHref])
    runInNewContext(loader, { document: again.document, URL })
    expect(again.appended).toEqual([])
  })

  it('ignores stylesheets from other hosts', () => {
    const page = fakeDocument(
      `/load-fonts.js?href=${encodeURIComponent('https://evil.test/a.css')}`
    )
    runInNewContext(loader, { document: page.document, URL })
    expect(page.appended).toEqual([])
  })
})
