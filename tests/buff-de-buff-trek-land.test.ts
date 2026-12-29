import { describe, expect, it } from 'vitest'
import { BATTLES, RELIC_EVERY, trekMap } from '#/lib/buff-de-buff/trek'
import {
  CAMP,
  paintLand,
  relicSpots,
  roads,
  type Sheet,
  spotAt
} from '#/lib/buff-de-buff/trek-land'

const seeds = Array.from({ length: 200 }, (_, seed) => seed)
const rows = Array.from({ length: BATTLES }, (_, row) => row)

const upright: Sheet = {
  width: 137,
  height: 440,
  plot: { x: 5, y: 48, width: 127, height: 322 },
  upright: true,
  token: 18
}
const lying: Sheet = {
  width: 480,
  height: 270,
  plot: { x: 20, y: 19, width: 430, height: 195 },
  upright: false,
  token: 25
}

describe('buff-de-buff trek land', () => {
  it('leads onwards from row to row and leaves room for the names, on every map', () => {
    for (const seed of seeds) {
      for (const row of rows) {
        const [left, right] = [spotAt(seed, row, 0), spotAt(seed, row, 1)]
        expect(right.across - left.across).toBeGreaterThan(0.4)
        for (const spot of [left, right]) {
          expect(spot.across).toBeGreaterThan(0.12)
          expect(spot.across).toBeLessThan(0.88)
          expect(spot.along).toBeLessThan(1.01)
        }
        // On the smallest phone a step is 84 pixels, an enemy with its name 74.
        for (const lane of [0, 1]) {
          const before = row ? spotAt(seed, row - 1, lane) : CAMP
          const step = spotAt(seed, row, lane).along - before.along
          expect(step * 11.5 * 84).toBeGreaterThan(row ? 74 : 60)
        }
      }
    }
  })

  it('has a road for every way that is open, and only for those', () => {
    for (const seed of seeds.slice(0, 40)) {
      const map = trekMap(seed)
      const ways = roads(seed)
      expect(ways.filter(({ row }) => row < 0).map(({ to }) => to)).toEqual([0, 1])
      for (const row of rows)
        for (const lane of [0, 1])
          expect(
            ways.filter((way) => way.row === row && way.lane === lane).map(({ to }) => to)
          ).toEqual(map[row][lane].exits)
      for (const { row, lane, to, curves } of ways) {
        expect(curves[0][0]).toEqual(row < 0 ? CAMP : spotAt(seed, row, lane))
        expect(curves[curves.length - 1][3]).toEqual(spotAt(seed, row + 1, to))
      }
    }
  })

  it('puts a river with a relic after every third battle, with one bridge for those who turn', () => {
    for (const seed of seeds.slice(0, 40)) {
      const relics = relicSpots(seed)
      expect(relics).toHaveLength(Math.floor((BATTLES - 1) / RELIC_EVERY))
      relics.forEach(({ along }, i) => {
        const next = (i + 1) * RELIC_EVERY
        for (const lane of [0, 1]) {
          expect(spotAt(seed, next - 1, lane).along).toBeLessThan(along)
          expect(spotAt(seed, next, lane).along).toBeGreaterThan(along)
        }
        const turning = roads(seed).filter(({ row, lane, to }) => row === next - 1 && lane !== to)
        const bridges = turning.map(({ curves }) => curves[1][0])
        for (const bridge of bridges) expect(bridge).toEqual({ along, across: bridges[0].across })
      })
    }
  })

  it('paints the same land for the same run, without a gap', () => {
    for (const sheet of [upright, lying]) {
      const { data } = paintLand(5, sheet)
      expect(data).toHaveLength(sheet.width * sheet.height * 4)
      expect(data.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true)
      expect(paintLand(5, sheet).data).toEqual(data)
      expect(paintLand(6, sheet).data).not.toEqual(data)
    }
  })
})
