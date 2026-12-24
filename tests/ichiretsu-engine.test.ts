import { describe, expect, it } from 'vitest'
import { type Battle, FOE, type Op, type Skill, simulate, US } from '#/lib/ichiretsu/engine'
import { hit, inflict } from '#/lib/ichiretsu/units'

const skill = (...ops: Op[]): Skill => ({ magic: false, ops })
const foe = { name: '的', art: 'slime', hp: 100, acts: [] }

describe('ichiretsu battle log boundaries', () => {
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
      { type: 'hit', team: FOE, hp: 0, amount: 4 },
      { type: 'form', form: 1 },
      { type: 'hurt', team: US, by: 'link', amount: 4 },
      { type: 'status', team: FOE, status: 'poison', n: 3 }
    ])
    expect(turn.after.hp).toEqual([96, 100])
    expect(turn.effects[US].given[FOE]).toEqual({ poison: 3 })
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
})
