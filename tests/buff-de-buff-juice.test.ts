import { describe, expect, it } from 'vitest'
import { createFlashGate, createShaker, forceOf } from '#/lib/buff-de-buff/juice'

describe('buff-de-buff screen effects', () => {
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

  it('always lights the winning blow, then holds the light back again', () => {
    const gate = createFlashGate()
    expect([gate(0), gate(0.3), gate(0.3, true), gate(0.8), gate(1)]).toEqual([
      true,
      false,
      true,
      false,
      true
    ])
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
