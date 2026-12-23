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
  const skill = (id: string) => skillText(getUnit(id).ops)

  it('explains the strength of each effect in the order it is applied', () => {
    expect(skill('beekeeper')).toBe('敵の毒と出血の強さを順に3ずつ上げる')
    expect(skillText([inflict('bleed', 5), inflict('poison', 3)])).toBe(
      '敵の出血の強さを5上げる。敵の毒の強さを3上げる'
    )
    expect(enemyActText([inflict('weak', 4), inflict('vulnerable', 4), inflict('sunder', 6)])).toBe(
      '味方に「脱力」と「脆弱」を順にかける（各4ターン）。味方の鎧くだきの値を6上げる'
    )
    expect(skill('pharmacist')).toBe(
      '敵の毒、猛毒、出血の強さを2倍にする（増加量はそれぞれ最大12）'
    )
    expect(skill('gasman')).toBe('敵の毒をすべて消費し、強さ1につき4ダメージを与える')
  })

  it('distinguishes attack power, hit count, elements and conditional bonuses', () => {
    expect(skill('swordsman')).toBe('敵に威力5の物理攻撃を3発放つ')
    expect(skill('spellblade')).toBe('敵に威力10の物理攻撃を放つ（炎属性）')
    expect(skill('elementalist')).toBe('敵に炎、氷、雷の順で、威力5の属性攻撃を1発ずつ放つ')
    expect(skill('samurai')).toBe('敵に物理攻撃を放つ。敵のHPが最大なら威力は26、それ以外は9になる')
    expect(
      enemyActText([hit(8, { element: 'fire' }), hit(8, { element: 'ice', sure: true })])
    ).toBe('味方に威力8の炎属性攻撃を放つ。味方に威力8の氷属性攻撃を放つ（必中）')
  })

  it('names buffs and debuffs consistently in skills and the battle record', () => {
    expect(skill('ninja')).toBe(
      '敵に威力3の物理攻撃を2発放つ。敵のデバフ1種類につき、1発の威力が2上がる'
    )
    expect(skill('pirate')).toBe('敵に威力6の物理攻撃を放つ。味方のバフ1種類につき、威力が4上がる')
    expect(skill('saint')).toBe('味方のデバフをすべて解除する。味方のHPを10回復する')
    const act = { name: '夜風', wait: 1, magic: true, ops: [{ do: 'dispel' } as const] }
    expect(enemyActText(act.ops)).toBe('味方のバフをすべて解除する')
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
      '味方のHPを6回復する。味方に「守備アップ」をかける（次の3人まで）。味方に「回避」を2回分付与する。敵の毒の強さを5上げる'
    )
    expect(enemyActText(ops)).toBe(
      '敵のHPを6回復する。敵に3ターンの「守備アップ」をかける。敵に「回避」を2回分付与する。味方の毒の強さを5上げる'
    )
  })

  it('counts the next allies for boosts and the next attack for charge', () => {
    expect(skill('priest')).toBe('次の3人は物理攻撃のダメージが2倍になる')
    expect(skill('falconer')).toBe(
      '敵に威力5の物理攻撃を放つ（必中）。次の4人の攻撃に「必中」を付ける'
    )
    expect(skill('mentor')).toBe('次の攻撃のダメージが3倍になる')
    expect(skill('hydromancer')).toBe('味方のHPを6回復する。敵に4ターンの「水ぬれ」をかける')
    expect(skill('mercenary')).toBe('敵に威力22の物理攻撃を放つ。味方に2ターンの「脱力」をかける')
    expect(enemyActText([inflict('weak', 3)])).toBe('味方に3ターンの「脱力」をかける')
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
