import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UnitDetail } from '#/components/buff-de-buff/parts'
import { mentioned, skillText } from '#/lib/buff-de-buff/describe'
import type { Condition, Op } from '#/lib/buff-de-buff/engine'
import { grownId } from '#/lib/buff-de-buff/growth'
import {
  allySentences,
  enemySentences,
  type Piece,
  plain
} from '#/lib/buff-de-buff/skill-sentences'
import { stages } from '#/lib/buff-de-buff/stages'
import { statuses } from '#/lib/buff-de-buff/statuses'
import { gain, getUnit, hit, inflict, magic, units } from '#/lib/buff-de-buff/units'

const skill = (id: string) => plain(allySentences(getUnit(id).ops))
const ally = (ops: Op[]) => plain(allySentences(ops))
const enemy = (ops: Op[]) => plain(enemySentences(ops))
const everyone = units.flatMap(({ id }) => [getUnit(id), getUnit(grownId(id))])
const acts = stages.flatMap(({ battle }) => battle.forms.flatMap((form) => form.acts))

describe('buff-de-buff skill sentences', () => {
  it('tells how often someone strikes and what each blow does', () => {
    expect(skill('warrior')).toBe('敵を攻撃して物理ダメージ (12)を与えます。')
    expect(skill('warrior+')).toBe('敵を2回攻撃して攻撃する度に物理ダメージ (12)を与えます。')
    expect(skill('gunner')).toBe(
      '敵を2回攻撃して攻撃する度に物理ダメージ (6)を与えます（貫通・必中）。'
    )
    expect(skill('crusader')).toBe(
      '敵を攻撃して物理・精神ダメージ (8、味方のHPが最大なら19)を与えます。'
    )
    expect(enemy([hit(9, { times: 2 })])).toBe(
      '相手を2回攻撃して攻撃する度に物理ダメージ (9)を与えます。'
    )
  })

  it('keeps what an attack depends on in the brackets of its damage', () => {
    expect(skill('ninja')).toBe(
      '敵を2回攻撃して攻撃する度に物理ダメージ (3＋敵のデバフ1種類につき2)を与えます。'
    )
    expect(skill('samurai')).toBe('敵を攻撃して物理ダメージ (9、敵のHPが最大なら26)を与えます。')
    // Another number of blows takes a sentence, which must not read as one more attack.
    expect(skill('chainlighter')).toBe(
      '敵を攻撃して魔法ダメージ (9)を与えます。敵に水ぬれがあれば、代わりに4回攻撃して攻撃する度に魔法ダメージ (5)を与えます。'
    )
  })

  it('tells natures that only the battle decides, and several in a row', () => {
    expect(skill('spellarcher')).toBe(
      '敵を5回攻撃して攻撃する度に前の味方と同じ種類のダメージ (2)を与えます。'
    )
    expect(skill('tuner')).toBe('敵を攻撃して弱点の種類のダメージ (12)を与えます。')
    expect(skill('mandalist')).toBe('敵を3回攻撃して物理、魔法、精神の順にダメージ (5)を与えます。')
    expect(skill('mandalist+')).toBe(
      '敵を6回攻撃して物理2回、魔法2回、精神2回の順にダメージ (5)を与えます。'
    )
  })

  it('tells turns, uses and amounts apart, and debuffs in the order applied', () => {
    expect(skill('hypnotist')).toBe('敵に眠りを3ターン付与します。')
    expect(skill('clown')).toBe('敵に混乱を1回分付与します。')
    expect(skill('poisoner')).toBe('敵に毒を8付与します。')
    expect(skill('witch')).toBe('敵にカエルを1回分、毒を2の順に付与します。')
    expect(skill('armorsmith')).toBe('敵に鎧くだきのデバフを4付与します（永続）。')
    expect(skill('sentinel')).toBe('味方の反撃を6、装甲を2増やします（永続）。')
    // One label can't cover both.
    expect(ally([gain('strength', 5), gain('barrier', 5)])).toBe(
      '味方の力を5増やします（永続）。味方の障壁を5増やします。'
    )
    expect(enemy([inflict('weak', 4), inflict('vulnerable', 4), inflict('sunder', 6)])).toBe(
      '相手に脱力を4ターン、脆弱を4ターンの順に付与します。相手に鎧くだきのデバフを6付与します（永続）。'
    )
  })

  it('tells when a buff of the party starts, and whom it helps', () => {
    expect(skill('knight')).toBe(
      '敵を攻撃して物理ダメージ (6)を与えます。このターンと次の3ターンの間、味方に守備アップを付与します。'
    )
    expect(skill('bannerman')).toBe('次のターンから5ターンの間、味方に高揚を付与します。')
    expect(skill('priest')).toBe('次の3人は攻撃のダメージが1.5倍、物理なら2倍になります。')
    expect(skill('mentor')).toBe('次に攻撃する味方は、すべての攻撃のダメージが3倍になります。')
    expect(skill('reaper')).toBe('5ターン後に発動する死の宣告を敵に付与します。')
    expect(enemy([gain('guard', 2)])).toBe('自分に守備アップを2ターン付与します。')
  })

  it('says of every sentence under a condition that it depends on it', () => {
    const when: Condition = { is: 'has', on: 'foe', any: ['wet'] }
    const then = [magic(6, 'ice', { times: 2 }), inflict('freeze', 2)]
    const branch: Op = { do: 'if', when, then, else: [magic(9, 'ice')] }
    expect(ally([branch])).toBe(
      '敵に水ぬれがあれば、敵を2回攻撃して攻撃する度に魔法ダメージ (6)を与えます。その場合は、敵に凍結を2回分付与します。それ以外は、敵を攻撃して魔法ダメージ (9)を与えます。'
    )
  })

  it('ends every sentence, and tells skills apart as well as the caption does', () => {
    const texts = [
      ...everyone.map(({ ops }) => plain(allySentences(ops))),
      ...acts.map(({ ops }) => plain(enemySentences(ops)))
    ]
    expect(texts.filter((text) => !/^[^。]+(。[^。]+)*。$/.test(text))).toEqual([])
    // A few skills become that of someone else with a flash of insight.
    const captions = new Set(everyone.map(({ ops }) => skillText(ops)))
    expect(new Set(texts.slice(0, everyone.length)).size).toBe(captions.size)
  })

  it("never calls either side 敵 or 味方 on an enemy's page", () => {
    const texts = acts.map(({ ops }) => plain(enemySentences(ops)))
    expect(texts.filter((text) => /敵|味方/.test(text))).toEqual([])
  })

  it('colours numbers, statuses and kinds of damage', () => {
    const tones = (pieces: Piece[]) =>
      pieces.flatMap(({ text, tone }) => (tone ? [[text, tone]] : []))
    expect(tones(allySentences(getUnit('spellblade').ops))).toEqual([
      ['2回', 'number'],
      ['物理', 'physical'],
      ['魔法', 'magic'],
      ['ダメージ (6)', 'magic'],
      ['必中', 'status']
    ])
    for (const { name, ops } of everyone) {
      const pieces = allySentences(ops)
      const coloured = pieces.filter(({ tone }) => tone === 'status').map(({ text }) => text)
      const text = plain(pieces)
      for (const id of mentioned(ops)) {
        const status = statuses[id].name
        // Some boosts are told by what they do instead.
        if (status.length > 1 && text.includes(status)) expect(coloured, name).toContain(status)
      }
    }
    const html = renderToStaticMarkup(createElement(UnitDetail, { unit: getUnit('warrior') }))
    expect(html).toContain('data-tone="physical">ダメージ (12)</span>を与えます。')
  })
})
