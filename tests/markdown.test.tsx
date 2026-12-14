import { readFile } from 'node:fs/promises'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MarkdownBody } from '../src/components/markdown-body'
import { parseBlogPost } from '../src/lib/blog-post'
import {
  getUnknownMarkdownTokenPolicy,
  isSafeMarkdownUrl,
  parseCodeInfo
} from '../src/lib/markdown'

describe('MarkdownBody', () => {
  it.each([
    '<https://www.youtube.com/watch?v=vDjW_dRyKXY>',
    'https://youtube.com/watch?v=vDjW_dRyKXY',
    'https://youtu.be/vDjW_dRyKXY'
  ])('embeds a standalone YouTube URL: %s', (markdown) => {
    const html = render(markdown)

    expect(html).toContain('<iframe')
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/vDjW_dRyKXY"')
    expect(html).toContain('title="YouTube 動画プレーヤー"')
    expect(html).toContain('referrerPolicy="strict-origin-when-cross-origin"')
    expect(html).toContain('allowFullScreen=""')
    expect(html).toContain('>YouTube で見る</a>')
    expect(html).not.toContain('<p><iframe')
  })

  it.each([
    '動画はこちら: <https://www.youtube.com/watch?v=vDjW_dRyKXY>',
    '[参考動画](https://www.youtube.com/watch?v=vDjW_dRyKXY)',
    '<https://www.youtube.com.evil.example/watch?v=vDjW_dRyKXY>',
    '<https://www.youtube.com/watch?v=invalid>',
    '<https://www.youtube.com/playlist?list=vDjW_dRyKXY>',
    '<https://example.com/watch?v=vDjW_dRyKXY>'
  ])('keeps ordinary links without embedding: %s', (markdown) => {
    const html = render(markdown)

    expect(html).not.toContain('<iframe')
    expect(html).toContain('<a href=')
  })

  it('uses English labels for inline videos and untitled diagrams in English posts', () => {
    const body = 'https://youtu.be/vDjW_dRyKXY\n\n```mermaid\nflowchart TD\nA --> B\n```'
    const html = renderToStaticMarkup(<MarkdownBody body={body} locale="en" />)
    expect(html).toContain('title="YouTube video player"')
    expect(html).toContain('>Watch on YouTube</a>')
    expect(html).toContain('<figcaption>Diagram</figcaption>')
  })

  it('renders paragraphs, inline formatting, lists, tables, quotes, rules, and breaks', () => {
    const html = render(
      'Text **bold** *em* ~~gone~~  \nline\n\n3. third\n\n> quote\n\n---\n\n| A |\n| - |\n| B |'
    )

    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<em>em</em>')
    expect(html).toContain('<del>gone</del>')
    expect(html).toContain('<br/>')
    expect(html).toContain('<ol start="3">')
    expect(html).toContain('<blockquote>')
    expect(html).toContain('<hr/>')
    expect(html).toContain('<div class="markdown-table"><table>')
  })

  it('enlarges table cells that contain only an emoji', () => {
    const html = render('| Skill | Rating |\n| - | - |\n| HTML | 🤗 |\n| CSS | 🙂 good |')

    expect(html).toContain('<td class="markdown-table__emoji">🤗</td>')
    expect(html).toContain('<td>🙂 good</td>')
  })

  it('renders numbered citations with matching reference anchors', () => {
    const html = render(
      'Claim.[[1]](#reference-1)\n\n<a id="reference-1"></a>[1] [Source](https://example.com)'
    )

    expect(html).toContain('<a href="#reference-1">[1]</a>')
    expect(html).toContain('id="reference-1"')
    expect(html).toContain('</span>[1] <a href="https://example.com">Source</a>')
  })

  it('keeps Mermaid descriptions readable during SSR and in feeds', () => {
    const html = render(
      '```mermaid\nflowchart TD\naccTitle: 問い合わせの流れ\naccDescr: 分類して返信する。\nA --> B\n```'
    )

    expect(html).toContain('<figure class="mermaid-diagram">')
    expect(html).toContain('<figcaption>問い合わせの流れ</figcaption>')
    expect(html).toContain('<p>分類して返信する。</p>')
    expect(html).not.toContain('A --&gt; B')
  })

  it('preserves reference anchors inside a compact ordered list', () => {
    const html = render(
      '1. <a id="reference-1"></a>[First](https://example.com/1)\n2. <a id="reference-2"></a>[Second](https://example.com/2)'
    )

    expect(html).toContain('<ol start="1"><li>')
    expect(html).toContain('id="reference-1"')
    expect(html).toContain('id="reference-2"')
    expect(html).not.toContain('<li><p>')
  })

  it('does not render raw HTML other than ID-only anchors', () => {
    const html = render('<script>alert(1)</script>\n\nText <b>unsafe</b> end')

    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<b>')
    expect(html).toContain('Text unsafe end')
  })

  it('rejects anchor markup with additional attributes or unsafe IDs', () => {
    const html = render(
      '<a id="bad" onclick="alert(1)"></a>\n\n<a id="bad" href="javascript:alert(1)"></a>\n\n<a id="bad&quote;"></a>'
    )

    expect(html).not.toContain('<span')
    expect(html).not.toContain('<a')
  })

  it('keeps text and alt text while rejecting unsafe link and image URLs', () => {
    const html = render(
      '[bad](javascript:alert(1)) ![alt](javascript:alert(1)) [invalid](https://[)'
    )

    expect(html).not.toContain('href=')
    expect(html).not.toContain('<img')
    expect(html).toContain('bad')
    expect(html).toContain('alt')
    expect(html).toContain('invalid')
  })

  it('renders relative, fragment, and allowed absolute URLs with image metadata', () => {
    const html = render(
      '[relative](/blog/post) [fragment](#part) [web](https://example.com) [mail](mailto:a@example.com) ![alt](/images/a.png "title")'
    )

    expect(html).toContain('href="/blog/post"')
    expect(html).toContain('href="#part"')
    expect(html).toContain('href="https://example.com"')
    expect(html).toContain('href="mailto:a@example.com"')
    expect(html).toContain('alt="alt"')
    expect(html).toContain('title="title"')
  })

  it('resolves relative links and images when a base URL is provided', () => {
    const html = render(
      '[post](/blog/post) [part](#part) ![image](/images/a.png)',
      'https://0rga.org/blog/current'
    )

    expect(html).toContain('href="https://0rga.org/blog/post"')
    expect(html).toContain('href="https://0rga.org/blog/current#part"')
    expect(html).toContain('src="https://0rga.org/images/a.png"')
  })

  it('clamps article headings to h2 through h6', () => {
    expect(render('# One\n\n###### Six')).toContain('<h2>One</h2>')
    expect(render('# One\n\n###### Six')).toContain('<h6>Six</h6>')
  })

  it('parses code aliases, filenames, plain text, and unknown languages', () => {
    expect(parseCodeInfo('js:app.js')).toEqual({ label: 'app.js', language: 'javascript' })
    expect(parseCodeInfo('console')).toEqual({ label: 'console', language: 'bash' })
    expect(parseCodeInfo('ts:app.ts')).toEqual({ label: 'app.ts', language: 'typescript' })
    expect(parseCodeInfo('tsx:app.tsx')).toEqual({ label: 'app.tsx', language: 'tsx' })
    expect(parseCodeInfo('sql')).toEqual({ label: 'sql', language: 'sql' })
    expect(parseCodeInfo('text')).toEqual({ label: 'text', language: undefined })
    expect(parseCodeInfo('unknown:file.xyz')).toEqual({ label: 'file.xyz', language: undefined })
    expect(render('```js:app.js\nconst value = 1\n```')).toContain('language-javascript')
    expect(render("```ts:app.ts\nconst value: string = 'ok'\n```")).toContain('language-typescript')
    expect(render('```unknown:file.xyz\nplain\n```')).toContain('<code>plain</code>')
  })

  it('preserves every line of source code in the server-rendered article and feeds', () => {
    const source = 'const first = 1\n\nconsole.log(first)'
    const html = render(['```js:example.js', source, '```'].join('\n'))
    expect(html).toContain('<figcaption class="code-block__label">example.js</figcaption>')
    expect(html).toContain(`<code class="language-javascript">${source}</code>`)
  })

  it('uses an explicit allowlist for URL protocols', () => {
    expect(isSafeMarkdownUrl('/relative')).toBe(true)
    expect(isSafeMarkdownUrl('tel:+81000000000')).toBe(true)
    expect(isSafeMarkdownUrl('data:text/html,test')).toBe(false)
    expect(isSafeMarkdownUrl('https://[')).toBe(false)
  })

  it('makes the unknown-token fallback explicit', () => {
    expect(getUnknownMarkdownTokenPolicy({ tokens: [] }, 'block')).toBe('render-children')
    expect(getUnknownMarkdownTokenPolicy({ text: 'kept' }, 'inline')).toBe('render-text')
    expect(getUnknownMarkdownTokenPolicy({}, 'block')).toBe('discard')
    expect(getUnknownMarkdownTokenPolicy({}, 'inline')).toBe('discard')
  })

  it('renders the major elements from a representative existing article', async () => {
    const source = await readFile('content/blog/ja/better-output-structure.md', 'utf8')
    const post = parseBlogPost(source, 'content/blog/ja/better-output-structure.md')
    const html = render(post.body)

    expect(html).toContain('<h2>')
    expect(html).toContain('<p>')
    expect(html.length).toBeGreaterThan(1_000)
  })

  it('lazy-loads article images without preloading them', () => {
    const html = renderToStaticMarkup(
      <MarkdownBody body="![図](/images/figure.png)" imageLoading="lazy" />
    )
    expect(html).toContain('loading="lazy"')
    expect(html).not.toContain('rel="preload"')
  })
})

function render(markdown: string, baseUrl?: string) {
  return renderToStaticMarkup(<MarkdownBody body={markdown} baseUrl={baseUrl} />)
}
