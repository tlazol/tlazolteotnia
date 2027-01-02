import { describe, expect, it } from 'vitest'
import { battleSession, planBattle, planRound } from '#/lib/buff-de-buff/battle-session'
import { simulate } from '#/lib/buff-de-buff/engine'
import { type Frame, opening } from '#/lib/buff-de-buff/playback'
import { getUnit } from '#/lib/buff-de-buff/units'

const order = ['warrior', 'swordsman']
const battle = {
  hp: 30,
  forms: [{ name: '的', art: 'slime', hp: 48, acts: [] }],
  rounds: 2
}
const result = simulate(battle, order.map(getUnit), true)
const frame: Frame = { turn: 3, actor: 'ally', hud: opening(battle) }

describe('battle session', () => {
  it('follows the acting round and locks the order and round selector during playback', () => {
    const playing = battleSession(planBattle(order), { type: 'display', frame })
    expect(playing).toMatchObject({ phase: 'play', round: 1, order, frame })
    expect(battleSession(playing, { type: 'round', round: 0 })).toBe(playing)
    expect(battleSession(playing, { type: 'edit', order: [] })).toBe(playing)
  })

  it('shows the deciding round after a skip and discards the outcome on replay or edit', () => {
    const first = { ...frame, turn: 1 }
    const playing = battleSession(planBattle(order), { type: 'display', frame: first })
    const done = battleSession(playing, { type: 'finish', result })
    expect(done).toMatchObject({ phase: 'done', round: 1, result, record: false })
    expect(battleSession(done, { type: 'display', frame: first })).toEqual(playing)
    const next = [...order].reverse()
    expect(battleSession(done, { type: 'edit', order: next })).toEqual(planBattle(next, 1))
    const previous = battleSession(done, { type: 'round', round: 0 })
    expect(previous).toEqual({ ...done, round: 0 })
    expect(battleSession(previous, { type: 'edit', order: [] })).toEqual(planBattle([]))
  })

  it('restarts from the first round with the same order, keeping the last result until an edit', () => {
    const playing = battleSession(planBattle(order), { type: 'display', frame })
    expect(battleSession(playing, { type: 'restart' })).toBe(playing)
    const done = battleSession(playing, { type: 'finish', result })
    expect(done).toMatchObject({ phase: 'done', round: 1 })
    const again = battleSession(done, { type: 'restart' })
    expect(again).toEqual(planBattle(order, 0, result))
    expect(battleSession(again, { type: 'round', round: 1 })).toEqual(planBattle(order, 1, result))
    expect(battleSession(again, { type: 'display', frame })).toEqual(playing)
    const next = [...order].reverse()
    expect(battleSession(again, { type: 'edit', order: next })).toEqual(planBattle(next))
  })

  it('pauses for the next order and keeps the rounds already fought', () => {
    const playing = battleSession(planRound([], order), {
      type: 'display',
      frame: { ...frame, turn: 2 }
    })
    expect(playing.round).toBe(0)
    const paused = battleSession(playing, { type: 'pause' })
    expect(paused).toEqual(planRound([order], order))
    expect(paused).toMatchObject({ phase: 'plan', round: 1 })
    // The next round may be shorter or longer.
    const next = ['priest', ...order]
    const edited = battleSession(paused, { type: 'edit', order: next })
    expect(edited).toEqual(planRound([order], next))
    const again = battleSession(edited, { type: 'display', frame: { ...frame, turn: 5 } })
    expect(again).toMatchObject({ phase: 'play', round: 1, past: [order] })
    expect(battleSession(again, { type: 'pause' })).toEqual(planRound([order, next], next))
    const done = battleSession(again, { type: 'finish', result: { ...result, turns: 5 } })
    expect(done).toMatchObject({ phase: 'done', round: 1, past: [order] })
    expect(battleSession(done, { type: 'pause' })).toBe(done)
    expect(battleSession(done, { type: 'edit', order })).toEqual(planBattle(order))
  })

  it('keeps whoever has a flash of insight, in the rounds from then on', () => {
    const playing = battleSession(planRound([order], order), {
      type: 'display',
      frame: { ...frame, turn: 3 }
    })
    const wiser = battleSession(playing, { type: 'inspire', ids: ['swordsman'] })
    const next = ['warrior', 'swordsman+']
    expect(wiser).toEqual({ ...playing, order: next })
    // A skip tells everyone again.
    expect(battleSession(wiser, { type: 'inspire', ids: ['swordsman'] })).toEqual(wiser)
    const paused = battleSession(wiser, { type: 'pause' })
    expect(paused).toEqual(planRound([order, next], next))
    expect(battleSession(paused, { type: 'inspire', ids: ['warrior'] })).toBe(paused)
  })

  it('announces a personal best only when an earlier win was slower', () => {
    expect(result.won).toBe(true)
    const loss = simulate(battle, [getUnit('priest')], true)
    expect(loss.won).toBe(false)
    const finish = (previousBest?: number, outcome = result) =>
      battleSession(planBattle(order), { type: 'finish', result: outcome, previousBest })
    expect(finish()).toMatchObject({ record: false })
    expect(finish(result.turns)).toMatchObject({ record: false })
    expect(finish(result.turns + 1)).toMatchObject({ record: true })
    expect(finish(result.turns + 1, loss)).toMatchObject({ record: false })
  })
})
