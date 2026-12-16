import { describe, expect, it } from 'vitest'
import {
  createShoreField,
  POOL_MASK,
  SHORE_CELL,
  SHORE_RANGE,
  terrainClass,
  updateShoreField
} from '../src/lib/island-art'
import {
  createIsland,
  DECK,
  GRASS,
  HOTSPRING,
  SAND,
  SHALLOWS,
  SWAMP,
  TILE_SIZE,
  WATER
} from '../src/lib/island-world'

describe('shore field', () => {
  it('matches blended grounds and the nearest land cell, even beyond the map edges', () => {
    const world = createIsland(3, 2)
    world.ground.set([WATER, DECK, SAND, HOTSPRING, SHALLOWS, SWAMP])
    const field = createShoreField(world)
    updateShoreField(world, field)
    const land: number[] = []
    const masks = new Map([
      [SWAMP, 255],
      [HOTSPRING, POOL_MASK.spring],
      [SHALLOWS, POOL_MASK.shallows]
    ])
    for (let y = 0; y < field.height; y++) {
      for (let x = 0; x < field.width; x++) {
        const kind = terrainClass(world, x * SHORE_CELL + 1, y * SHORE_CELL + 1)
        const i = y * field.width + x
        expect(field.lake[i]).toBe(masks.get(kind) ?? 0)
        const solid = kind !== WATER && kind !== DECK
        expect(field.land[i]).toBe(+solid)
        if (solid) land.push(i)
      }
    }
    const stride = field.width + 2 * SHORE_RANGE
    const expected = field.sea.map((_, i) => {
      const x = (i % stride) - SHORE_RANGE
      const y = Math.floor(i / stride) - SHORE_RANGE
      let squared = SHORE_RANGE ** 2
      for (const cell of land) {
        squared = Math.min(
          squared,
          (x - (cell % field.width)) ** 2 + (y - Math.floor(cell / field.width)) ** 2
        )
      }
      return Math.round((Math.sqrt(squared) / SHORE_RANGE) * 255)
    })
    expect(field.sea).toEqual(expected)
    for (let y = 0; y < field.height; y++) {
      const row = (y + SHORE_RANGE) * stride + SHORE_RANGE
      expect(field.distance.subarray(y * field.width, (y + 1) * field.width)).toEqual(
        expected.subarray(row, row + field.width)
      )
    }
  })

  it('keeps incremental distances identical to rebuilding when nearby coasts compete', () => {
    const world = createIsland(32, 24)
    const field = createShoreField(world)
    const cells = TILE_SIZE / SHORE_CELL
    const edit = (x: number, y: number, ground: number) => {
      world.ground[y * world.columns + x] = ground
      const changes = updateShoreField(
        world,
        field,
        (x - 1) * cells,
        (y - 1) * cells,
        (x + 2) * cells,
        (y + 2) * cells
      )
      const full = createShoreField(world)
      updateShoreField(world, full)
      for (const key of ['sea', 'distance', 'land', 'lake'] as const) {
        expect(
          field[key].findIndex((value, i) => value !== full[key][i]),
          key
        ).toBe(-1)
      }
      return changes
    }
    expect(edit(0, 0, DECK)).toEqual({ coastChanged: false, lakeChanged: false })
    edit(31, 23, SAND)
    edit(10, 11, SAND)
    edit(22, 14, SAND)
    edit(15, 19, GRASS)
    expect(edit(14, 11, GRASS)).toEqual({ coastChanged: true, lakeChanged: false })
    expect(edit(14, 11, SAND)).toEqual({ coastChanged: false, lakeChanged: false })
    expect(edit(14, 11, SHALLOWS)).toEqual({ coastChanged: false, lakeChanged: true })
    expect(edit(14, 11, WATER)).toEqual({ coastChanged: true, lakeChanged: true })
    edit(31, 23, WATER)
  })
})
