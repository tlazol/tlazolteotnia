import { describe, expect, it } from 'vitest'
import { stages } from '#/lib/ichiretsu/stages'
import { nextStep, tutorials } from '#/lib/ichiretsu/tutorial'

describe('ichiretsu tutorial', () => {
  it('explains each control or rule on the first stage that has it', () => {
    const firsts = [
      stages[0],
      stages.find(({ battle }) => battle.forms.some((form) => form.acts.length)),
      stages.find((stage) => stage.pool.length > stage.pick),
      stages.find(({ battle }) => battle.forms.length > 1),
      stages.find(({ battle }) => battle.rounds > 1)
    ]
    expect(Object.keys(tutorials)).toEqual(firsts.map((stage) => stage?.id))
  })

  it('skips the steps the player already did, in any order', () => {
    expect(nextStep('1-1', new Set())?.id).toBe('foe')
    expect(nextStep('1-1', new Set(['unit']))?.id).toBe('foe')
    expect(nextStep('1-1', new Set(['unit', 'foe']))?.id).toBe('move')
    expect(nextStep('1-1', new Set(['unit', 'foe', 'move']))).toBeUndefined()
    expect(nextStep('1-2', new Set())).toBeUndefined()
  })
})
