import { describe, expect, it } from 'vitest'
import {
  buildFlashCards,
  codeClose,
  codeOpen,
  estimateFlashReadingMs,
  formatFlashDuration,
  getFlashCardDuration,
  strongClose,
  strongOpen
} from '../src/lib/flash-reader'

describe('buildFlashCards', () => {
  it('turns prose into title, heading, and text cards', () => {
    const cards = buildFlashCards(
      'タイトル',
      '## 見出し\n\n一文目。**二文目**。\n\n次の段落。\n\n- 項目A\n- 項目B\n'
    )

    expect(cards).toEqual([
      { kind: 'title', text: 'タイトル' },
      { kind: 'heading', text: '見出し' },
      { kind: 'text', text: `一文目。${strongOpen}二文目${strongClose}。` },
      { kind: 'text', text: '次の段落。' },
      {
        kind: 'list',
        ordered: false,
        items: [[{ kind: 'text', text: '項目A' }], [{ kind: 'text', text: '項目B' }]]
      }
    ])
  })

  it('keeps multiple lines of a quoted paragraph together', () => {
    const cards = buildFlashCards('t', '> まず、「本当！？」と聞く。\n次の文。')
    expect(cards.slice(1)).toEqual([
      { kind: 'text', text: 'まず、「本当！？」と聞く。\n次の文。', quote: true }
    ])
  })

  it('preserves emphasis and inline code within a paragraph', () => {
    const cards = buildFlashCards('t', '**まず、次に** `f("。")` を呼ぶ。')
    expect(cards.slice(1)).toEqual([
      {
        kind: 'text',
        text: `${strongOpen}まず、次に${strongClose} ${codeOpen}f("。")${codeClose} を呼ぶ。`
      }
    ])
  })

  it('keeps code, tables, and images as blocks that wait for the reader', () => {
    const cards = buildFlashCards(
      't',
      '```ts\nconst a = 1\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n![alt](/images/a.png)\n'
    )
    const blocks = cards.filter((card) => card.kind === 'block')

    expect(blocks.map((card) => card.label)).toEqual(['コード', '表', '画像'])
    expect(blocks.every((card) => getFlashCardDuration(card) === null)).toBe(true)
  })

  it('retains local screenshots for their captions and keeps mixed image paragraphs readable', () => {
    const cards = buildFlashCards(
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
      markdown: expect.stringContaining('次の画面です。')
    })
  })

  it('drops citation marks and stops at the references section', () => {
    const cards = buildFlashCards(
      't',
      '本文です。[[1]](#reference-1)\n\n## 参考文献\n\n1. <a id="reference-1"></a>[資料](https://example.com)\n'
    )

    expect(cards).toEqual([
      { kind: 'title', text: 't' },
      { kind: 'text', text: '本文です。' }
    ])
  })

  it('groups a nested list with its parent and retains the starting number', () => {
    const cards = buildFlashCards('t', '3. 三つ目\n   - 子項目\n4. 四つ目\n\n次の段落')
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
    const [plain, code] = buildFlashCards(
      't',
      '設定は default です。\n\n設定は `default` です。'
    ).slice(1)
    expect(getFlashCardDuration(code)).toBeGreaterThan(getFlashCardDuration(plain) ?? 0)
  })

  it('formats the estimate for the launcher', () => {
    expect(formatFlashDuration(34_000)).toBe('40秒')
    expect(formatFlashDuration(78_000)).toBe('1分')
    expect(formatFlashDuration(55_000)).toBe('1分')
    expect(estimateFlashReadingMs(buildFlashCards('t', '一文。'))).toBeGreaterThan(0)
  })
})
