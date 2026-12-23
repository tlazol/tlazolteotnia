import { describe, expect, it } from 'vitest'
import {
  enemyActText,
  eventText,
  matchesSkill,
  mentioned,
  remainingText,
  skillText,
  turnLines
} from '#/lib/ichiretsu/describe'
import { FOE, simulate, US } from '#/lib/ichiretsu/engine'
import { gain, getUnit, heal, hit, inflict } from '#/lib/ichiretsu/units'

describe('ichiretsu descriptions', () => {
  it('names buffs and debuffs consistently in skills and the battle record', () => {
    expect(skillText(getUnit('ninja').ops)).toBe('物理 3×2発（敵のデバフ1種類につき＋2）')
    expect(skillText(getUnit('pirate').ops)).toBe('物理 6（味方のバフ1種類につき＋4）')
    expect(skillText(getUnit('saint').ops)).toBe('味方のデバフをすべて解除 → 味方のHPを10回復')
    const act = { name: '夜風', wait: 1, magic: true, ops: [{ do: 'dispel' } as const] }
    expect(enemyActText(act.ops)).toBe('味方のバフをすべて解除')
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 10, acts: [act] }] },
      [getUnit('saint')],
      true
    )
    expect(
      log[0].events.filter((event) => event.type === 'note').map((event) => event.text)
    ).toEqual(['デバフをすべて解除', 'バフをすべて解除'])
  })

  it('searches by status kind without matching バフ inside デバフ', () => {
    const matches = (id: string, query: string) => matchesSkill(getUnit(id).ops, query)
    expect(matches('priest', 'バフ')).toBe(true)
    expect(matches('priest', '攻撃力アップ')).toBe(true)
    expect(matches('wizard', 'デバフ')).toBe(true)
    expect(matches('wizard', 'バフ')).toBe(false)
    expect(matches('ninja', 'デバフ')).toBe(true)
    expect(matches('ninja', 'バフ')).toBe(false)
    expect(matches('contrarian', 'バフ')).toBe(true)
    expect(matches('contrarian', 'デバフ')).toBe(true)
    expect(matches('contrarian', 'バフとデバフ')).toBe(true)
    expect(matches('changeling', 'バフ・デバフ')).toBe(true)
  })

  it('keeps the player perspective and distinguishes turns, uses and strength', () => {
    const ops = [heal(6), gain('guard', 3), gain('evade', 2), inflict('poison', 5)]
    expect(skillText(ops)).toBe(
      '味方のHPを6回復 → 味方に守備アップ（次の3人まで） → 味方に回避 2回 → 敵の毒＋5'
    )
    expect(enemyActText(ops)).toBe(
      '敵のHPを6回復 → 敵に守備アップ 3ターン → 敵に回避 2回 → 味方の毒＋5'
    )
  })

  it('counts the next allies for boosts and the next attack for charge', () => {
    const skill = (id: string) => skillText(getUnit(id).ops)
    expect(skill('priest')).toBe('次の3人は物理攻撃のダメージが2倍')
    expect(skill('falconer')).toBe('物理 5（必中） → 次の4人の攻撃が必中')
    expect(skill('mentor')).toBe('次の攻撃のダメージが3倍')
    expect(skill('hydromancer')).toBe('味方のHPを6回復 → 敵に水ぬれ 4ターン')
    expect(skill('mercenary')).toBe('物理 22 → 味方に脱力 2ターン')
    expect(enemyActText([inflict('weak', 3)])).toBe('味方に脱力 3ターン')
  })

  it('includes the current ally in remaining counts and preserves uses and stacks', () => {
    expect(remainingText(US, 'might', 1)).toBe('残り1人分')
    expect(remainingText(FOE, 'might', 3)).toBe('残り3ターン')
    expect(remainingText(FOE, 'wet', 2)).toBe('残り2ターン')
    expect(remainingText(US, 'charge', 1)).toBe('1回')
    expect(remainingText(FOE, 'evade', 6)).toBe('6回')
    expect(remainingText(US, 'strength', 4)).toBe('4')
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
