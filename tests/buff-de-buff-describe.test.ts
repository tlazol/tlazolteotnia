import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UnitDetail } from '#/components/buff-de-buff/parts'
import {
  actionName,
  enemyActText,
  eventText,
  mentioned,
  remainingText,
  skillGlossary,
  skillText,
  statusText,
  turnLines
} from '#/lib/buff-de-buff/describe'
import {
  type Condition,
  FOE,
  type Op,
  previewEffects,
  type StatusAmounts,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { lineupEffects, position } from '#/lib/buff-de-buff/lineup-effects'
import { stages } from '#/lib/buff-de-buff/stages'
import { opposites, statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { gain, getUnit, heal, hit, inflict, magic, mind, units } from '#/lib/buff-de-buff/units'

describe('buff-de-buff descriptions', () => {
  const skill = (id: string) => skillText(getUnit(id).ops)
  const branch = (when: Condition, then: Op[], otherwise: Op[]): Op => ({
    do: 'if',
    when,
    then,
    else: otherwise
  })

  it('names each debuff and its amount in the order applied', () => {
    expect(skill('armorsmith')).toBe('敵に鎧くだき4のデバフを付与（永続）')
    expect(skill('poisoner')).toBe('敵に毒8を付与')
    expect(skill('snaker')).toBe('敵に猛毒3を付与')
    expect(skill('beekeeper')).toBe('敵に毒3と出血3を順に付与')
    expect(skillText([inflict('bleed', 5), inflict('poison', 3)])).toBe('敵に出血5と毒3を順に付与')
    expect(enemyActText([inflict('weak', 4), inflict('vulnerable', 4), inflict('sunder', 6)])).toBe(
      '相手に「脱力」と「脆弱」を順にかける（各4ターン）。相手に鎧くだき6のデバフを付与（永続）'
    )
    expect(skill('pharmacist')).toBe('敵の毒、猛毒、出血を2倍にする（増加量はそれぞれ最大12）')
    expect(skill('gasman')).toBe('敵の毒をすべて消費し、1つにつき4ダメージ')
  })

  it('keeps ailment grants short and shows turns and uses in the glossary', () => {
    expect(skill('hypnotist')).toBe('敵に眠り3を付与')
    expect(enemyActText([inflict('sleep', 4)])).toBe('相手に眠り4を付与')
    expect(skill('clown')).toBe('敵に混乱1を付与')
    expect(skill('witch')).toBe('敵にカエル1と毒2を順に付与')
    expect(skillText([inflict('sleep', 3), inflict('weak', 3)])).toBe(
      '敵に眠り3を付与。敵に3ターンの「脱力」をかける'
    )
    expect(skillGlossary(getUnit('hypnotist').ops, US)[0].amount).toBe('3ターン')
    expect(skillGlossary(getUnit('clown').ops, US)[0].amount).toBe('1回')
    expect(skillGlossary(getUnit('snaker').ops, US)[0].amount).toBeUndefined()
  })

  it('explains when an ailment triggers and how its amount changes', () => {
    const glossary = (id: string) => skillGlossary(getUnit(id).ops, US).map((entry) => entry.text)
    const poison = '毎ターン、毒の数のダメージを受け、毒の数が1減ります。'
    const venom = '毎ターン、猛毒の数のダメージを受け、猛毒の数が1増えます。'
    const bleed = '攻撃を1発受ける度に、出血の数のダメージも受け、出血の数が1減ります。'
    expect(glossary('beekeeper')).toEqual([poison, bleed])
    expect(glossary('snaker')).toEqual([venom])
    expect(glossary('pharmacist')).toEqual([poison, venom, bleed])
    expect(glossary('gasman')).toEqual([poison])
    expect(skillGlossary([inflict('poison', 6)], FOE)).toEqual([{ id: 'poison', text: poison }])
    expect(glossary('armorsmith')).toEqual([
      '受ける攻撃1発ごとの威力が、鎧くだきの数だけ上がります。解除されるまで続きます。'
    ])
    expect(glossary('bailiff')).toEqual([
      '攻撃1発ごとの威力が、消耗の数だけ下がります。解除されるまで続きます。'
    ])
    expect(glossary('lender')).toEqual([
      '毎ターン、血の契約の数のダメージを受けます。HPが回復すると解除されます。'
    ])
  })

  it('says which statuses are permanent, and never for one that runs down', () => {
    expect(skill('strategist')).toBe('味方の力を3増やす（永続）')
    // A strength that is already there was told to be permanent by whoever gave it.
    expect(skill('drummer')).toBe('味方の力を2倍にする（増加量は最大6）')
    expect(skill('shieldbearer')).toBe('味方の障壁を14増やす')
    expect(skillText([gain('thorns', 3), gain('counter', 3)])).toBe(
      '味方のとげと反撃を3ずつ増やす（永続）'
    )
    expect(skill('sentinel')).toBe('味方の反撃を6、装甲を2増やす（永続）')
    expect(skillText([inflict('sunder', 4), inflict('attrition', 3)])).toBe(
      '敵に鎧くだき4と消耗3のデバフを順に付与（永続）'
    )
    // One label can't cover both.
    expect(skillText([gain('strength', 5), gain('barrier', 5)])).toBe(
      '味方の力を5増やす（永続）。味方の障壁を5増やす'
    )
    expect(statusText({ id: 'strength', team: US })).toBe(
      '攻撃1発ごとの威力に力の数を足します。解除されるまで続きます。'
    )
  })

  it('explains every status in whole sentences, whoever has it and whoever tells it', () => {
    const teams = [US, FOE] as const
    const texts = statusIds.flatMap((id) => [
      statuses[id].text,
      ...teams.flatMap((team) => teams.map((actor) => statusText({ id, team }, actor)))
    ])
    const sentence = /^(?:[^。]+(?:ます|です|ません)(?:（[^）]+）)?。)+$/
    expect(texts.filter((text) => !sentence.test(text))).toEqual([])
  })

  it('leaves out the status of a boost that the skill already explains', () => {
    const detail = (id: string) =>
      renderToStaticMarkup(createElement(UnitDetail, { unit: getUnit(id) }))
    // 戦神の恩寵 stands beside the skill, but what it does is told once.
    expect(detail('priest')).toContain(statuses.might.name)
    expect(detail('priest')).not.toContain(statuses.might.text)
    expect(detail('mentor')).not.toContain(statuses.charge.text)
    expect(detail('bannerman')).toContain(statuses.momentum.text)
  })

  it('explains doom and stop only for the side that has them', () => {
    expect(skillGlossary(getUnit('reaper').ops, US)[0].text).toBe(
      '残りターン数が0になると、残りHPの半分を失います。重ねると残りターン数はそのままで、失うHPが1.2倍になります。延長はできません。'
    )
    expect(statusText({ id: 'doom', team: US })).toContain(
      '残りターン数が0になると、HPをすべて失います。'
    )
    expect(statusText({ id: 'stop', team: FOE })).toContain('次の行動までのカウントも止まります。')
    expect(statusText({ id: 'stop', team: US })).not.toContain('次の行動')
  })

  it('names the other side in a status the way the skill above it does', () => {
    const glossary = (id: string) => skillGlossary(getUnit(id).ops, US)[0].text
    expect(glossary('toxicologist')).toBe('攻撃が1発当たる度に敵の毒が2増えます。')
    expect(glossary('gardener')).toBe('毎ターン、6ダメージを受け、味方のHPが6回復します。')
    expect(skillGlossary([gain('thorns', 3)], FOE)[0].text).toBe(
      '物理攻撃を1発受ける度に、相手にとげの数と同じダメージを与えます。解除されるまで続きます。'
    )
    expect(skillGlossary([inflict('leech', 3)], FOE)[0].text).toBe(
      '毎ターン、6ダメージを受け、技の使い手のHPが6回復します。'
    )
    // A status opened from the field is titled 敵 or 味方, so its text uses the same names.
    expect(statusText({ id: 'thorns', team: FOE })).toBe(
      '物理攻撃を1発受ける度に、味方にとげの数と同じダメージを与えます。解除されるまで続きます。'
    )
  })

  it("never calls either side 敵 or 味方 on an enemy's page", () => {
    const acts = stages.flatMap(({ battle }) => battle.forms.flatMap((form) => form.acts))
    const texts = acts.flatMap(({ ops }) => [
      enemyActText(ops),
      ...skillGlossary(ops, FOE).map((entry) => entry.text)
    ])
    expect(texts.filter((text) => /敵|味方/.test(text))).toEqual([])
  })

  it('shows damage per hit, the repeat count only for multiple hits, and attack types', () => {
    expect(skill('monk')).toBe('3ダメージ×5回（物理）')
    expect(enemyActText([hit(20)])).toBe('20ダメージ（物理）')
    expect(enemyActText([hit(20, { times: 1 })])).toBe('20ダメージ（物理）')
    expect(skill('stormcaller')).toBe('16ダメージ（魔法）')
    expect(skill('warlock')).toBe('味方のHPを8消費（最低1は残る）。24ダメージ（精神）')
    expect(skill('spellblade')).toBe('6ダメージ×2回（物理・魔法・必中）')
    expect(skill('gunner')).toBe('6ダメージ×2回（物理・貫通・必中）')
    expect(skill('mandalist')).toBe('各5ダメージ（物理→魔法→精神）')
    expect(skill('samurai')).toBe('9ダメージ（物理）、敵のHPが最大なら26ダメージ')
    expect(skill('salamander')).toBe('3ダメージ×3回（魔法）、敵にやけどがあれば7ダメージ×3回')
    expect(enemyActText([magic(8, 'fire'), mind(8, 'dark', { sure: true })])).toBe(
      '8ダメージ（魔法）。8ダメージ（精神・必中）'
    )
  })

  it('never tells fire from ice or light from darkness, which no rule asks for', () => {
    const acts = stages.flatMap(({ battle }) => battle.forms.flatMap((form) => form.acts))
    const texts = [...units, ...acts].flatMap(({ ops }) => [skillText(ops), enemyActText(ops)])
    expect(texts.filter((text) => /属性|[炎氷雷聖闇]）/.test(text))).toEqual([])
    const told = Object.values(statuses).map(({ text }) => text)
    expect(told.filter((text) => /属性|[炎氷雷聖闇]攻撃/.test(text))).toEqual([])
  })

  it('marks a spell beside its name, apart from the nature of the attack', () => {
    expect(actionName(getUnit('windcaller'))).toBe('風使い（呪文）')
    expect(skill('windcaller')).toBe('敵のバフをすべて解除。4ダメージ×2回（魔法）')
    expect(actionName(getUnit('sage'))).toBe('賢者（呪文）')
    expect(actionName(getUnit('warlock'))).toBe('闇術士')
    expect(actionName({ name: '雷の角', spell: true })).toBe('雷の角（呪文）')
  })

  it('names buffs and debuffs consistently in skills and the battle record', () => {
    expect(skill('ninja')).toBe('3ダメージ×2回（物理）、敵のデバフ1種類につき1回あたり＋2ダメージ')
    expect(skill('pirate')).toBe('6ダメージ（物理）、味方のバフ1種類につき＋4ダメージ')
    expect(skill('saint')).toBe('味方のデバフをすべて解除。味方のHPを10回復')
    const act = { name: '夜風', wait: 1, spell: true, ops: [{ do: 'dispel' } as const] }
    expect(enemyActText(act.ops)).toBe('相手のバフをすべて解除')
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 10, acts: [act] }] },
      [getUnit('saint')],
      true
    )
    expect(
      log[0].events.filter((event) => event.type === 'note').map((event) => event.text)
    ).toEqual(['デバフをすべて解除', 'バフをすべて解除'])
  })

  it('tells a skill from its user and distinguishes turns, uses and strength', () => {
    const ops = [heal(6), gain('guard', 3), gain('evade', 2), inflict('poison', 5)]
    expect(skillText(ops)).toBe(
      '味方のHPを6回復。味方に「守備アップ」をかける（このターンと次の3ターン）。味方に「回避」を2回分付与。敵に毒5を付与'
    )
    expect(enemyActText(ops)).toBe(
      '自分のHPを6回復。自分に3ターンの「守備アップ」をかける。自分に「回避」を2回分付与。相手に毒5を付与'
    )
  })

  it('distinguishes immediate party protection from effects that start ticking next turn', () => {
    expect(skill('knight')).toBe(
      '6ダメージ（物理）。味方に「守備アップ」をかける（このターンと次の3ターン）'
    )
    expect(skill('architect')).toBe('味方に「城壁」をかける（次のターンから5ターン）')
    expect(skill('friar')).toContain('味方に「再生」をかける（次のターンから5ターン）')
    expect(skill('bannerman')).toBe('味方に「高揚」をかける（次のターンから5ターン）')
    expect(skill('clockmaker')).toBe('味方に「時止め」をかける（このターンと次の3ターン）')
    expect(skill('beastmaster')).toBe('味方に「狂化」をかける（このターンと次の3ターン）')
    expect(skill('bard')).toBe('味方のバフを2ターン延長')
    expect(skill('torturer')).toBe('敵のデバフを2ターン延長')
  })

  it('counts the next allies for attack boosts and the next attack for charge', () => {
    expect(skill('priest')).toBe('次の3人は攻撃のダメージが1.5倍、物理なら2倍になる')
    expect(skill('falconer')).toBe('5ダメージ（物理・必中）。次の4人の攻撃に「必中」を付ける')
    expect(skill('mentor')).toBe('次の攻撃のダメージが3倍になる')
    expect(skill('hydromancer')).toBe('味方のHPを6回復。敵に4ターンの「水ぬれ」をかける')
    expect(skill('mercenary')).toBe('22ダメージ（物理）。味方に2ターンの「脱力」をかける')
    expect(enemyActText([inflict('weak', 3)])).toBe('相手に3ターンの「脱力」をかける')
  })

  it('includes the current ally in remaining counts and preserves uses and stacks', () => {
    expect(remainingText(US, 'might', 1)).toBe('残り1人分')
    expect(remainingText(US, 'guard', 3)).toBe('残り3ターン')
    expect(remainingText(US, 'rampart', 5)).toBe('残り5ターン')
    expect(remainingText(US, 'ward', 4)).toBe('残り4ターン')
    expect(remainingText(FOE, 'might', 3)).toBe('残り3ターン')
    expect(remainingText(FOE, 'wet', 2)).toBe('残り2ターン')
    expect(remainingText(US, 'charge', 1)).toBe('1回')
    expect(remainingText(FOE, 'evade', 6)).toBe('6回')
    expect(remainingText(US, 'strength', 4)).toBe('4')
    expect(remainingText(FOE, 'bomb', 1, 3)).toBe('残り1ターン（威力×1.44）')
    expect(remainingText(FOE, 'countdown', 2, 3)).toBe('残り2ターン（回数×3）')
  })

  it('explains attack properties even when they do not grant a status', () => {
    expect(mentioned([hit(6, { sure: true, pierce: true }), gain('truesight', 4)])).toEqual([
      'pierce',
      'truesight'
    ])
  })

  it('keeps first mention order but only takes amounts and sides from unconditional grants', () => {
    const conditional = branch(
      { is: 'has', on: 'foe', any: ['leech', 'poison'] },
      [inflict('leech', 4)],
      [inflict('sleep', 2)]
    )
    expect(skillGlossary([conditional], US)).toEqual([
      { id: 'leech', text: statuses.leech.text },
      { id: 'poison', text: statuses.poison.text },
      { id: 'sleep', text: statuses.sleep.text }
    ])
    const ops = [conditional, inflict('leech', 3), inflict('leech', 1)]
    expect(mentioned(ops)).toEqual(['leech', 'poison', 'sleep'])
    expect(skillGlossary(ops, US)[0]).toEqual({
      id: 'leech',
      text: '毎ターン、6ダメージを受け、味方のHPが6回復します。',
      amount: '3ターン'
    })
  })

  it('keeps modifiers that apply to only one conditional attack', () => {
    const conditional = branch(
      { is: 'hpFull', on: 'foe' },
      [magic(9, 'fire', { pierce: true })],
      [magic(5, 'fire')]
    )
    expect(enemyActText([conditional])).toBe(
      '相手のHPが最大なら、9ダメージ（魔法・貫通）。それ以外は5ダメージ（魔法）'
    )
    expect(mentioned([conditional])).toEqual(['pierce'])
  })

  it('ends a sentence only where one operation ends and the next begins', () => {
    // The bonus belongs to the second attack, and the greater damage replaces the lesser.
    const twice = [hit(9), hit(4, { scale: { by: 'combo', add: 3 } })]
    expect(skillText(twice)).toBe('9ダメージ（物理）。4ダメージ（物理）、コンボ1につき＋3ダメージ')
    expect(skill('dragoon')).toBe('5ダメージ（物理）、現在のターン数1につき＋2ダメージ')
    expect(skill('firewalker')).toBe('5ダメージ×2回（精神）、味方のHPが50%以下なら7ダメージ×4回')
    expect(skill('chainlighter')).toBe('9ダメージ（魔法）、敵に水ぬれがあれば5ダメージ×4回')
    expect(skill('surgeon')).toBe('味方のHPを10回復、味方のHPが50%以下なら30回復')
    // Everything up to 「。」 depends on the condition.
    const wet: Condition = { is: 'has', on: 'foe', any: ['wet'] }
    const strike = magic(6, 'ice', { times: 2 })
    expect(skillText([branch(wet, [strike, inflict('freeze', 2)], [magic(9, 'ice')])])).toBe(
      '敵に水ぬれがあれば、6ダメージ×2回（魔法）、敵に凍結2を付与。それ以外は9ダメージ（魔法）'
    )
  })

  it('tells how long a fuse takes to go off, not how long it lasts', () => {
    expect(skill('bomber')).toBe('4ターン後に爆発する爆弾を敵に仕掛ける')
    expect(skill('reaper')).toBe('5ターン後に発動する「死の宣告」を敵にかける')
    expect(skillText([gain('focus', 2)])).toBe('2ターン後に発動する「集中」を味方にかける')
    // Other statuses that last as long still share a sentence, wherever they stand in the skill.
    expect(skillText([inflict('doom', 3), inflict('weak', 3)])).toBe(
      '3ターン後に発動する「死の宣告」を敵にかける。敵に3ターンの「脱力」をかける'
    )
    expect(skillText([gain('vulnerable', 2), gain('fracture', 2)])).toBe(
      '味方に「脆弱」と「破砕」を順にかける（各2ターン）'
    )
  })

  it('groups identical hits, whether or not the last one had that much HP left to take', () => {
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 11, acts: [] }] },
      [{ spell: false, ops: [hit(3, { times: 5 })] }],
      true
    )
    expect(turnLines(log[0].events, [])).toEqual([{ text: '敵に3ダメージ', count: 4 }])
  })

  it('omits redundant power but preserves modifiers, also when the damage exceeds the remaining HP', () => {
    const { log } = simulate(
      { hp: 10, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 18, acts: [] }] },
      [{ spell: false, ops: [hit(5), gain('charge', 1), hit(4), hit(5)] }],
      true
    )
    const hits = log[0].events
      .filter((event) => event.type === 'hit')
      .map((event) => eventText(event, []))
    expect(hits).toEqual(['敵に5ダメージ', '敵に12ダメージ（威力4、ためる×3）', '敵に5ダメージ'])
  })

  it("names the target in the battle record when a modifier could be either side's", () => {
    const act = { name: '体当たり', wait: 1, spell: false, ops: [hit(5)] }
    const { log } = simulate(
      { hp: 50, rounds: 1, forms: [{ name: '的', art: 'slime', hp: 50, acts: [act] }] },
      [{ spell: false, ops: [gain('berserk', 3)] }],
      true
    )
    expect(turnLines(log[0].events, []).map(({ text }) => text)).toContain(
      '味方に10ダメージ（威力5、味方の狂化×2）'
    )
  })
})

describe('天邪鬼', () => {
  const unit = getUnit('contrarian')
  const target = { name: '的', art: 'slime', hp: 100, acts: [] }
  function preview(enemy: StatusAmounts, party: StatusAmounts = {}) {
    const battle = { hp: 100, rounds: 1, start: party, forms: [{ ...target, start: enemy }] }
    const [card] = lineupEffects(previewEffects(battle, [unit]))
    return skillText(unit.ops, card)
  }

  it('shows the example and all reversible pairs in the codex without predicting an order', () => {
    const html = renderToStaticMarkup(createElement(UnitDetail, { unit }))
    expect(html).toContain('守備アップ⇄脆弱')
    expect(html).toContain(`反転する組み合わせ（全${opposites.length}組）`)
    expect(html).not.toContain('この順番では')
    for (const [buff, debuff] of opposites) {
      expect(html).toContain(
        `<span>${statuses[buff].name}</span>⇄<span>${statuses[debuff].name}</span>`
      )
    }
    expect(
      renderToStaticMarkup(createElement(UnitDetail, { unit: getUnit('changeling') }))
    ).not.toContain('反転する組み合わせ')
  })

  it('shows the same change at the instant of the cast in the lineup, flow and record', () => {
    const stage = stages.find(({ id }) => id === '2-7')
    if (!stage) throw new Error('Missing stage 2-7')
    const order = stage.first.map(getUnit)
    const at = order.indexOf(unit)
    const result = simulate(stage.battle, order, true)
    const change = '敵の守備アップ→脆弱（5ターン）'
    for (const log of [previewEffects(stage.battle, order), result.log]) {
      const effects = lineupEffects(log)[position(at + 1, US)]
      const html = renderToStaticMarkup(createElement(UnitDetail, { unit, effects }))
      expect(html).toContain(change)
      expect(html).toContain(statuses.vulnerable.text)
      expect(skillText(unit.ops, effects)).toContain(change)
      expect(turnLines(log[at].events, [target.name])[0].text).toBe(change)
      expect(log[at].after.statuses[FOE]).toEqual({ vulnerable: 4 })
    }
  })

  it('keeps both directions, repeated casts and the target of charm distinct', () => {
    expect(preview({ guard: 5, vulnerable: 3, poison: 2 })).toContain(
      '守備アップ→脆弱（5ターン）、脆弱→守備アップ（3ターン）'
    )
    expect(preview({ evade: 1 }, { haste: 1 })).toContain(
      '1回目　敵の回避→感電（1回）、2回目　敵の感電→回避（1回）'
    )
    expect(preview({ guard: 5 }, { charm: 1, sunder: 3 })).toContain('味方の鎧くだき→力（3）')
  })

  it('distinguishes an unchanged target from a spell that never fired', () => {
    expect(preview({ poison: 2 })).toContain('敵の状態は変わらない')
    expect(preview({ guard: 3, vulnerable: 3 })).toContain('敵の状態は変わらない')
    expect(preview({ guard: 3 }, { silence: 1 })).toContain('技が発動しない')
  })
})
