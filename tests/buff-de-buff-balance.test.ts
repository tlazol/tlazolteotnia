import { describe, expect, it } from 'vitest'
import { stages } from '#/lib/buff-de-buff/stages'
import { firstMoves, winningStrategies } from '../scripts/buff-de-buff-strategies'
import solutions from './fixtures/buff-de-buff-solutions.json'

function getStage(id: string) {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(id)
  return stage
}

describe('how a player can improve the starting party', () => {
  it('counts distinct swaps and insertions, ignoring no-ops', () => {
    expect(firstMoves(getStage('1-1'))).toEqual({ better: 4, total: 5 })
    expect(firstMoves(getStage('3-7'))).toEqual({ better: 0, total: 22 })
  })

  it('groups the two winning orders with the same pair of modifiers', () => {
    expect(winningStrategies(getStage('1-1'), [])).toMatchObject({
      exact: true,
      recruits: 0,
      variants: 1
    })
  })

  it('verifies that two new allies are required for the first roster puzzle', () => {
    expect(winningStrategies(getStage('3-1'), [])).toMatchObject({ exact: true, recruits: 2 })
  })

  it('includes short parties when a second round starts sooner', () => {
    const s = getStage('3-7')
    const stage = {
      ...s,
      pool: ['warrior', 'sage', 'wizard'],
      first: ['warrior', 'sage'],
      pick: 2,
      battle: {
        ...s.battle,
        hp: 5,
        forms: [
          {
            ...s.battle.forms[0],
            hp: 24,
            acts: [{ name: '棒', wait: 2, spell: false, ops: [{ do: 'hit' as const, power: 5 }] }]
          }
        ]
      }
    }
    // The only win with the original party is warrior alone acting twice.
    expect(winningStrategies(stage, [])).toMatchObject({ exact: true, recruits: 0 })
  })

  it('reports only observed combinations for a large roster and ignores losses', () => {
    const stage = getStage('5-1')
    const order = solutions['5-1'].slice(0, 10)
    const survey = winningStrategies(stage, [stage.first, order, order])
    expect(survey).toEqual({
      exact: false,
      variants: 1,
      recruits: order.filter((id) => !stage.first.includes(id)).length
    })
  })
})
