import { describe, expect, it } from 'vitest'
import { simulate } from '#/lib/buff-de-buff/engine'
import { stages } from '#/lib/buff-de-buff/stages'
import { getUnit } from '#/lib/buff-de-buff/units'
import { checkLesson } from '../scripts/buff-de-buff-lessons'
import solutions from './fixtures/buff-de-buff-solutions.json'

describe('buff-de-buff stage lessons', () => {
  it.each(stages)('$id has a winning example of its lesson', (stage) => {
    const solution = (solutions as Record<string, string[]>)[stage.id]
    const { goal, met, order } = checkLesson(stage, solution)
    expect(goal).toBeTruthy()
    expect(met, goal).toBe(true)
    expect.assert(order)
    expect(new Set(order).size).toBe(order.length)
    expect(order.length).toBeLessThanOrEqual(stage.pick)
    expect(order.every((id) => stage.pool.includes(id))).toBe(true)
    expect(simulate(stage.battle, order.map(getUnit)).won).toBe(true)
    if (stage.id === '5-1') expect(new Set(order)).toEqual(new Set(stage.first))
  })

  it('requires a legal win and both effects on the same attack', () => {
    const first = stages[0]
    const withHp = (hp: number) => ({
      ...first,
      battle: { ...first.battle, forms: [{ ...first.battle.forms[0], hp }] }
    })
    const winner = solutions['1-1']
    expect(checkLesson(withHp(49), winner).met).toBe(false)
    expect(checkLesson(first, [...winner, 'priest']).met).toBe(false)
    expect(checkLesson({ ...first, pool: ['priest', 'warrior', 'monk'] }, winner).met).toBe(false)
    const early = ['priest', 'warrior', 'wizard']
    expect(simulate(withHp(20).battle, early.map(getUnit)).won).toBe(true)
    expect(checkLesson(withHp(20), early).met).toBe(false)
  })

  it('requires the charge to cross rounds, even when spending it in each round wins', () => {
    const stage = stages.find((s) => s.id === '3-7')
    expect.assert(stage)
    const order = ['mentor', 'priest', 'wizard', 'strategist', 'monk']
    expect(simulate(stage.battle, order.map(getUnit)).won).toBe(true)
    expect(checkLesson(stage, order).met).toBe(false)
  })

  it('allows a win to skip the traps only if both can still be demonstrated', () => {
    const stage = stages.find((s) => s.id === '4-6')
    expect.assert(stage)
    const alternative =
      'rimemaiden juggler magnetist polaris wizard electrician tempest trickshot'.split(' ')
    expect(simulate(stage.battle, alternative.map(getUnit)).won).toBe(true)
    expect(checkLesson(stage, alternative).order).toContain('trapper')
    const pool = stage.pool.filter((id) => id !== 'trapper')
    expect(checkLesson({ ...stage, pool }, alternative)).toEqual({
      goal: expect.any(String),
      met: false
    })
  })
})
