import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EffectStrip } from '#/components/ichiretsu/lineup-effects'
import { type Battle, FOE, previewEffects, simulate, US } from '#/lib/ichiretsu/engine'
import { lineupEffects, position } from '#/lib/ichiretsu/lineup-effects'
import { stages } from '#/lib/ichiretsu/stages'
import { gain, getUnit, hit, inflict } from '#/lib/ichiretsu/units'

const target = { name: '的', art: 'slime', hp: 1000, acts: [] }
const battle: Battle = { hp: 100, rounds: 1, forms: [target] }

describe('ichiretsu action effects', () => {
  it('distinguishes the duration of might from the attacks it boosts', () => {
    const order = ['priest', 'sage', 'stormcaller', 'paladin', 'warrior'].map(getUnit)
    const log = previewEffects(battle, order)
    expect(log).toEqual(simulate(battle, order, true).log)
    const actions = log.map((turn) => turn.effects[US])
    expect(actions[0].given[US]).toEqual({ might: 3 })
    expect(actions.map((action) => action.before[US].might ?? 0)).toEqual([0, 3, 2, 1, 0])
    expect(actions[2].used[US]).toEqual({ arcana: 3 })
    expect(actions[3].used[US]).toEqual({ might: 1, arcana: 2 })
    expect(actions[4].used[US]).toEqual({})
  })

  it('saves charge through support actions and spends it on one multi-hit attack', () => {
    const order = ['mentor', 'wizard', 'swordsman', 'warrior'].map(getUnit)
    const [, wizard, swordsman, warrior] = previewEffects(battle, order).map(
      (turn) => turn.effects[US]
    )
    expect(wizard.given[FOE]).toEqual({ vulnerable: 3 })
    expect(wizard.used[US].charge).toBeUndefined()
    expect(swordsman.used).toEqual([{ charge: 1 }, { vulnerable: 3 }])
    expect(warrior.used).toEqual([{}, { vulnerable: 2 }])
  })

  it('separates an enemy counterattack from the ally acting on the same turn', () => {
    const attack = { name: '棒', wait: 1, magic: false, ops: [hit(8), inflict('weak', 2)] }
    const fight = { ...battle, forms: [{ ...target, acts: [attack] }] }
    const [first, second] = previewEffects(fight, ['knight', 'warrior'].map(getUnit))
    expect(first.effects[US].given[US]).toEqual({ guard: 3 })
    expect(first.effects[FOE]?.before[US]).toMatchObject({ guard: 3 })
    expect(first.effects[FOE]?.used[US]).toEqual({ guard: 3 })
    expect(first.effects[FOE]?.given[US]).toEqual({ weak: 2 })
    expect(second.effects[US].used[US]).toEqual({ weak: 2 })
  })

  it('keeps charge when stunned but spends it even on a miss', () => {
    const stun = { name: '気絶', wait: 1, magic: false, ops: [inflict('stun', 1)] }
    const pause = { ...stun, wait: 4 }
    const fight = { ...battle, forms: [{ ...target, start: { evade: 1 }, acts: [stun, pause] }] }
    const order = ['mentor', 'warrior', 'lancer', 'swordsman'].map(getUnit)
    const [, blocked, missed, last] = previewEffects(fight, order).map((turn) => turn.effects[US])
    expect(blocked.used[US]).toEqual({ stun: 1 })
    expect(missed.used).toEqual([{ charge: 1 }, { evade: 1 }])
    expect(last.before[US].charge).toBeUndefined()
  })

  it('excludes resisted statuses and end-of-turn effects from skill grants and uses', () => {
    const start = { immunity: 1, poison: 3, vulnerable: 2 }
    const [turn] = previewEffects({ ...battle, forms: [{ ...target, start }] }, [getUnit('wizard')])
    expect(turn.effects[US].given[FOE]).toEqual({})
    expect(turn.effects[US].used[FOE]).toEqual({ immunity: 1 })
    expect(turn.after.hp[FOE]).toBe(target.hp - 6)
  })

  it('previews the full line past lethal hits without skipping form changes or altering battles', () => {
    const attack = { name: '棒', wait: 1, magic: false, ops: [hit(100)] }
    const first = { ...target, hp: 1 }
    const fight = { ...battle, forms: [first, { ...first, acts: [attack] }] }
    const order = ['warrior', 'mentor', 'swordsman'].map(getUnit)
    const log = previewEffects(fight, order)
    expect(log[0].after).toMatchObject({ form: 1, hp: [1, 1] })
    expect(log[2].effects[US].used[US]).toEqual({ charge: 1 })
    expect(log[2].after.hp).toEqual([1, 1])
    expect(simulate(fight, order, true)).toMatchObject({ end: 'fell', turns: 1 })
    expect(simulate({ ...battle, forms: [first] }, order, true)).toMatchObject({
      end: 'won',
      turns: 1
    })
  })
})

describe('effects on order cards', () => {
  function line(order: string[], fight = battle) {
    const cards = lineupEffects(previewEffects(fight, order.map(getUnit)))
    return (at: number, actor: 0 | 1 = US) => cards[position(at, actor)]
  }

  it('draws might over three turns, but charge only on the first attack', () => {
    const card = line(['priest', 'mentor', 'wizard', 'swordsman', 'warrior'])
    const attack = position(4, US)
    expect(card(1).grants).toEqual([{ team: US, id: 'might', through: attack, targets: [attack] }])
    expect(card(2).grants[0]).toMatchObject({ id: 'charge', through: attack, targets: [attack] })
    expect(card(3).marks).toEqual([{ team: US, id: 'might', n: 2, used: false }])
    expect(card(4).marks.map(({ id }) => id)).toEqual(['might', 'charge'])
    expect(card(5).marks).toEqual([])
  })

  it('traces both sources of poison past the last enemy action to the ninja in 2-6', () => {
    const stage = stages.find(({ id }) => id === '2-6')
    if (!stage) throw new Error('Missing stage 2-6')
    const card = line(
      ['twins', 'plaguedoctor', 'witch', 'beekeeper', 'pyromancer', 'torturer', 'ninja'],
      stage.battle
    )
    const ninja = position(7, US)
    for (const at of [3, 4]) {
      expect(card(at).grants).toContainEqual({
        team: FOE,
        id: 'poison',
        through: ninja,
        targets: [ninja]
      })
      const strip = renderToStaticMarkup(
        createElement(EffectStrip, { card: card(7), selected: card(at), showGrant: true })
      )
      expect(strip).toContain('data-link="end"')
      expect(strip).not.toContain('hi-status-icon')
    }
    expect(card(3).grants.find(({ id }) => id === 'frog')?.through).toBe(position(3, FOE))
    expect(card(7).marks).toEqual([])
    expect(card(7).usedFoeDebuffs).toEqual([
      { team: FOE, id: 'poison', n: 2, used: true },
      { team: FOE, id: 'burn', n: 4, used: true },
      { team: FOE, id: 'bleed', n: 1, used: true },
      { team: FOE, id: 'plague', n: 2, used: true }
    ])
  })

  it('ends poison on the ally who consumes it even if the enemy never acts', () => {
    const card = line(['poisoner', 'gasman', 'ninja'])
    const burst = position(2, US)
    expect(card(1).grants[0]).toMatchObject({ through: burst, targets: [burst] })
    expect(card(3).usedFoeDebuffs).toEqual([])
  })

  it('traces wet for its full duration and records which ally uses it', () => {
    const act = { name: '棒', wait: 2, magic: false, ops: [hit(8)] }
    const card = line(['hydromancer', 'oilman', 'stormcaller', 'warrior', 'lancer', 'archer'], {
      ...battle,
      forms: [{ ...target, acts: [act] }]
    })
    expect(card(1).grants[0]).toEqual({
      team: FOE,
      id: 'wet',
      through: position(5, US),
      targets: [position(3, US)]
    })
    expect(card(2, FOE).marks).toEqual([
      { team: FOE, id: 'wet', n: 4, used: false },
      { team: FOE, id: 'oil', n: 1, used: false }
    ])
    expect(card(3).marks).toEqual([])
    expect(card(3).usedFoeDebuffs).toEqual([{ team: FOE, id: 'wet', n: 3, used: true }])
    expect(card(5).usedFoeDebuffs).toEqual([])
    expect(card(4, FOE).marks.map(({ id }) => id)).toEqual(['wet', 'oil'])
    expect(card(6, FOE).marks.map(({ id }) => id)).toEqual(['oil'])
  })

  it('keeps enemy buffs in the details and off the order cards and their links', () => {
    const act = { name: '霧', wait: 1, magic: true, ops: [gain('evade', 2), inflict('weak', 1)] }
    const card = line(['mentor', 'warrior'], {
      ...battle,
      forms: [{ ...target, acts: [act] }]
    })
    expect(card(1, FOE).grants.map(({ id }) => id)).toEqual(['weak'])
    expect(card(2).marks).toContainEqual({ team: US, id: 'charge', n: 1, used: true })
    expect(card(2).detailMarks.some(({ team }) => team === FOE)).toBe(false)
    expect(card(2, FOE).marks).toEqual([])
    expect(card(2, FOE).detailMarks).toContainEqual({ team: FOE, id: 'evade', n: 1, used: false })
  })

  it('tracks a repeated charge across the round boundary in order of casting', () => {
    const card = line(['warrior', 'swordsman', 'mentor', 'mime'], { ...battle, rounds: 2 })
    expect(card(3).grants[0].targets).toEqual([position(5, US)])
    expect(card(4).grants[0].targets).toEqual([position(6, US)])
    expect(card(7).grants[0].targets).toEqual([])
  })

  it('drops the previous form’s debuffs but keeps ones given after a lethal hit', () => {
    const act = { name: '棒', wait: 1, magic: false, ops: [hit(8)] }
    const card = line(['wizard', 'axeman', 'warrior'], {
      ...battle,
      forms: [
        { ...target, hp: 1 },
        { ...target, acts: [act] }
      ]
    })
    expect(card(2).grants[0].through).toBe(position(3, FOE))
    expect(card(2, FOE).marks).toEqual([{ team: FOE, id: 'sunder', n: 2, used: false }])
    expect(card(3).marks).toEqual([])
  })

  it('ends a range on dispel, without treating dispel as a boosted attack', () => {
    const act = { name: '夜風', wait: 2, magic: true, ops: [{ do: 'dispel' } as const] }
    const card = line(['priest', 'mentor', 'warrior'], {
      ...battle,
      forms: [{ ...target, acts: [act] }]
    })
    expect(card(1).grants[0]).toMatchObject({ through: position(2, US), targets: [] })
    expect(card(2).grants[0].targets).toEqual([])
    expect(card(2, FOE).marks).toEqual([])
    expect(card(3).marks).toEqual([])
  })

  it('keeps guard and weak on the ally even when guard blocks an enemy attack', () => {
    const act = { name: '棒', wait: 1, magic: false, ops: [hit(10), inflict('weak', 1)] }
    const card = line(['knight', 'warrior'], { ...battle, forms: [{ ...target, acts: [act] }] })
    expect(card(1, FOE).marks).toEqual([])
    expect(card(1, FOE).grants[0].targets).toEqual([position(2, US)])
    expect(new Set(card(2).marks.map(({ id }) => id))).toEqual(new Set(['guard', 'weak']))
    expect(card(2, FOE).marks).toEqual([])
  })
})
