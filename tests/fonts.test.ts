import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { displayFontHref, getDisplayFontScripts, getTextFontHead, textFontsHref } from '#/lib/fonts'

type FakeLink = { rel: string; href: string; getAttribute: (name: string) => string }

// Just enough of a document for public/load-fonts.js: existing links and appendChild.
function fakeDocument(scriptSrc: string, existing: string[] = []) {
  const links: FakeLink[] = []
  const createLink = (href = ''): FakeLink => {
    const link = { rel: 'stylesheet', href, getAttribute: () => link.href }
    return link
  }
  for (const href of existing) links.push(createLink(href))
  const appended: string[] = []
  const document = {
    currentScript: { src: `https://0rga.org${scriptSrc}` },
    querySelectorAll: () => links,
    createElement: () => createLink(),
    head: {
      append: (link: FakeLink) => {
        links.push(link)
        appended.push(link.href)
      }
    }
  }
  return { document, appended }
}

const loader = readFileSync(new URL('../public/load-fonts.js', import.meta.url), 'utf8')

describe('font loading', () => {
  it('preloads the text fonts and adds them from a first-party async script', () => {
    const head = getTextFontHead()
    expect(head.links).toContainEqual({ rel: 'preload', as: 'style', href: textFontsHref })
    expect(head.links.some((link) => link.rel === 'stylesheet')).toBe(false)
    expect(head.scripts).toEqual([
      { src: `/load-fonts.js?href=${encodeURIComponent(textFontsHref)}`, async: true }
    ])
  })

  it('keeps the display font out of the stylesheet every page loads', () => {
    expect(textFontsHref).not.toContain('Lubrifont')
    expect(displayFontHref).toContain('family=WDXL+Lubrifont+JP+N')
    for (const href of [textFontsHref, displayFontHref]) expect(href).toContain('display=swap')
  })

  it('adds the stylesheet named in its URL once', () => {
    const [script] = getDisplayFontScripts()
    const fresh = fakeDocument(script.src)
    runInNewContext(loader, { document: fresh.document, URL })
    expect(fresh.appended).toEqual([displayFontHref])

    const again = fakeDocument(script.src, [displayFontHref])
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
