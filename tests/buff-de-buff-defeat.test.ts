import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Defeat } from '#/components/buff-de-buff/battle-result'
import { defeatCause } from '#/lib/buff-de-buff/defeat'
import { simulate } from '#/lib/buff-de-buff/engine'
import { stages } from '#/lib/buff-de-buff/stages'
import { getUnit, hit } from '#/lib/buff-de-buff/units'

const blow = { name: '打撃', wait: 1, magic: false, ops: [hit(4)] }
const foe = { name: '的', art: 'slime', hp: 100, acts: [blow] }
const battle = { hp: 5, rounds: 1, forms: [foe] }

it('shows remaining HP across all enemy forms on defeat', () => {
  const form = { ...foe, acts: [], hp: 12 }
  const fight = { ...battle, forms: [form, { ...form, hp: 26 }] }
  const result = simulate(fight, ['swordsman', 'priest', 'warrior'].map(getUnit), true)
  const html = renderToStaticMarkup(
    createElement(Defeat, {
      stage: { ...stages[0], battle: fight },
      result,
      close: () => {},
      command: 'やり直す',
      press: () => {},
      openRecord: () => {},
      openHint: () => {}
    })
  )
  expect(html.replace(/<[^>]+>/g, '')).toContain('敵の残りHP（全形態）2/38')
})

describe('buff-de-buff defeat cause', () => {
  it('explains the turn limit even after a normal enemy move on the same turn', () => {
    const result = simulate(battle, [getUnit('warrior')], true)
    expect(result.end).toBe('fell')
    expect(defeatCause(result)).toBe('1ターン以内に敵を倒せなかった。')
  })

  it('names the attack that defeats the starting party in 1-3', () => {
    const stage = stages.find(({ id }) => id === '1-3')
    if (!stage) throw new Error('Missing stage 1-3')
    const result = simulate(stage.battle, stage.first.map(getUnit), true)
    expect(defeatCause(result)).toBe('2ターン目に敵の「こん棒」で全滅した。')
  })

  it('names the lethal tick after a nonlethal enemy attack', () => {
    const fight = { ...battle, start: { poison: 1 } }
    expect(defeatCause(simulate(fight, [getUnit('warrior')], true))).toBe(
      '1ターン目に毒で全滅した。'
    )
  })

  it.each([
    ['pyromancer', { reflect: 1 }, '反射'],
    ['warrior', { counter: 5 }, '反撃'],
    ['warrior', { thorns: 5 }, 'とげ']
  ] as const)('identifies what kills %s during its own attack (%o)', (id, start, cause) => {
    const fight = { ...battle, forms: [{ ...foe, start }] }
    expect(defeatCause(simulate(fight, [getUnit(id)], true))).toBe(
      `1ターン目に${cause}で全滅した。`
    )
  })

  it('distinguishes a replacement attack from the original move repeated with haste', () => {
    const forms = [{ ...foe, start: { frog: 1, haste: 1 } }]
    const play = (hp: number) => simulate({ ...battle, hp, forms }, [getUnit('warrior')], true)
    expect(defeatCause(play(3))).toBe('1ターン目にカエルの体当たりで全滅した。')
    expect(defeatCause(play(5))).toBe('1ターン目に敵の「打撃」で全滅した。')
  })

  it('only blames confusion for an attack against the confused party', () => {
    const self = { ...battle, start: { confuse: 1 } }
    expect(defeatCause(simulate(self, [getUnit('warrior')], true))).toBe(
      '1ターン目に混乱で全滅した。'
    )

    const acts = [{ ...blow, ops: [hit(1), hit(5)] }]
    const forms = [{ ...foe, start: { confuse: 1 }, acts }]
    expect(defeatCause(simulate({ ...battle, forms }, [getUnit('warrior')], true))).toBe(
      '1ターン目に敵の「打撃」で全滅した。'
    )
  })

  it('has no cause of defeat for a victory', () => {
    const fight = { ...battle, forms: [{ ...foe, hp: 1 }] }
    expect(defeatCause(simulate(fight, [getUnit('warrior')], true))).toBe('')
  })
})
