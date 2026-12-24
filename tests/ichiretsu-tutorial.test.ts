import { describe, expect, it } from 'vitest'
import { stages } from '#/lib/ichiretsu/stages'
import { nextStep, tutorials } from '#/lib/ichiretsu/tutorial'

describe('ichiretsu tutorial', () => {
  it('explains the lineup on the first stage and the roster on the first one with a bench', () => {
    const bench = stages.find((stage) => stage.pool.length > stage.pick)
    expect(Object.keys(tutorials)).toEqual([stages[0].id, bench?.id])
  })

  it('skips the steps the player already did, in any order', () => {
    expect(nextStep('1-1', new Set())?.id).toBe('foe')
    expect(nextStep('1-1', new Set(['unit']))?.id).toBe('foe')
    expect(nextStep('1-1', new Set(['unit', 'foe']))?.id).toBe('move')
    expect(nextStep('1-1', new Set(['unit', 'foe', 'move']))).toBeUndefined()
    expect(nextStep('1-2', new Set())).toBeUndefined()
  })
})
