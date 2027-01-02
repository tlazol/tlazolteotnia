import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Flow } from '#/components/buff-de-buff/flow'
import {
  CardContents,
  effectsText,
  markLabel,
  traceEffects
} from '#/components/buff-de-buff/lineup-effects'
import { activeStatuses, StatusChips, UnitDetail } from '#/components/buff-de-buff/parts'
import { turnLines } from '#/lib/buff-de-buff/describe'
import {
  type Battle,
  FOE,
  type Op,
  previewEffects,
  type Skill,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import {
  type CardEffects,
  lineupEffects,
  ownStatuses,
  position
} from '#/lib/buff-de-buff/lineup-effects'
import { stages } from '#/lib/buff-de-buff/stages'
import { statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { battleTimeline, lineupCards, phoneLineup } from '#/lib/buff-de-buff/timeline'
import { gain, getUnit, heal, hit, inflict, magic, units } from '#/lib/buff-de-buff/units'
import solutions from './fixtures/buff-de-buff-solutions.json'

const target = { name: '的', art: 'slime', hp: 1000, acts: [] }
const battle: Battle = { hp: 100, rounds: 1, forms: [target] }

describe('buff-de-buff action effects', () => {
  it('distinguishes the duration of might from the attacks it boosts', () => {
    const order = ['priest', 'sage', 'stormcaller', 'skater', 'warrior'].map(getUnit)
    const log = previewEffects(battle, order)
    const played = simulate(battle, order, true).log
    expect(log.slice(0, -1)).toEqual(played.slice(0, -1))
    expect(log.at(-1)?.effects).toEqual(played.at(-1)?.effects)
    const actions = log.map((turn) => turn.effects[US])
    expect(actions[0].given[US]).toEqual({ might: 3 })
    expect(actions.map((action) => action.before[US].might ?? 0)).toEqual([0, 3, 2, 1, 0])
    expect(actions[2].used[US]).toEqual({ might: 2, arcana: 3 })
    expect(actions[3].used[US]).toEqual({ might: 1, arcana: 2 })
    // Lightning makes less of might than the sword of the skater does.
    expect(actions[2].suited).toEqual([{ might: false, arcana: true }, {}])
    expect(actions[3].suited).toEqual([{ might: true, arcana: true }, {}])
    expect(actions[4].used[US]).toEqual({ arcana: 1 })
  })

  it('counts a boost as suited if any attack of the action is what it was made for', () => {
    const battles = { ...battle, start: { arcana: 1, psyche: 1 } }
    const order = [{ spell: false, ops: [hit(5), magic(5), hit(5)] }]
    const [turn] = previewEffects(battles, order)
    expect(turn.effects[US].suited).toEqual([{ arcana: true, psyche: false }, {}])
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
    const attack = { name: '棒', wait: 1, spell: false, ops: [hit(8), inflict('weak', 2)] }
    const fight = { ...battle, forms: [{ ...target, acts: [attack] }] }
    const [first, second] = previewEffects(fight, ['knight', 'warrior'].map(getUnit))
    expect(first.effects[US].given[US]).toEqual({ guard: 3 })
    expect(first.effects[FOE]?.before[US]).toMatchObject({ guard: 3 })
    expect(first.effects[FOE]?.used[US]).toEqual({ guard: 3 })
    expect(first.effects[FOE]?.given[US]).toEqual({ weak: 2 })
    expect(second.effects[US].used[US]).toEqual({ weak: 2 })
  })

  it('keeps charge when stunned but spends it even on a miss', () => {
    const stun = { name: '気絶', wait: 1, spell: false, ops: [inflict('stun', 1)] }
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
    const attack = { name: '棒', wait: 1, spell: false, ops: [hit(100)] }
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
    return (at: number, actor: 0 | 1 | 'final' = US) => cards[position(at, actor)]
  }

  function trace(selected: CardEffects, card: CardEffects, ops?: Op[]) {
    const link = traceEffects(selected, [card])?.links[0]
    return renderToStaticMarkup(createElement(CardContents, { card, trace: link, ops }))
  }

  it('orders simultaneous grants by the glossary and puts applied marks first', () => {
    const buffs = { spell: false, ops: [gain('strength', 1), gain('mana', 1), gain('might', 1)] }
    const cards = lineupEffects(previewEffects(battle, [buffs, getUnit('warrior')]))
    expect(cards[position(1, US)].grants.map(({ id }) => id)).toEqual(['might', 'strength', 'mana'])
    expect(cards[position(2, US)].marks.map(({ id, used }) => [id, used])).toEqual([
      ['might', true],
      ['strength', true],
      ['mana', false]
    ])
  })

  it('draws might over three turns, but charge only on the first attack', () => {
    const card = line(['priest', 'mentor', 'wizard', 'swordsman', 'warrior'])
    const attack = position(4, US)
    expect(card(1).grants).toEqual([{ team: US, id: 'might', through: attack, targets: [attack] }])
    expect(card(2).grants[0]).toMatchObject({ id: 'charge', through: attack, targets: [attack] })
    expect(card(3).marks).toEqual([{ team: US, id: 'might', n: 2, used: false }])
    expect(card(4).marks.map(({ id }) => id)).toEqual(['might', 'charge'])
    expect(card(5).marks).toEqual([])
  })

  it('distinguishes holding a buff, using it and waiting for the next attack', () => {
    const card = line(['priest', 'mentor', 'wizard', 'swordsman'])
    const held = trace(card(1), card(3))
    expect(held).toContain('bdb-status-icon')
    expect(held).not.toContain('data-use=')
    const skipped = trace(card(2), card(3))
    expect(skipped).toContain('data-link="mid"')
    expect(skipped).not.toContain('bdb-status-icon')
    expect(skipped).not.toContain('data-use=')
    const attack = trace(card(2), card(4))
    expect(attack).toContain('bdb-status-icon')
    expect(attack).toContain('data-use="buff"')
  })

  it('keeps the source distinct even when it uses its own boost immediately', () => {
    const card = line(['coach', 'juggler', 'warrior'])
    const source = trace(card(2), card(2))
    expect(source).toContain('data-link="start"')
    expect(source).not.toContain('data-use=')
    expect(trace(card(2), card(3))).toContain('data-use="buff"')
  })

  it('traces both barrier and sunder from the brawler to their recipient', () => {
    const card = line(['mason', 'brawler', 'warrior'])
    for (const recipient of [card(2), card(3)]) {
      const html = trace(card(2), recipient)
      expect(html).toContain('class="bdb-trail" data-kind="buff"')
      expect(html).toContain('class="bdb-trail" data-kind="debuff"')
    }
  })

  it('shows the last turn of vulnerability on the slime even though its final strike ignores it', () => {
    const fight = stages[0].battle
    const order = ['wizard', 'priest', 'warrior'].map(getUnit)
    const cards = lineupEffects(previewEffects(fight, order))
    const wizard = cards[position(1, US)]
    const final = cards[position(3, 'final')]
    expect(wizard.grants).toEqual([
      { team: FOE, id: 'vulnerable', through: final.index, targets: [position(3, US)] }
    ])
    expect(final.marks).toEqual([{ team: FOE, id: 'vulnerable', n: 1, used: false }])
    expect(effectsText(final)).toContain('敵の脆弱')
    const attack = trace(wizard, cards[position(3, US)])
    expect(attack).toContain('data-use="debuff"')
    expect(attack).not.toContain('bdb-status-icon')
    const strip = trace(wizard, final)
    expect(strip).not.toContain('data-use=')
    expect(strip).toContain('data-link="end"')
    expect(strip).toContain('bdb-status-icon')
    expect(lineupEffects(simulate(fight, order, true).log)[final.index]).toBeUndefined()
  })

  it('keeps only surviving debuffs after the scheduled move and end-of-turn ticks', () => {
    const act = { name: '棒', wait: 1, spell: false, ops: [hit(10)] }
    const start = { stun: 1, weak: 1, poison: 3 }
    const fight = { ...battle, forms: [{ ...target, acts: [act], start }] }
    const order = [getUnit('wizard')]
    for (const log of [previewEffects(fight, order), simulate(fight, order, true).log]) {
      const cards = lineupEffects(log)
      expect(cards[position(1, FOE)].marks.map(({ id }) => id)).toContain('stun')
      expect(cards[position(1, 'final')].marks).toEqual(
        expect.arrayContaining([
          { team: FOE, id: 'poison', n: 2, used: false },
          { team: FOE, id: 'vulnerable', n: 3, used: false }
        ])
      )
      expect(cards[position(1, 'final')].marks).toHaveLength(2)
    }
  })

  it.each([
    { at: 1, given: {} },
    { at: 4, given: { burn: 3, plague: 6 } },
    { at: 5, given: { plague: 5 } }
  ])('extends only active debuffs with the torturer in slot $at of 2-6', ({ at, given }) => {
    const stage = stages.find(({ id }) => id === '2-6')
    if (!stage) throw new Error('Missing stage 2-6')
    // Burn from turn 2 lasts through turn 4 unless the torturer catches it in time.
    const names = ['beekeeper', 'pyromancer', 'plaguedoctor', 'witch', 'torturer', 'ninja', 'twins']
    names[4] = names[at - 1]
    names[at - 1] = 'torturer'
    const order = names.map(getUnit)
    const { battle } = stage
    const caught = at === 4
    const ninja = position(6, US)
    for (const log of [previewEffects(battle, order), simulate(battle, order, true).log]) {
      const cards = lineupEffects(log)
      expect(log[at - 1].effects[US].given[FOE]).toEqual(given)
      const source = cards[position(2, US)]
      const extender = cards[position(at, US)]
      const strip = trace(source, extender)
      expect(strip.includes('+2')).toBe(caught)
      const detail = renderToStaticMarkup(
        createElement(UnitDetail, { unit: order[1], effects: source })
      )
      expect(detail).toContain(caught ? '2→4ターン' : '>2ターン<')
      expect(source.grants[0]).toMatchObject({
        id: 'burn',
        through: caught ? position(6, FOE) : position(4, US),
        targets: caught ? [position(3, FOE), ninja, position(6, FOE)] : [position(3, FOE)]
      })
      expect(log[5].effects[US].used[FOE].burn).toBe(caught ? 1 : undefined)
    }
  })

  it('lists exactly the debuffs the torturer can extend, even before choosing an order', () => {
    const debuffs = statusIds.filter((id) => statuses[id].kind === 'debuff')
    const start = Object.fromEntries(debuffs.map((id) => [id, 1]))
    const unit = getUnit('torturer')
    const [turn] = previewEffects({ ...battle, forms: [{ ...target, start }] }, [unit])
    const extended = turn.effects[US].extensions ?? []
    const detail = renderToStaticMarkup(createElement(UnitDetail, { unit }))
    expect(detail).toContain(`延長できるデバフ（${extended.length}種）`)
    for (const id of debuffs) {
      expect(detail.includes(`<span>${statuses[id].name}</span>`)).toBe(
        extended.some((item) => item.id === id)
      )
    }
    expect(
      renderToStaticMarkup(createElement(UnitDetail, { unit: getUnit('bard') }))
    ).not.toContain('延長できるデバフ')
  })

  it('draws both lines to the one blast of two bombs', () => {
    const card = line(['bomber', 'mime', 'warrior', 'swordsman', 'monk', 'priest', 'wizard'])
    for (const at of [1, 2]) {
      const [grant] = card(at).grants
      expect(grant).toMatchObject({ id: 'bomb', through: position(5, US) })
      expect(grant.duration).toBeUndefined()
    }
  })

  it('tells how much stronger a stacked bomb is', () => {
    const { log } = simulate(battle, ['bomber', 'mime', 'warrior'].map(getUnit), true)
    const { statuses, stacks } = log[2].after
    const active = activeStatuses(FOE, statuses[FOE], stacks?.[FOE])
    expect(active).toEqual([{ id: 'bomb', team: FOE, n: 2, grants: 2 }])
    expect(markLabel(active[0])).toBe('敵の爆弾 残り2ターン（威力×1.2）')
    const chips = renderToStaticMarkup(createElement(StatusChips, { active, onPick() {} }))
    expect(chips).toContain('<b>2</b><small>×1.2</small>')
    const single = activeStatuses(FOE, log[0].after.statuses[FOE], log[0].after.stacks?.[FOE])
    expect(
      renderToStaticMarkup(createElement(StatusChips, { active: single, onPick() {} }))
    ).not.toContain('×')
    expect(turnLines(log[1].events, []).map(({ text }) => text)).toContain(
      '敵の爆弾を重ねた　残り4ターン（威力×1.2）'
    )
  })

  it('counts repeated and copied extensions without treating a second grant as one', () => {
    const card = line(['priest', 'dancer', 'bard', 'courier', 'mime'])
    expect(card(3).extensions).toEqual([{ team: US, id: 'might', from: 2, to: 6 }])
    expect(card(1).grants[0].duration).toEqual({ from: 3, to: 9 })
    const detail = renderToStaticMarkup(
      createElement(UnitDetail, { unit: getUnit('priest'), effects: card(1) })
    )
    expect(detail).toContain('3→9人分')
    const repeated = line(['priest', 'mime'])
    expect(repeated(1).grants[0].duration).toBeUndefined()
    expect(repeated(2).extensions).toBeUndefined()
  })

  it('shares one duration across stacked timers and starts over after expiry', () => {
    const wet = line(['hydromancer', 'warrior', 'skater', 'torturer'])
    for (const at of [1, 3]) expect(wet(at).grants[0].duration).toEqual({ from: 6, to: 8 })
    const expired = line([
      'hydromancer',
      'warrior',
      'ninja',
      'twins',
      'priest',
      'skater',
      'torturer'
    ])
    expect(expired(1).grants[0].duration).toBeUndefined()
    expect(expired(6).grants[0].duration).toEqual({ from: 2, to: 4 })
  })

  it('traces both sources of poison through the ninja to the final strike in 2-6', () => {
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
        through: position(7, 'final'),
        targets: [ninja]
      })
      const strip = trace(card(at), card(7))
      expect(strip).toContain('data-link="mid"')
      expect(strip).not.toContain('bdb-status-icon')
    }
    expect(card(7, 'final').marks).toContainEqual({ team: FOE, id: 'poison', n: 1, used: false })
    expect(card(3).grants.find(({ id }) => id === 'frog')?.through).toBe(position(3, FOE))
    expect(card(7).marks).toEqual([])
    expect(card(7).usedFoeStatuses).toEqual([
      { team: FOE, id: 'poison', n: 2, used: true },
      { team: FOE, id: 'burn', n: 3, used: true },
      { team: FOE, id: 'bleed', n: 1, used: true },
      { team: FOE, id: 'plague', n: 2, used: true }
    ])
  })

  it('ends poison on the ally who consumes it even if the enemy never acts', () => {
    const card = line(['poisoner', 'gasman', 'ninja'])
    const burst = position(2, US)
    expect(card(1).grants[0]).toMatchObject({ through: burst, targets: [burst] })
    expect(card(3).usedFoeStatuses).toEqual([])
  })

  it('traces wet for its full duration and records which ally uses it', () => {
    const act = { name: '棒', wait: 2, spell: false, ops: [hit(8)] }
    const card = line(['hydromancer', 'judge', 'stormcaller', 'warrior', 'lancer', 'archer'], {
      ...battle,
      forms: [{ ...target, acts: [act] }]
    })
    expect(card(1).grants[0]).toEqual({
      team: FOE,
      id: 'wet',
      through: position(5, US),
      targets: [position(3, US), position(4, US), position(5, US)],
      lesser: [position(4, US), position(5, US)]
    })
    expect(card(2, FOE).marks).toEqual([
      { team: FOE, id: 'wet', n: 4, used: false },
      { team: FOE, id: 'guilt', n: 1, used: false }
    ])
    expect(card(3).marks).toEqual([])
    expect(card(3).usedFoeStatuses).toEqual([{ team: FOE, id: 'wet', n: 3, used: true }])
    expect(card(5).usedFoeStatuses).toEqual([{ team: FOE, id: 'wet', n: 1, used: true }])
    expect(card(6).usedFoeStatuses).toEqual([])
    expect(card(4, FOE).marks.map(({ id }) => id)).toEqual(['wet', 'guilt'])
    expect(card(6, FOE).marks.map(({ id }) => id)).toEqual(['guilt'])
  })

  it('gives whoever a boost was not made for a lesser star', () => {
    const card = line(['sage', 'warrior', 'stormcaller'])
    const star = (at: number) =>
      trace(card(1), card(at)).match(/<span class="bdb-impact"[^>]*>/)?.[0]
    expect(star(2)).toContain('data-lesser')
    expect(star(3)).toBeTruthy()
    expect(star(3)).not.toContain('data-lesser')
  })

  it('shows a remaining enemy buff under the next enemy card without changing grant flags', () => {
    const act = { name: '霧', wait: 1, spell: true, ops: [gain('evade', 2), inflict('weak', 1)] }
    const card = line(['mentor', 'warrior'], {
      ...battle,
      forms: [{ ...target, acts: [act] }]
    })
    expect(card(1, FOE).grants.map(({ id }) => id)).toEqual(['weak'])
    expect(card(1, FOE).marks).toEqual([])
    expect(card(2).marks).toContainEqual({ team: US, id: 'charge', n: 1, used: true })
    expect(card(2).marks.some(({ team }) => team === FOE)).toBe(false)
    expect(card(2, FOE).marks).toEqual([{ team: FOE, id: 'evade', n: 1, used: false }])
    expect(effectsText(card(2, FOE))).toContain('敵の回避')
  })

  it('shows held buffs alongside debuffs and removes stolen buffs from later enemy cards', () => {
    const act = { name: '棒', wait: 1, spell: false, ops: [hit(8)] }
    const fight = { ...battle, forms: [{ ...target, start: { might: 3 }, acts: [act] }] }
    const order = ['wizard', 'thief'].map(getUnit)
    for (const log of [previewEffects(fight, order), simulate(fight, order, true).log]) {
      const cards = lineupEffects(log)
      const first = cards[position(1, FOE)]
      expect(first.marks).toEqual([
        { team: FOE, id: 'might', n: 3, used: true },
        { team: FOE, id: 'vulnerable', n: 3, used: false }
      ])
      const strip = renderToStaticMarkup(createElement(CardContents, { card: first }))
      expect(strip).toContain('data-kind="buff"')
      expect(strip).toContain('data-kind="debuff"')
      expect(cards[position(2, FOE)].marks.map(({ id }) => id)).toEqual(['vulnerable'])
      expect(cards[position(2, 'final')].marks.map(({ id }) => id)).toEqual(['vulnerable'])
    }
  })

  it('shows a combo stolen by the enemy even on a move that does not use it', () => {
    const steal = { name: '写し取り', wait: 1, spell: true, ops: [{ do: 'steal' } as const] }
    const card = line(['warrior', 'priest'], { ...battle, forms: [{ ...target, acts: [steal] }] })
    expect(card(1, FOE).marks).toEqual([])
    expect(card(2, FOE).marks).toEqual([{ team: FOE, id: 'combo', n: 1, used: false }])
  })

  it('shows enemy buffs only while no card is selected', () => {
    const act = { name: '霧', wait: 1, spell: true, ops: [inflict('weak', 2)] }
    const start = { guard: 5, ward: 5, might: 5, arcana: 5, regen: 5 }
    const card = line(['wizard', 'warrior'], {
      ...battle,
      forms: [{ ...target, start, acts: [act] }]
    })
    const enemy = card(1, FOE)
    const idle = renderToStaticMarkup(createElement(CardContents, { card: enemy }))
    expect(idle.match(/data-kind="buff"/g)).toHaveLength(5)
    for (const selected of [enemy, card(1)]) {
      const strip = trace(selected, enemy, act.ops)
      expect(strip).toContain(selected === enemy ? 'data-link="start"' : 'data-link="mid"')
      expect(strip).not.toContain('data-kind="buff"')
    }
    expect(card(2, 'final').marks).toContainEqual({ team: FOE, id: 'guard', n: 3, used: false })
  })

  it('flags only the statuses in the skill itself, not others the action raised', () => {
    const order = ['architect', 'bard', 'poisoner', 'pharmacist', 'mime']
    const card = line(order)
    const raised = order.map((_, i) => card(i + 1).grants.map(({ id }) => id))
    expect(raised).toEqual([['rampart'], ['rampart'], ['poison'], ['poison'], ['poison']])
    const flagged = order.map((id, i) =>
      renderToStaticMarkup(
        createElement(CardContents, { card: card(i + 1), ops: getUnit(id).ops })
      ).includes('bdb-grant')
    )
    expect(flagged).toEqual([true, false, true, true, false])
  })

  it('finds the statuses a skill gives in either branch of a condition', () => {
    const then = [heal(6), gain('barrier', 10)]
    const when = { is: 'hpFull', on: 'own' } as const
    expect(ownStatuses([{ do: 'if', when, then, else: [gain('guard', 3)] }])).toEqual([
      'barrier',
      'guard'
    ])
    expect(ownStatuses(getUnit('tailor').ops)).toEqual(['barrier', 'armor'])
  })

  it('tracks a repeated charge across the round boundary in order of casting', () => {
    const card = line(['warrior', 'swordsman', 'mentor', 'mime'], { ...battle, rounds: 2 })
    expect(card(3).grants[0].targets).toEqual([position(5, US)])
    expect(card(4).grants[0].targets).toEqual([position(6, US)])
    expect(card(7).grants[0].targets).toEqual([])
  })

  it('drops the previous form’s debuffs but keeps ones given after a lethal hit', () => {
    const act = { name: '棒', wait: 1, spell: false, ops: [hit(8)] }
    const card = line(['wizard', 'axeman', 'warrior'], {
      ...battle,
      forms: [
        { ...target, hp: 1 },
        { ...target, acts: [act] }
      ]
    })
    expect(card(2).grants[0].through).toBe(position(3, 'final'))
    expect(card(2, FOE).marks).toEqual([{ team: FOE, id: 'sunder', n: 2, used: false }])
    expect(card(3).marks).toEqual([])
  })

  it('ends a range on dispel, without treating dispel as a boosted attack', () => {
    const act = { name: '夜風', wait: 2, spell: true, ops: [{ do: 'dispel' } as const] }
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
    const act = { name: '棒', wait: 1, spell: false, ops: [hit(10), inflict('weak', 1)] }
    const card = line(['knight', 'warrior'], { ...battle, forms: [{ ...target, acts: [act] }] })
    expect(card(1, FOE).marks).toEqual([])
    expect(card(1, FOE).grants[0].targets).toEqual([position(2, US)])
    expect(new Set(card(2).marks.map(({ id }) => id))).toEqual(new Set(['guard', 'weak']))
    expect(card(2, FOE).marks).toEqual([])
  })
})

describe('the whole battle in one list', () => {
  /** The rows as text, with the names of their status chips in brackets. */
  function rows(fight: Battle, order: string[], played = false) {
    const result = played ? simulate(fight, order.map(getUnit), true) : undefined
    const html = renderToStaticMarkup(
      createElement(Flow, {
        timeline: battleTimeline(fight, order, result),
        round: 0,
        onPick: () => {},
        close: () => {}
      })
    )
    const list = html.slice(html.indexOf('<ol'), html.indexOf('</ol>'))
    return list
      .replace(/<button[^>]*class="bdb-chip"[^>]*aria-label="([^"]*)".*?<\/button>/g, '[$1]')
      .split(/<li(?= class="is-foe"| class="bdb-flow| style| data-idle)/)
      .slice(1)
      .map((row) => row.replace(/^[^>]*>|<[^>]*>/g, ''))
  }
  const strike = { name: '棒', wait: 2, spell: false, ops: [hit(8)] }

  it('shows the full duration on the source and the remaining turns on the torturer', () => {
    const stage = stages.find(({ id }) => id === '2-6')
    if (!stage) throw new Error('Missing stage 2-6')
    const order = ['beekeeper', 'ninja', 'plaguedoctor', 'pyromancer', 'twins', 'torturer', 'witch']
    for (const played of [false, true]) {
      const flow = rows(stage.battle, order, played)
      expect(flow[2]).toContain('4→6ターン')
      expect(flow[4]).toContain('2→4ターン')
      expect(flow[6]).toContain('疫病 残り2→4ターン、やけど 残り1→3ターン')
    }
    const earlier = rows(stage.battle, [
      'beekeeper',
      'witch',
      'torturer',
      'pyromancer',
      'plaguedoctor',
      'twins',
      'ninja'
    ])
    // Poison, bleeding and a frog's turn are all there, but none of them has turns to add to.
    expect(earlier[0]).not.toContain('延長')
    expect(earlier[2]).toContain('この順番では延長なし')
    expect(earlier[4]).not.toContain('→')
  })

  it('shows enemy evasion at first use on each affected ally, before and after the fight', () => {
    const stage = stages.find((stage) => stage.id === '2-3')
    if (!stage) throw new Error('Missing stage 2-3')
    const { battle, first } = stage
    for (const played of [false, true]) {
      const [archer, berserker, juggler] = rows(battle, first, played)
      expect(archer).not.toContain('敵の回避')
      expect(berserker).toContain('[敵の回避 6回]')
      expect(juggler).toContain('[敵の回避 5回]')
    }
    const { ally } = battleTimeline(battle, first).rounds[0][1]
    expect(effectsText(ally.effects)).toContain('敵の回避')
    expect(ally.effects?.marks).toEqual([])
  })

  it('keeps the bomb off the swordsman and reveals its damage only after fighting', () => {
    const stage = stages.find((stage) => stage.id === '2-4')
    if (!stage) throw new Error('Missing stage 2-4')
    const { battle } = stage
    const order = solutions['2-4']
    const result = simulate(battle, order.map(getUnit), true)
    const { ally } = battleTimeline(battle, order, result).rounds[0][4]
    expect(ally.damage).toBe(60)
    expect(rows(battle, order)[5]).not.toContain('爆弾160')
    expect(rows(battle, order, true)[5]).toContain('直接攻撃60、爆弾160')
  })

  it('separates reflection, retaliation and poison from a direct attack', () => {
    const act = { ...strike, wait: 1, ops: [magic(8, 'ice'), hit(4)] }
    const fight = {
      ...battle,
      start: { reflect: 1, counter: 2 },
      forms: [{ ...target, start: { poison: 3 }, acts: [act] }]
    }
    const order = ['warrior']
    const result = simulate(fight, order.map(getUnit), true)
    const { ally } = battleTimeline(fight, order, result).rounds[0][0]
    expect(ally.damage).toBe(12)
    expect(rows(fight, order, true)[0]).toContain('直接攻撃12、反射8、反撃2、毒3')
  })

  it('puts enemy actions between the allies, with the effects at work on both sides', () => {
    const fight = { ...battle, forms: [{ ...target, start: { wet: 3 }, acts: [strike] }] }
    const [knight, wizard, foe, warrior, final, ...rest] = rows(fight, [
      'knight',
      'wizard',
      'warrior'
    ])
    expect(knight).toMatch(/^1\. /)
    expect(wizard).toMatch(/^2\. .*\[味方の/)
    expect(foe).toMatch(/^的の棒相手を攻撃して物理ダメージ \(8\)を与えます。\[敵の.*相手\[味方の/)
    expect(warrior).toMatch(/^3\. .*敵\[敵の脆弱/)
    expect(final).toMatch(/^的のとどめの一撃/)
    expect(rest).toEqual([])
  })

  it('separates the rounds and marks where a battle ended', () => {
    const fight = { ...battle, rounds: 2, forms: [{ ...target, hp: 30 }] }
    const order = ['warrior', 'swordsman']
    expect(rows(fight, order).filter((row) => /周目$/.test(row))).toEqual(['1周目', '2周目'])
    const played = rows(fight, order, true)
    expect(played.indexOf('3ターン目で勝利')).toBe(5)
    expect(played.at(-1)).toMatch(/^4\. /)
  })

  it('keeps the rest of the forecast below the mark after a defeat', () => {
    const fight = { ...battle, hp: 5, forms: [{ ...target, acts: [strike] }] }
    const order = ['warrior', 'swordsman', 'monk', 'lancer']
    const planned = rows(fight, order)
    const played = rows(fight, order, true)
    expect(played.indexOf('2ターン目で敗北')).toBe(3)
    expect(played[2]).toMatch(/^的の棒/)
    expect(played.slice(4)).toEqual(planned.slice(3))
    expect(played.slice(4).map((row) => row.slice(0, 2))).toEqual(['3.', '4.', '的の', '的の'])
  })

  it('puts the mark before an enemy move that the party did not live to see', () => {
    const act = { ...strike, wait: 1 }
    const forms = [{ ...target, start: { counter: 5 }, acts: [act] }]
    const played = rows({ ...battle, hp: 5, forms }, ['warrior', 'swordsman'], true)
    expect(played.indexOf('1ターン目で敗北')).toBe(1)
    expect(played[2]).toMatch(/^的の棒/)
  })
})

describe('the lineup and the full battle list', () => {
  it('fits at most five actions across on a phone, including enemy moves and open slots', () => {
    for (const { battle, first, pick } of stages) {
      for (const round of battleTimeline(battle, first).rounds) {
        const cards = lineupCards(round, pick)
        const { rows, columns, fullRows } = phoneLineup(cards)
        expect(columns).toBeLessThanOrEqual(5)
        expect(rows).toBe(Math.ceil(cards.length / 5))
        expect(columns * rows).toBeGreaterThanOrEqual(cards.length)
        const compact = cards.slice(fullRows * columns)
        expect(compact.length).toBeLessThanOrEqual(2)
        expect(compact.every((card) => card.kind === 'foe')).toBe(true)
      }
    }
  })

  it('compacts a final enemy row only when it contains no editable slots', () => {
    const act = { name: '棒', spell: false, ops: [hit(5)], wait: 1 }
    const fight = { ...battle, forms: [{ ...target, acts: [act] }] }
    const { rounds } = battleTimeline(fight, ['knight'])
    const [ally, foe, final] = lineupCards(rounds[0], 1)
    const slots = lineupCards([], 25)
    expect(phoneLineup([...slots, foe, final])).toEqual({ columns: 5, rows: 6, fullRows: 5 })
    expect(phoneLineup([...slots, ally, final]).fullRows).toBe(6)
    expect(phoneLineup([...slots, slots[0], final]).fullRows).toBe(6)
    expect(phoneLineup([...slots, foe, foe, final]).fullRows).toBe(6)
    expect(phoneLineup([...slots, final]).fullRows).toBe(5)
  })

  it('leaves empty slots before the final strike, after the regular enemy move', () => {
    const act = { name: '棒', spell: false, ops: [hit(5)], wait: 2 }
    const fight = { ...battle, forms: [{ ...target, acts: [act] }], rounds: 2 }
    const { rounds, final } = battleTimeline(fight, ['knight'])
    expect(lineupCards(rounds[0], 2).map((card) => card.kind)).toEqual(['ally', 'empty'])
    const cards = lineupCards(rounds[1], 2)
    expect(cards.map((card) => card.kind)).toEqual(['ally', 'foe', 'empty', 'foe'])
    expect(cards[1]).toMatchObject({ at: 2, turn: 2, partyEffects: { guard: 6 } })
    expect(cards[3]).toBe(final)
    expect(final).toMatchObject({ at: 'final', turn: 2, effects: { index: position(2, 'final') } })
    const empty = battleTimeline(fight, [])
    expect(lineupCards(empty.rounds[1], 2)).toEqual([
      { kind: 'empty', slot: 0 },
      { kind: 'empty', slot: 1 }
    ])
  })

  it('totals damage per ally across rounds and leaves unplayed cards without effects', () => {
    const fight = { ...battle, forms: [{ ...target, hp: 30 }], rounds: 2 }
    const order = ['warrior', 'swordsman']
    const result = simulate(fight, order.map(getUnit), true)
    const { rounds, final } = battleTimeline(fight, order, result)
    expect(final).toBeUndefined()
    // The last blow counts in full, though the enemy had less HP left.
    for (const round of rounds) expect(round.map(({ ally }) => ally.damage)).toEqual([24, 15])
    expect(rounds[1][0].ally.effects?.index).toBe(position(3, US))
    expect(rounds[1][1].ally.effects).toBeUndefined()
  })

  it('shows the same line after a defeat as before it, telling apart what never happened', () => {
    let early = 0
    for (const { battle, first, pick } of stages) {
      const result = simulate(battle, first.map(getUnit), true)
      if (result.won) continue
      const { turns } = result
      if (turns < first.length * battle.rounds) early++
      const forecast = battleTimeline(battle, first)
      const played = battleTimeline(battle, first, result)
      // The forecast replaces the log, so both must agree up to the fatal turn.
      const preview = previewEffects(battle, first.map(getUnit))
      expect(preview.slice(0, turns - 1)).toEqual(result.log.slice(0, -1))
      for (const [i, round] of played.rounds.entries()) {
        const cards = lineupCards(round, pick).filter((card) => card.kind !== 'empty')
        const before = lineupCards(forecast.rounds[i], pick).filter((card) => card.kind !== 'empty')
        expect(before.every((card) => card.planned)).toBe(true)
        expect(cards.map(({ kind, turn, effects }) => ({ kind, turn, effects }))).toEqual(
          before.map(({ kind, turn, effects }) => ({ kind, turn, effects }))
        )
        for (const card of cards) {
          if (card.turn !== turns) expect(card.planned).toBe(card.turn > turns)
        }
      }
    }
    expect(early).toBeGreaterThan(0)
  })

  it('goes back to the forecast on a restart, except for the damage dealt last time', () => {
    const act = { name: '棒', spell: false, ops: [hit(5)], wait: 1 }
    const fight = { ...battle, hp: 6, forms: [{ ...target, acts: [act] }] }
    const order = ['warrior', 'swordsman', 'priest']
    const result = simulate(fight, order.map(getUnit), true)
    expect(result).toMatchObject({ won: false, turns: 2 })
    const played = battleTimeline(fight, order, result)
    const again = battleTimeline(fight, order, result, true)
    const dealt = ({ rounds }: typeof again) =>
      rounds[0].map(({ ally }) => [ally.damage, ally.turnDamage])
    expect(dealt(again)).toEqual(dealt(played))
    expect(again.rounds[0][0].ally.damage).toBeGreaterThan(0)
    const plain = again.rounds.map((round) =>
      round.map((turn) => ({ ...turn, ally: { ...turn.ally, damage: 0, turnDamage: undefined } }))
    )
    expect({ ...again, rounds: plain }).toEqual(battleTimeline(fight, order))
  })

  it('keeps the rounds before a pause as they were fought and plans only the next', () => {
    const act = { name: '棒', spell: false, ops: [hit(5)], wait: 2 }
    const fight = { ...battle, forms: [{ ...target, acts: [act] }], rounds: Infinity, toll: 10 }
    const first = ['warrior', 'swordsman']
    const next = ['priest', 'swordsman', 'warrior']
    const past = [first]
    const line = (order: string[]) => order.map(getUnit)
    const before = simulate(fight, line(first), true).log.slice(0, 2)
    const { log } = simulate(fight, line(next), true, past.map(line))
    expect(log.slice(0, 2)).toEqual(before)
    expect(previewEffects(fight, line(next), past.map(line)).slice(0, 2)).toEqual(before)

    const paused = battleTimeline(fight, next, undefined, false, past)
    expect(paused.standing).toEqual(before[1].after)
    expect(paused.actors.map(({ id }) => id)).toEqual([...first, ...next])
    expect(paused.rounds.map((round) => round.map(({ ally }) => ally.turn))).toEqual([
      [1, 2],
      [3, 4, 5]
    ])
    // The heavy blow ends each round, wherever that falls. Two rounds go by before it grows.
    const blows = paused.rounds.map((round) => round.map(({ foe }) => foe?.move.toll))
    expect(blows).toEqual([
      [undefined, true],
      [undefined, undefined, true]
    ])
    const { act: blow, shots } = paused.rounds[1][2].foe?.move ?? {}
    expect(blow?.ops).toEqual([hit(10)])
    expect(shots).toBeUndefined()
    const planned = paused.rounds.map((round) => round.map(({ ally }) => ally.planned))
    expect(planned).toEqual([
      [false, false],
      [true, true, true]
    ])
    expect(paused.rounds[0][1].foe?.planned).toBe(false)
    expect(paused.rounds[1][2].foe?.planned).toBe(true)
    // There is no last turn to end it.
    expect(paused.final).toBeUndefined()
    // What they dealt so far would read as what they are about to deal.
    const dealt = ({ rounds }: typeof paused) =>
      Object.fromEntries(rounds[1].map(({ ally }) => [ally.unit.id, ally.damage]))
    expect(dealt(paused)).toEqual({ priest: 0, swordsman: 0, warrior: 0 })
    // Once it is over, damage follows whoever dealt it to their new place.
    const result = simulate(fight, line(next), true, past.map(line))
    const over = battleTimeline(fight, next, result, false, past)
    expect(dealt(over)).toEqual({ priest: 0, swordsman: 45, warrior: 36 })
  })

  it('counts the turns left as if the order of the round went on', () => {
    const hourglass = getUnit(
      units.find(({ ops }) => JSON.stringify(ops).includes('"left"'))?.id ?? ''
    )
    const fight = { ...battle, forms: [target], rounds: 3 }
    const strike = (past: Skill[][], order: Skill[], battle: Battle = fight) => {
      const [event] = simulate(battle, order, true, past).log[past.flat().length].events.filter(
        ({ type }) => type === 'hit'
      )
      return event.type === 'hit' ? event.amount : 0
    }
    const idle = { ops: [], spell: false }
    const alone = strike([], [hourglass])
    expect(strike([], [hourglass, idle])).toBe(alone + 3)
    // Two of three rounds are left, whatever the first one was like.
    expect(strike([[idle, idle, idle]], [hourglass, idle])).toBe(alone + 1)
    // Without a limit no one knows how many will follow, so only this round counts.
    const endless = { ...fight, rounds: Infinity, toll: 10 }
    expect(strike([], [hourglass, idle], endless)).toBe(strike([], [hourglass], endless) + 1)
  })

  it('counts the final strike as carried out only when time runs out', () => {
    const act = { name: '棒', spell: false, ops: [hit(5)], wait: 1 }
    const fight = { ...battle, forms: [{ ...target, acts: [act] }] }
    const final = (hp: number) => {
      const result = simulate({ ...fight, hp }, [getUnit('warrior')], true)
      return battleTimeline({ ...fight, hp }, ['warrior'], result).final
    }
    expect(final(6)?.planned).toBe(false)
    expect(final(5)?.planned).toBe(true)
  })
})
