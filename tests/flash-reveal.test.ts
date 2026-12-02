import { describe, expect, it } from 'vitest'
import { getRevealEffect, revealCharacters, splitForReveal } from '#/lib/flash-reveal'

describe('splitForReveal', () => {
  it('keeps closing punctuation with the word before and brackets with the word after', () => {
    const segment = (text: string) => text.match(/「|」|。|、|[^「」。、]+/g) ?? []
    expect(splitForReveal('「魔法」の手紙、届いた。', segment)).toEqual([
      '「魔法」',
      'の手紙、',
      '届いた。'
    ])
  })

  it('keeps spaces and breaks in the original order', () => {
    const text = '手順 1。\n  次。'
    expect(splitForReveal(text).join('')).toBe(text)
  })

  it('animates emoji sequences and combining marks as whole graphemes', () => {
    expect(revealCharacters('👍🏽か\u3099👨‍👩‍👧')).toEqual(['👍🏽', 'か\u3099', '👨‍👩‍👧'])
  })
})

describe('reveal effects', () => {
  it('gives each card kind its own entrance', () => {
    expect(getRevealEffect('heading')).toBe('slide')
    expect(getRevealEffect('text')).toBe('type')
    expect(getRevealEffect('text', true)).toBe('float')
  })
})
