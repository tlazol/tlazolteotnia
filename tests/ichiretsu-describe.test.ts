import { describe, expect, it } from 'vitest'
import { enemyActText, eventText, mentioned, skillText, turnLines } from '#/lib/ichiretsu/describe'
import { simulate } from '#/lib/ichiretsu/engine'
import { gain, heal, hit, inflict } from '#/lib/ichiretsu/units'

describe('ichiretsu descriptions', () => {
  it('keeps the player perspective and distinguishes turns, uses and strength', () => {
    const ops = [heal(6), gain('guard', 3), gain('evade', 2), inflict('poison', 5)]
    expect(skillText(ops)).toBe(
      '味方のHPを6回復 → 味方に守備アップ 3手 → 味方に回避 2回 → 敵の毒＋5'
    )
    expect(enemyActText(ops)).toBe(
      '敵のHPを6回復 → 敵に守備アップ 3手 → 敵に回避 2回 → 味方の毒＋5'
    )
  })

  it('explains attack properties even when they do not grant a status', () => {
    expect(mentioned([hit(6, { sure: true, pierce: true }), gain('truesight', 4)])).toEqual([
      'pierce',
      'truesight'
    ])
  })

  it('groups identical hits without losing their order or the final partial hit', () => {
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 11, acts: [] }] },
      [{ magic: false, ops: [hit(3, { times: 5 })] }],
      true
    )
    expect(turnLines(log[0].events, [])).toEqual([
      { text: '敵に3ダメージ', count: 3 },
      { text: '敵に2ダメージ（威力3）', count: 1 }
    ])
  })

  it('omits redundant power but preserves modifiers and damage capped by the remaining HP', () => {
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 18, acts: [] }] },
      [{ magic: false, ops: [hit(5), gain('charge', 1), hit(4), hit(5)] }],
      true
    )
    const hits = log[0].events
      .filter((event) => event.type === 'hit')
      .map((event) => eventText(event, []))
    expect(hits).toEqual([
      '敵に5ダメージ',
      '敵に12ダメージ（威力4、ためる×3）',
      '敵に1ダメージ（威力5）'
    ])
  })
})
