import { describe, expect, it } from 'vitest'
import {
  actionName,
  enemyActText,
  eventText,
  matchesSkill,
  mentioned,
  remainingText,
  skillGlossary,
  skillText,
  statusText,
  turnLines
} from '#/lib/ichiretsu/describe'
import { FOE, simulate, US } from '#/lib/ichiretsu/engine'
import { gain, getUnit, heal, hit, inflict } from '#/lib/ichiretsu/units'

describe('ichiretsu descriptions', () => {
  const skill = (id: string) => skillText(getUnit(id).ops)

  it('names each debuff and its amount in the order applied', () => {
    expect(skill('armorsmith')).toBe('敵に鎧くだき4のデバフを付与')
    expect(skill('poisoner')).toBe('敵に毒8を付与')
    expect(skill('snaker')).toBe('敵に猛毒3を付与')
    expect(skill('beekeeper')).toBe('敵に毒3と出血3を順に付与')
    expect(skillText([inflict('bleed', 5), inflict('poison', 3)])).toBe('敵に出血5と毒3を順に付与')
    expect(enemyActText([inflict('weak', 4), inflict('vulnerable', 4), inflict('sunder', 6)])).toBe(
      '味方に「脱力」と「脆弱」を順にかける（各4ターン）。味方に鎧くだき6のデバフを付与'
    )
    expect(skill('pharmacist')).toBe(
      '敵の毒、猛毒、出血の強さを2倍にする（増加量はそれぞれ最大12）'
    )
    expect(skill('gasman')).toBe('敵の毒をすべて消費し、強さ1につき4ダメージを与える')
  })

  it('keeps ailment grants short and shows turns and uses in the glossary', () => {
    expect(skill('hypnotist')).toBe('敵に眠り3を付与')
    expect(enemyActText([inflict('sleep', 4)])).toBe('味方に眠り4を付与')
    expect(skill('clown')).toBe('敵に混乱1を付与')
    expect(skill('witch')).toBe('敵にカエル1と毒2を順に付与')
    expect(skillText([inflict('sleep', 3), inflict('weak', 3)])).toBe(
      '敵に眠り3を付与。敵に3ターンの「脱力」をかける'
    )
    expect(skillGlossary(getUnit('hypnotist').ops, US)[0].amount).toBe('3ターン')
    expect(skillGlossary(getUnit('clown').ops, US)[0].amount).toBe('1回')
    expect(skillGlossary(getUnit('snaker').ops, US)[0].amount).toBeUndefined()
    expect(matchesSkill(getUnit('snaker').ops, 'デバフ')).toBe(true)
  })

  it('explains the amount per hit or turn from the player perspective', () => {
    const glossary = (id: string) => skillGlossary(getUnit(id).ops, US).map((entry) => entry.text)
    expect(glossary('armorsmith')).toEqual(['敵が受けるダメージが攻撃1発ごとに4上がる'])
    expect(glossary('brawler')).toEqual(['味方が受けるダメージが攻撃1発ごとに2上がる'])
    expect(glossary('bailiff')).toEqual(['敵が与えるダメージが攻撃1発ごとに7下がる'])
    expect(glossary('lender')).toEqual(['敵は毎ターン8ダメージを受ける。HPが回復すると解除'])
    expect(glossary('poisoner')).toEqual(['敵が受けるダメージは8から毎ターン1ずつ減る'])
    expect(glossary('snaker')).toEqual(['敵が受けるダメージは3から毎ターン1ずつ増える'])
    expect(glossary('beekeeper')).toEqual([
      '敵が受けるダメージは3から毎ターン1ずつ減る',
      '敵が受ける追加ダメージは3から攻撃1発ごとに1ずつ減る'
    ])
    expect(skillGlossary([inflict('poison', 6), inflict('venom', 3)], FOE)).toEqual([
      { id: 'poison', text: '味方が受けるダメージは6から毎ターン1ずつ減る' },
      { id: 'venom', text: '味方が受けるダメージは3から毎ターン1ずつ増える' }
    ])
  })

  it('uses the current amount for active effects and no fixed amount for indirect references', () => {
    expect(skillGlossary(getUnit('reaper').ops, US)[0].text).toBe(
      '残りターン数が0になると、敵は残りHPの半分を失う'
    )
    expect(statusText({ id: 'doom', team: US, n: 5 })).toBe(
      '残りターン数が0になると、味方はHPをすべて失う'
    )
    expect(statusText({ id: 'sunder', team: FOE, n: 9 })).toBe(
      '敵が受けるダメージが攻撃1発ごとに9上がる'
    )
    const effects = skillGlossary(getUnit('pharmacist').ops, US)
    expect(effects.map(({ text }) => text)).toEqual([
      '毎ターン、毒の強さのダメージを受ける。その後、強さが1減る。',
      '毎ターン、猛毒の強さのダメージを受ける。その後、強さが1増える。',
      '攻撃を1発受けるたびに、出血の強さの追加ダメージを受ける。その後、強さが1減る。'
    ])
    expect(skillGlossary(getUnit('gasman').ops, US)[0]).toEqual(effects[0])
  })

  it('shows damage per hit, the repeat count only for multiple hits, and attack types', () => {
    expect(skill('monk')).toBe('3ダメージ×5回（物理）')
    expect(enemyActText([hit(20)])).toBe('20ダメージ（物理）')
    expect(enemyActText([hit(20, { times: 1 })])).toBe('20ダメージ（物理）')
    expect(skill('stormcaller')).toBe('16ダメージ（雷）')
    expect(skill('spellblade')).toBe('10ダメージ（物理・炎）')
    expect(skill('gunner')).toBe('6ダメージ×2回（物理・貫通・必中）')
    expect(skill('elementalist')).toBe('各5ダメージ（炎→氷→雷）')
    expect(skill('samurai')).toBe('9ダメージ（物理）。敵のHPが最大なら26ダメージ')
    expect(skill('salamander')).toBe('9ダメージ（炎）。敵がやけどなら22ダメージ')
    expect(
      enemyActText([hit(8, { element: 'fire' }), hit(8, { element: 'ice', sure: true })])
    ).toBe('8ダメージ（炎）。8ダメージ（氷・必中）')
  })

  it('labels magic separately from the damage type', () => {
    expect(actionName(getUnit('windcaller'))).toBe('風使い（魔法）')
    expect(skill('windcaller')).toBe('敵のバフをすべて解除する。4ダメージ×2回（物理）')
    expect(actionName(getUnit('spellblade'))).toBe('魔法剣士')
    expect(actionName({ name: '雷の角', magic: true })).toBe('雷の角（魔法）')
  })

  it('names buffs and debuffs consistently in skills and the battle record', () => {
    expect(skill('ninja')).toBe(
      '3ダメージ×2回（物理）。敵のデバフ1種類につき、1回あたり＋2ダメージ'
    )
    expect(skill('pirate')).toBe('6ダメージ（物理）。味方のバフ1種類につき＋4ダメージ')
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
      '味方のHPを6回復する。味方に「守備アップ」をかける（次の3人まで）。味方に「回避」を2回分付与する。敵に毒5を付与'
    )
    expect(enemyActText(ops)).toBe(
      '敵のHPを6回復する。敵に3ターンの「守備アップ」をかける。敵に「回避」を2回分付与する。味方に毒5を付与'
    )
  })

  it('counts the next allies for boosts and the next attack for charge', () => {
    expect(skill('priest')).toBe('次の3人は物理攻撃のダメージが2倍になる')
    expect(skill('falconer')).toBe('5ダメージ（物理・必中）。次の4人の攻撃に「必中」を付ける')
    expect(skill('mentor')).toBe('次の攻撃のダメージが3倍になる')
    expect(skill('hydromancer')).toBe('味方のHPを6回復する。敵に4ターンの「水ぬれ」をかける')
    expect(skill('mercenary')).toBe('22ダメージ（物理）。味方に2ターンの「脱力」をかける')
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
