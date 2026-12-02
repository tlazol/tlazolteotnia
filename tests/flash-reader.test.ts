import { marked } from 'marked'
import { describe, expect, it } from 'vitest'
import {
  buildFlashCards,
  getFlashCardDuration,
  getFlashScenes,
  getFlashTimeline
} from '../src/lib/flash-reader'

function compile(title: string, body: string) {
  return buildFlashCards(title, marked.lexer(body))
}

describe('buildFlashCards', () => {
  it('turns prose into title, heading, and text cards', () => {
    const cards = compile(
      'タイトル',
      '## 見出し\n\n一文目。**二文目**。\n\n次の段落。\n\n- 項目A\n- 項目B\n'
    )

    expect(cards).toEqual([
      { kind: 'title', text: 'タイトル' },
      { kind: 'heading', text: '見出し' },
      expect.objectContaining({ kind: 'text', text: '一文目。二文目。' }),
      { kind: 'text', text: '次の段落。' },
      {
        kind: 'list',
        ordered: false,
        items: [[{ kind: 'text', text: '項目A' }], [{ kind: 'text', text: '項目B' }]]
      }
    ])
  })

  it('keeps multiple lines of a quoted paragraph together', () => {
    const cards = compile('t', '> まず、「本当！？」と聞く。\n次の文。')
    expect(cards.slice(1)).toEqual([
      { kind: 'text', text: 'まず、「本当！？」と聞く。\n次の文。', quote: true }
    ])
  })

  it('preserves emphasis and inline code within a paragraph', () => {
    const cards = compile('t', '**まず、次に** `f("。")` を呼ぶ。')
    expect(cards.slice(1)).toEqual([
      expect.objectContaining({
        kind: 'text',
        text: 'まず、次に f("。") を呼ぶ。',
        hasCode: true,
        inline: expect.arrayContaining([
          expect.objectContaining({ type: 'strong' }),
          expect.objectContaining({ type: 'codespan' })
        ])
      })
    ])
  })

  it('keeps code, tables, and images as blocks that wait for the reader', () => {
    const cards = compile(
      't',
      '```ts\nconst a = 1\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n![alt](/images/a.png)\n'
    )
    const blocks = cards.filter((card) => card.kind === 'block')

    expect(blocks.map((card) => card.label)).toEqual(['コード', '表', '画像'])
    expect(blocks.every((card) => getFlashCardDuration(card) === null)).toBe(true)
  })

  it('retains local screenshots for their captions and keeps mixed image paragraphs readable', () => {
    const cards = compile(
      't',
      '![設定画面](/images/blog/settings.png)\n\n保存を選びます。\n\n次の画面です。 ![結果](/images/blog/result.png)'
    )
    expect(cards[1]).toMatchObject({
      kind: 'block',
      illustration: { src: '/images/blog/settings.png', alt: '設定画面' }
    })
    expect(cards[2]).toMatchObject({ kind: 'text', text: '保存を選びます。' })
    expect(cards[3]).toMatchObject({
      kind: 'block',
      token: expect.objectContaining({ raw: expect.stringContaining('次の画面です。') })
    })
  })

  it('drops citation marks and stops at the references section', () => {
    const cards = compile(
      't',
      '本文です。[[1]](#reference-1)\n\n## 参考文献\n\n1. <a id="reference-1"></a>[資料](https://example.com)\n'
    )

    expect(cards).toEqual([
      { kind: 'title', text: 't' },
      { kind: 'text', text: '本文です。' }
    ])
  })

  it('retains reference-style images inside links and list items', () => {
    const cards = compile(
      't',
      '[![図][diagram]](/full-size)\n\n- ![図][diagram]\n\n[diagram]: /images/diagram.png'
    )
    expect(cards[1]).toMatchObject({
      kind: 'block',
      label: '画像',
      token: { tokens: [{ href: '/full-size', tokens: [{ href: '/images/diagram.png' }] }] }
    })
    expect(cards[2]).toMatchObject({ kind: 'list', items: [[{ kind: 'block', label: '画像' }]] })
    expect(getFlashCardDuration(cards[2])).toBeNull()
  })

  it('retains a local link label and a literal private-use character', () => {
    expect(compile('t', '[手順](#steps) 文字\uE000')).toMatchObject([
      { kind: 'title' },
      {
        kind: 'text',
        text: '手順 文字\uE000',
        inline: [{ type: 'link', href: '#steps' }, { type: 'text' }]
      }
    ])
  })

  it('skips only the bibliography section and keeps later sections', () => {
    const cards = compile(
      't',
      '## 参考になった点\n\n本文\n\n## 参考文献\n\n### 洋書\n\n注\n\n## 付録\n\n例'
    )
    expect(cards.flatMap((card) => ('text' in card ? [card.text] : []))).toEqual([
      't',
      '参考になった点',
      '本文',
      '付録',
      '例'
    ])
  })

  it('uses the image in following captions until a chapter boundary', () => {
    const cards = compile(
      't',
      '![図](/images/diagram.png)\n\nキャプション\n\n## 別の節\n\n次の段落'
    )
    const scenes = getFlashScenes(cards)
    expect(scenes[2]).toEqual({
      chapterIndex: 0,
      illustration: { src: '/images/diagram.png', alt: '図' }
    })
    expect(scenes[4]).toEqual({ chapterIndex: 3, illustration: undefined })
  })

  it('groups a nested list with its parent and retains the starting number', () => {
    const cards = compile('t', '3. 三つ目\n   - 子項目\n4. 四つ目\n\n次の段落')
    expect(cards.slice(1)).toEqual([
      {
        kind: 'list',
        ordered: true,
        start: 3,
        items: [
          [
            { kind: 'text', text: '三つ目' },
            { kind: 'list', ordered: false, items: [[{ kind: 'text', text: '子項目' }]] }
          ],
          [{ kind: 'text', text: '四つ目' }]
        ]
      },
      { kind: 'text', text: '次の段落' }
    ])
    expect(getFlashCardDuration(cards[1])).toBeGreaterThan(getFlashCardDuration(cards[2]) ?? 0)
  })
})

describe('timing', () => {
  it('gives longer cards more time and scales with speed', () => {
    const short = { kind: 'text', text: 'ばんざい！' } as const
    const long = { kind: 'text', text: 'あ'.repeat(30) } as const

    expect(getFlashCardDuration(long)).toBeGreaterThan(getFlashCardDuration(short) ?? 0)
    expect(getFlashCardDuration(long, 'fast')).toBeLessThan(getFlashCardDuration(long) ?? 0)
    expect(getFlashCardDuration(long, 'slow')).toBeGreaterThan(getFlashCardDuration(long) ?? 0)
  })

  it('allows time to read long headings and inline code', () => {
    const duration = (text: string) => getFlashCardDuration({ kind: 'heading', text }) ?? 0
    expect(duration('見出し')).toBeLessThan(duration('読み終えるまでに時間がかかる長い見出し'))
    const [plain, code] = compile('t', '設定は default です。\n\n設定は `default` です。').slice(1)
    expect(getFlashCardDuration(code)).toBeGreaterThan(getFlashCardDuration(plain) ?? 0)
  })

  it('estimates remaining time at every position, including manual blocks and the end', () => {
    const cards = compile('t', '一文。\n\n```txt\na\n```')
    const { durations, remainingMs } = getFlashTimeline(cards, 'normal')
    expect(durations).toEqual(cards.map((card) => getFlashCardDuration(card)))
    expect(remainingMs.slice(2)).toEqual([5000, 0])
    expect(remainingMs[0] - remainingMs[1]).toBe(durations[0])
    expect(remainingMs[1] - remainingMs[2]).toBe(durations[1])
  })
})
