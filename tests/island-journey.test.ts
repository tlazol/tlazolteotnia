import { describe, expect, it } from 'vitest'
import { planJourney } from '../src/lib/island-journey'
import { createResidents } from '../src/lib/island-residents'
import {
  createIsland,
  decorCode,
  GRASS,
  type IslandWorld,
  nearestWalkable,
  PATH
} from '../src/lib/island-world'

function firstTrip(world: IslandWorld, slug = 'resident-0') {
  const residents = createResidents([slug], [{ x: 0, y: 0 }], () => 0.1)
  return planJourney(world, residents, residents[0], 1)
}

describe('resident routes', () => {
  it('preserves the original tie order for equal-cost approaches around a corner', () => {
    const world = createIsland(7, 4)
    world.ground.fill(GRASS)
    world.decor[1] = decorCode('tree')
    expect(firstTrip(world)).toEqual([
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
      { x: 5, y: 0 }
    ])
  })

  it('can end on a better footing just beyond the 20-tile aim radius', () => {
    const world = createIsland(40, 1)
    world.ground.fill(GRASS)
    world.ground[23] = PATH
    expect(firstTrip(world, 'resident-1').at(-1)).toEqual({ x: 23, y: 0 })
  })

  it('keeps searching across water when no dry land is nearby', () => {
    const world = createIsland(35, 1)
    world.ground[31] = GRASS
    expect(firstTrip(world).at(-1)).toEqual({ x: 31, y: 0 })
  })

  it('visits only the ring edges in row order when finding a new home', () => {
    const world = createIsland(5, 5)
    expect(nearestWalkable(world, 0, 0)).toBeNull()
    world.ground[0] = world.ground[2] = world.ground[10] = GRASS
    expect(nearestWalkable(world, 2, 2)).toEqual({ x: 2, y: 0 })
    expect(nearestWalkable(world, 2, 2, (_, y) => y === 0)).toEqual({ x: 0, y: 2 })
    // If all spots are taken the first one in ring order is the fallback.
    expect(nearestWalkable(world, 2, 2, () => true)).toEqual({ x: 0, y: 0 })
  })
})
