import { describe, expect, it } from 'vitest'
import { FOE, simulate, US } from '#/lib/ichiretsu/engine'
import { createFlashGate, createShaker, forceOf, omensOf } from '#/lib/ichiretsu/juice'
import { stages } from '#/lib/ichiretsu/stages'
import { getUnit } from '#/lib/ichiretsu/units'
import solutions from './fixtures/ichiretsu-solutions.json'

function omensIn(id: string, order: string[]) {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(`Missing stage ${id}`)
  const result = simulate(stage.battle, order.map(getUnit), true)
  const omens = result.log.map((turn, i) =>
    omensOf(turn, stage.battle, result.won && i === result.log.length - 1)
  )
  return { omens, result }
}

describe('ichiretsu cut-ins', () => {
  it('promises a win only for the move that wins', () => {
    for (const [id, order] of Object.entries(solutions)) {
      const { omens, result } = omensIn(id, order)
      expect(result.won).toBe(true)
      expect(omens.map((omen) => omen[US] === 'sure')).toEqual(
        omens.map((_, i) => i === omens.length - 1)
      )
      expect(omens.some((omen) => omen[FOE] === 'doom')).toBe(false)
    }
  })

  it('announces the final strike instead when the line falls short', () => {
    const { omens, result } = omensIn('1-1', ['warrior', 'priest', 'wizard'])
    expect(result.won).toBe(false)
    expect(omens.at(-1)?.[FOE]).toBe('doom')
    expect(omens.flat()).not.toContain('sure')
  })

  it('saves the cut-in for heavy blows', () => {
    const { omens } = omensIn('1-1', ['priest', 'wizard', 'warrior'])
    expect(omens.slice(0, 2)).toEqual([[], []])
  })
})

describe('ichiretsu screen effects', () => {
  it('measures a blow by its number or its share of the HP', () => {
    expect(forceOf(24, 48)).toBe(0.5)
    expect(forceOf(150, 5000)).toBe(0.5)
    expect(forceOf(5000, 5000)).toBe(1)
    expect(forceOf(1, 1000)).toBeLessThan(0.01)
  })

  it('never flashes the screen more than three times in any second', () => {
    const gate = createFlashGate()
    const shown: number[] = []
    // A blow on every frame, far beyond a ten-hit combo at 4×.
    for (let now = 0; now < 10; now += 1 / 60) if (gate(now)) shown.push(now)
    expect(shown[0]).toBe(0)
    for (const from of shown)
      expect(shown.filter((at) => at >= from && at < from + 1).length).toBeLessThanOrEqual(3)
  })

  it.each([1 / 144, 1 / 60, 0.05])('shakes within bounds and comes to rest at %f s', (dt) => {
    const shaker = createShaker()
    let farthest = 0
    for (let i = 0; i < 1 / dt; i++) {
      shaker.hit(1, 1, -1)
      const { x, y } = shaker.step(dt)
      farthest = Math.max(farthest, Math.abs(x), Math.abs(y))
    }
    expect(farthest).toBeGreaterThan(0.5)
    expect(farthest).toBeLessThan(3)
    let last = shaker.step(dt)
    for (let i = 0; i < 3 / dt; i++) last = shaker.step(dt)
    expect(Object.values(last).every((value) => value === 0)).toBe(true)
  })
})
