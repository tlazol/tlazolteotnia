import { describe, expect, it } from 'vitest'
import { codeClose, codeOpen, strongClose, strongOpen } from '#/lib/flash-reader'
import { getRevealEffect, scatter, splitForReveal } from '#/lib/flash-reveal'

const words = (units: ReturnType<typeof splitForReveal>) =>
  units.map((unit) =>
    unit.kind === 'word'
      ? unit.chars.map((char) => char.text).join('')
      : unit.kind === 'code'
        ? `<${unit.text}>`
        : unit.text
  )

describe('splitForReveal', () => {
  it('keeps closing punctuation with the word before and brackets with the word after', () => {
    const segment = (text: string) => text.match(/「|」|。|、|[^「」。、]+/g) ?? []
    expect(words(splitForReveal('「魔法」の手紙、届いた。', segment))).toEqual([
      '「魔法」',
      'の手紙、',
      '届いた。'
    ])
  })

  it('keeps every character in order, including emphasis, code, and line breaks', () => {
    const text = `A ${strongOpen}bold${strongClose}。\n${codeOpen}npm test${codeClose} ok`
    const units = splitForReveal(text)
    expect(words(units).join('')).toBe('A bold。\n<npm test> ok')
    const bold = units.flatMap((unit) => (unit.kind === 'word' ? unit.chars : []))
    expect(
      bold
        .filter((char) => char.strong)
        .map((char) => char.text)
        .join('')
    ).toBe('bold')
    expect(units.find((unit) => unit.kind === 'code')).toEqual({
      kind: 'code',
      text: 'npm test',
      strong: false
    })
  })
})

describe('reveal effects', () => {
  it('gives each card kind its own entrance', () => {
    expect(getRevealEffect('title')).toBe('letter')
    expect(getRevealEffect('heading')).toBe('slide')
    expect(getRevealEffect('text')).toBe('type')
    expect(getRevealEffect('text', true)).toBe('float')
  })

  it('scatters letters the same way every time', () => {
    expect(scatter(3)).toEqual(scatter(3))
    expect(scatter(3)).not.toEqual(scatter(4))
    expect(scatter(5).dy).toBeLessThan(0)
  })
})
