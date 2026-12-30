import { describe, expect, it } from 'vitest'
import {
  type Battle,
  FOE,
  type Op,
  type Skill,
  type StatusAmounts,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { type StatusId, statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { gain, getUnit, hit, inflict } from '#/lib/buff-de-buff/units'

const skill = (...ops: Op[]): Skill => ({ magic: false, ops })
const foe = { name: '的', art: 'slime', hp: 100, acts: [] }

describe('buff-de-buff battle log boundaries', () => {
  it('moves statuses without marking them used until they trigger', () => {
    const battle = {
      hp: 100,
      rounds: 1,
      start: { poison: 4 },
      forms: [{ ...foe, start: { charge: 2 } }]
    }
    const order = [
      skill({ do: 'steal' }, { do: 'pass' }),
      skill({ do: 'burst', status: 'poison', power: 3 }, hit(2))
    ]
    const [move, trigger] = simulate(battle, order, true).log
    const transferred = [{ charge: 2 }, { poison: 4 }]
    expect(move.effects[US].used).toEqual([{}, {}])
    expect(move.effects[US].given).toEqual(transferred)
    expect(move.after.statuses).toEqual(transferred)
    expect(trigger.effects[US].used).toEqual(transferred)
    expect(trigger.events[1]).toMatchObject({ type: 'hurt', by: 'poison', amount: 12 })
    expect(trigger.events[1].statuses).toEqual([{ charge: 2 }, {}])
    expect(trigger.events[2]).toMatchObject({ type: 'hit', amount: 6 })
    expect(trigger.events[2].statuses).toEqual([{ charge: 1 }, {}])
  })

  it('wakes a sleeper on the first hit but spends one freeze and bleed per hit', () => {
    const start = { sleep: 3, freeze: 3, bleed: 2 }
    const battle = { hp: 100, rounds: 1, forms: [{ ...foe, start }] }
    const [turn] = simulate(battle, [skill(hit(1, { times: 2 }))], true).log
    expect(turn.effects[US].used[FOE]).toEqual(start)
    const contacts = turn.events.slice(1, 5)
    expect(contacts).toMatchObject([
      { type: 'hit', amount: 4 },
      { type: 'hurt', by: 'bleed', amount: 2 },
      { type: 'hit', amount: 2 },
      { type: 'hurt', by: 'bleed', amount: 1 }
    ])
    expect(contacts.map((event) => event.statuses[FOE])).toEqual([
      { freeze: 2, bleed: 2 },
      { freeze: 2, bleed: 1 },
      { freeze: 1, bleed: 1 },
      { freeze: 1 }
    ])
  })

  it('spends weaknesses on the original target and absorbs reflected damage on the victim', () => {
    const own = { charge: 1, armor: 1, barrier: 5 }
    const target = { oil: 2, reflect: 1, barrier: 4 }
    const battle = { hp: 100, rounds: 1, start: own, forms: [{ ...foe, start: target }] }
    const order = [skill(hit(2, { element: 'fire', times: 3 }))]
    const { log, ...result } = simulate(battle, order, true)
    expect(simulate(battle, order)).toEqual({ ...result, log: [] })
    const [turn] = log
    expect(turn.events.slice(1, 4)).toMatchObject([
      { type: 'hit', team: US, result: 'reflected', amount: 12 },
      { type: 'hit', team: FOE, amount: 14 },
      { type: 'hit', team: FOE, amount: 6 }
    ])
    expect(turn.events[1].statuses).toEqual([{ armor: 1 }, { barrier: 4, oil: 1 }])
    expect(turn.events[2].statuses).toEqual([{ armor: 1 }, {}])
    expect(turn.effects[US].used).toEqual([own, target])
  })

  it('echoes the defeated form’s actual HP loss once before the next operation', () => {
    const battle: Battle = {
      hp: 100,
      rounds: 1,
      start: { link: 2 },
      forms: [{ ...foe, hp: 4, start: { link: 2 } }, foe]
    }
    const order = [skill(hit(10, { times: 3 }), inflict('poison', 3)), skill()]
    const [turn] = simulate(battle, order, true).log
    expect(turn.events.slice(1)).toMatchObject([
      { type: 'hit', team: FOE, hp: 0, amount: 10 },
      { type: 'form', form: 1 },
      { type: 'hurt', team: US, by: 'link', amount: 4 },
      { type: 'status', team: FOE, status: 'poison', n: 3 }
    ])
    expect(turn.after.hp).toEqual([96, 100])
    expect(turn.effects[US].given[FOE]).toEqual({ poison: 3 })
  })

  it('records overkill in full while draining, links and progress count only the HP lost', () => {
    const start = { drain: 1, link: 1 }
    const battle = { hp: 100, hurt: 50, rounds: 1, start, forms: [{ ...foe, hp: 20, start }] }
    const order = [skill(hit(80))]
    const { log, ...result } = simulate(battle, order, true)
    expect(result).toMatchObject({ won: true, dealt: 20, progress: 1, hp: 50 })
    expect(simulate(battle, order)).toEqual({ ...result, log: [] })
    expect(log[0].events[1]).toMatchObject({ type: 'hit', team: FOE, amount: 80, hp: 0 })

    const next = { ...battle, forms: [...battle.forms, foe] }
    expect(simulate(next, order, true).log[0].events.slice(1, 5)).toMatchObject([
      { type: 'hit', team: FOE, amount: 80, hp: 0 },
      { type: 'form', form: 1 },
      { type: 'hurt', team: US, by: 'link', amount: 20, hp: 30 },
      { type: 'heal', team: US, by: 'drain', amount: 10, hp: 40 }
    ])
  })

  it('records the full damage of ticks and of hits that are endured', () => {
    const start = { poison: 9, endure: 1 }
    const battle = { hp: 100, rounds: 1, forms: [{ ...foe, hp: 5, start }] }
    const [turn] = simulate(battle, [skill(hit(30))], true).log
    expect(turn.events.slice(1)).toMatchObject([
      { type: 'note', team: FOE, by: 'endure' },
      { type: 'hit', team: FOE, amount: 30, hp: 1 },
      { type: 'hurt', team: FOE, by: 'poison', amount: 9, hp: 0 }
    ])
  })

  it('attributes forced ticks to the skill and leaves natural ticks out of its effects', () => {
    const start = { poison: 3, bomb: 2, focus: 2 }
    const battle = { hp: 100, rounds: 1, forms: [{ ...foe, start }] }
    const [turn] = simulate(battle, [skill({ do: 'forward', n: 1 })], true).log
    expect(turn.effects[US].used[FOE]).toEqual(start)
    expect(turn.effects[US].given[FOE]).toEqual({})
    expect(turn.after.statuses[FOE]).toEqual({ poison: 1, charge: 1 })
    expect(turn.after.hp[FOE]).toBe(15)
  })

  it('extends poison before it ticks and bleeding for two more hits', () => {
    const start = { poison: 1, bleed: 1 }
    const battle = { hp: 100, rounds: 1, forms: [{ ...foe, start }] }
    const order = [getUnit('torturer'), skill(hit(1, { times: 3 }))]
    const [extend, attack] = simulate(battle, order, true).log
    expect(extend.effects[US].given[FOE]).toEqual({ poison: 3, bleed: 3 })
    expect(extend.after.statuses[FOE]).toEqual({ poison: 2, bleed: 3 })
    expect(extend.after.hp[FOE]).toBe(97)
    expect(attack.events.filter((event) => event.type === 'hurt')).toMatchObject([
      { by: 'bleed', amount: 3 },
      { by: 'bleed', amount: 2 },
      { by: 'bleed', amount: 1 },
      { by: 'poison', amount: 2 }
    ])
    expect(attack.after.statuses[FOE]).toEqual({ poison: 1 })
    expect(simulate(battle, order).dealt).toBe(14)
  })

  it('never creates or revives poison and bleeding or extends unrelated stacks and charges', () => {
    const start = { venom: 1, sunder: 1, frog: 1 }
    const battle = { hp: 100, rounds: 1, forms: [{ ...foe, start }] }
    const torturer = getUnit('torturer')
    const order = [
      torturer,
      skill(inflict('poison', 1), inflict('bleed', 1)),
      skill(hit(1)),
      torturer
    ]
    const [before, , spent, after] = simulate(battle, order, true).log
    expect(before.effects[US].given[FOE]).toEqual({})
    expect(spent.after.statuses[FOE]).toEqual({ ...start, venom: 4 })
    expect(after.effects[US].given[FOE]).toEqual({})
  })

  it('leaves poison and bleeding on both sides alone when extending party buffs', () => {
    const start = { poison: 2, bleed: 2 }
    const battle = { hp: 100, rounds: 1, start: { ...start, might: 1 }, forms: [{ ...foe, start }] }
    const [turn] = simulate(battle, [getUnit('bard')], true).log
    expect(turn.effects[US].given).toEqual([{ might: 3 }, {}])
  })
})

describe('buff-de-buff action and form boundaries', () => {
  it('rechecks frog and silence on haste, then mimics the intended skill', () => {
    const start = { haste: 1, frog: 1, silence: 1 }
    const battle = { hp: 100, rounds: 1, start, forms: [foe] }
    const spell = { magic: true, ops: [hit(17, { element: 'ice' })] }
    const [first, second] = simulate(battle, [spell, skill({ do: 'mimic' })], true).log
    expect(first.events.slice(1)).toMatchObject([
      { type: 'note', by: 'frog' },
      { type: 'hit', amount: 3 },
      { type: 'note', by: 'haste' },
      { type: 'blocked', by: 'silence' }
    ])
    expect(second.events[1]).toMatchObject({ type: 'hit', element: 'ice', amount: 17 })
    expect(second.after.statuses[US]).toEqual({ combo: 2 })
  })

  it('charges the original actor for a charmed attack and reverses only that attempt', () => {
    const start = { haste: 1, charm: 1, strength: 4 }
    const battle = { hp: 100, rounds: 1, start, forms: [foe] }
    const [turn] = simulate(battle, [skill(hit(6)), skill()], true).log
    expect(turn.events.filter((event) => event.type === 'hit')).toMatchObject([
      { team: US, amount: 6 },
      { team: FOE, amount: 10 }
    ])
    expect(turn.after.statuses).toEqual([{ strength: 4, combo: 2 }, {}])
  })

  it('ends a tick at transformation even when the successor has the same statuses', () => {
    const start = { poison: 2, venom: 1, burn: 3 }
    const forms = [
      { ...foe, start, hp: 1 },
      { ...foe, start }
    ]
    const battle = { hp: 100, rounds: 1, forms }
    const [first, second] = simulate(battle, [skill(), skill()], true).log
    expect(first.after).toMatchObject({ form: 1, hp: [100, 100], statuses: [{}, start] })
    expect(second.after.hp[FOE]).toBe(91)
    expect(second.after.statuses[FOE]).toEqual({ poison: 1, venom: 2, burn: 2 })
  })

  it('resolves direct HP loss without echoing it or applying damage multipliers', () => {
    const start = { link: 2, vulnerable: 2, endure: 1, doom: 1 }
    const battle = { hp: 50, rounds: 1, start, forms: [{ ...foe, start }] }
    const [turn] = simulate(battle, [skill({ do: 'pay', n: 80 }), skill()], true).log
    expect(turn.events.filter((event) => event.type === 'hurt')).toMatchObject([
      { team: US, by: 'pay', amount: 49 },
      { team: FOE, by: 'doom', amount: 50 },
      { team: US, by: 'doom', amount: 1 }
    ])
    expect(turn.after.hp).toEqual([1, 50])
    expect(turn.after.statuses[US].endure).toBeUndefined()
  })
})

describe('statuses that go off when their turns run out', () => {
  const wait = skill()
  const waits = (n: number) => Array.from({ length: n }, () => wait)
  const start = (own: StatusAmounts, target: StatusAmounts = {}, hp = 1000): Battle => ({
    hp: 100,
    rounds: 1,
    start: own,
    forms: [{ ...foe, hp, start: target }]
  })
  /** The turns in which each side was hurt by this, and by how much. */
  const blows = (battle: Battle, order: Skill[], by: StatusId) =>
    simulate(battle, order, true).log.flatMap(({ events }, i) =>
      events.flatMap((e) => (e.type === 'hurt' && e.by === by ? [[i + 1, e.team, e.amount]] : []))
    )

  it('adds a fifth to the bomb for each one more, and keeps the clock of the first', () => {
    const bomb = skill(inflict('bomb', 4))
    expect(blows(start({}), [bomb, ...waits(5)], 'bomb')).toEqual([[5, FOE, 80]])
    expect(blows(start({}), [bomb, bomb, ...waits(6)], 'bomb')).toEqual([[5, FOE, 96]])
    expect(blows(start({}), [bomb, bomb, bomb, ...waits(6)], 'bomb')).toEqual([[5, FOE, 115]])
    // Acting twice does the same, and so does the last turn before it goes off.
    expect(blows(start({ haste: 1 }), [bomb, ...waits(5)], 'bomb')).toEqual([[5, FOE, 96]])
    expect(blows(start({}), [bomb, ...waits(3), bomb, ...waits(5)], 'bomb')).toEqual([[5, FOE, 96]])
    // What comes after the blast is a new bomb.
    expect(blows(start({}), [bomb, bomb, ...waits(3), bomb, ...waits(4)], 'bomb')).toEqual([
      [5, FOE, 96],
      [10, FOE, 80]
    ])
  })

  it('takes a fifth more HP for each doom, but never the last of the enemy', () => {
    const doom = skill(inflict('doom', 5))
    const many = skill(...Array.from({ length: 9 }, () => inflict('doom', 5)))
    expect(blows(start({}), [doom, ...waits(6)], 'doom')).toEqual([[6, FOE, 500]])
    expect(blows(start({}), [doom, doom, ...waits(6)], 'doom')).toEqual([[6, FOE, 600]])
    expect(blows(start({}), [many, ...waits(6)], 'doom')).toEqual([[6, FOE, 999]])
    expect(blows(start({}, { doom: 1 }, 99), [wait], 'doom')).toEqual([[1, FOE, 49]])
    expect(blows(start({}, { doom: 1 }, 1), [wait], 'doom')).toEqual([[1, FOE, 0]])
  })

  it('multiplies the healing, and counts the charges and the stuns', () => {
    const springs = skill(gain('spring', 1), gain('spring', 1))
    const others = skill(
      gain('focus', 1),
      gain('focus', 1),
      inflict('countdown', 1),
      inflict('countdown', 1)
    )
    const { log } = simulate({ ...start({}), hurt: 60 }, [springs, others, wait], true)
    expect(log[1].after.hp[US]).toBe(40 + 28)
    expect(log[2].after.statuses).toEqual([{ charge: 2 }, { stun: 2 }])
  })

  it('never puts one off, neither by a grant nor by an extension', () => {
    const fuses = statusIds.filter((id) => statuses[id].fuse)
    expect(fuses).toEqual(['bomb', 'doom', 'focus', 'spring', 'countdown'])
    for (const id of fuses) {
      const buff = statuses[id].kind === 'buff'
      const side = buff ? US : FOE
      const again = skill(buff ? gain(id, 5) : inflict(id, 5), {
        do: 'extend',
        to: buff ? 'own' : 'foe',
        n: 2
      })
      const battle = start(buff ? { [id]: 3 } : {}, buff ? {} : { [id]: 3 })
      const [first, second] = simulate(battle, [again, wait], true).log
      expect(first.effects[US].extensions).toBeUndefined()
      expect(first.after.statuses[side]).toEqual({ [id]: 2 })
      expect(first.after.stacks?.[side]).toEqual({ [id]: 2 })
      expect(second.after.statuses[side]).toEqual({ [id]: 1 })
    }
  })

  it('takes the shorter clock when that is the one added', () => {
    const [first, second] = simulate(
      start({}, { bomb: 5 }),
      [skill(inflict('bomb', 1)), wait],
      true
    ).log
    expect(first.after.statuses[FOE]).toEqual({ bomb: 1 })
    expect(second.events).toMatchObject([{ type: 'act' }, { by: 'bomb', amount: 96 }, {}, {}])
  })

  it('keeps what is stacked when it changes sides or is flipped, and loses it when cleared', () => {
    const lay = skill(inflict('countdown', 4), inflict('countdown', 4))
    const held = (op: Op, order = [lay, skill(op)]) => {
      const { statuses, stacks } = simulate(start({}), order, true).log[1].after
      return { statuses, stacks }
    }
    expect(held({ do: 'flip' })).toEqual({
      statuses: [{}, { focus: 3 }],
      stacks: [{}, { focus: 2 }]
    })
    expect(held({ do: 'swap' })).toEqual({
      statuses: [{ countdown: 3 }, {}],
      stacks: [{ countdown: 2 }, {}]
    })
    const ours = skill(
      { do: 'swap' },
      inflict('bomb', 4),
      inflict('bomb', 4),
      { do: 'swap' },
      { do: 'pass' }
    )
    expect(simulate(start({}), [ours], true).log[0].after).toMatchObject({
      statuses: [{}, { bomb: 4 }],
      stacks: [{}, { bomb: 2 }]
    })
    const springs = skill(gain('spring', 4), gain('spring', 4))
    const cleared = [springs, skill({ do: 'swap' }, { do: 'dispel' }, gain('spring', 4))]
    expect(held({ do: 'dispel' }, cleared)).toEqual({
      statuses: [{ spring: 4 }, {}],
      stacks: undefined
    })
  })

  it('leaves the bomb of a fallen form behind', () => {
    const forms = [
      { ...foe, hp: 80, start: { bomb: 1, doom: 1 } },
      { ...foe, hp: 200 }
    ]
    const [first] = simulate({ hp: 100, rounds: 1, forms }, [wait, wait], true).log
    expect(first.after).toMatchObject({ form: 1, hp: [100, 200], statuses: [{}, {}] })
  })
})
