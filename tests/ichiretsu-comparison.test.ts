import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Comparison } from '#/components/ichiretsu/comparison'
import { attempt, compareAttempts } from '#/lib/ichiretsu/comparison'
import { type Battle, simulate } from '#/lib/ichiretsu/engine'
import { getUnit } from '#/lib/ichiretsu/units'

const form = { name: '的', art: 'slime', hp: 12, acts: [] }
const fight: Battle = { forms: [form, { ...form, hp: 26 }], hp: 30, rounds: 1 }

function play(...order: string[]) {
  const result = simulate(fight, order.map(getUnit), true)
  return attempt(fight, order, result)
}

describe('comparing successive attempts', () => {
  it('marks changes in an incomplete roster without predicting a result for it', () => {
    const previous = play('swordsman', 'priest', 'warrior')
    const compare = (order: string[]) =>
      renderToStaticMarkup(
        createElement(Comparison, { previous, order, close: () => {}, restore: () => {} })
      )
    const changed = compare(['priest', 'swordsman'])
    expect(changed).toContain('編成中')
    expect(changed).toContain('敵の残りHP 2')
    expect(changed.match(/data-changed/g)).toHaveLength(3)
    expect(changed).toContain('前回の編成に戻す')
    expect(compare(previous.order)).not.toContain('前回の編成に戻す')
  })

  it('counts all forms and stores only the order and the outcome', () => {
    const last = play('priest', 'warrior')
    const current = play('swordsman', 'priest', 'warrior')
    expect(last).toEqual({ order: ['priest', 'warrior'], turns: 2, won: false, left: 26 })
    expect(current.left).toBe(2)
    expect(compareAttempts(last, current)).toBe('敵の残りHPが24減った')
    expect(compareAttempts(current, last)).toBe('敵の残りHPが24増えた')
    expect(compareAttempts(current, current)).toBe('敵の残りHPは同じ')
  })

  it('compares turn counts only when both attempts won', () => {
    const loss = play('warrior')
    const win = play('swordsman', 'mentor', 'warrior')
    const slow = play('swordsman', 'priest', 'mentor', 'warrior')
    expect(compareAttempts(loss, win)).toBe('前回は敗北')
    expect(compareAttempts(win, loss)).toBe('前回は3ターンで勝利')
    expect(compareAttempts(win, slow)).toBe('1ターン遅くなった')
    expect(compareAttempts(slow, win)).toBe('1ターン早くなった')
    expect(compareAttempts(win, win)).toBe('前回と同じターン数')
  })
})
