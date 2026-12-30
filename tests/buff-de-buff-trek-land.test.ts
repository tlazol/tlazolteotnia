import { describe, expect, it } from 'vitest'
import { ACTS, BANK, bossRow, LEGS, ROWS, trekMap } from '#/lib/buff-de-buff/trek'
import {
  CAMP,
  paintLand,
  RIVER,
  roads,
  type Sheet,
  STEPS,
  spotAt
} from '#/lib/buff-de-buff/trek-land'

const seeds = Array.from({ length: 200 }, (_, seed) => seed)
const acts = Array.from({ length: ACTS }, (_, act) => act)
const rows = Array.from({ length: ROWS }, (_, row) => row)
const lanesOf = (row: number) => ((row + 1) % LEGS ? [0, 1] : [0])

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
        const spots = lanesOf(row).map((lane) => spotAt(seed, row, lane))
        for (const { along, across } of spots) {
          expect(across).toBeGreaterThan(0.12)
          expect(across).toBeLessThan(0.88)
          expect(along).toBeLessThan(1.01)
        }
        if (spots.length > 1) expect(spots[1].across - spots[0].across).toBeGreaterThan(0.4)
        else expect(spots).toEqual([{ along: 1, across: 0.5 }])
        // On the smallest phone a step is 84 pixels, a spot with its name 74 and a boss 90.
        spots.forEach((spot, lane) => {
          const before = row % LEGS ? spotAt(seed, row - 1, lane) : CAMP
          const room = row % LEGS ? (spots.length > 1 ? 74 : 90) : 60
          expect((spot.along - before.along) * STEPS * 84).toBeGreaterThan(room)
        })
      }
    }
  })

  it('has a road for every way that is open, and only for those', () => {
    for (const seed of seeds.slice(0, 40)) {
      const map = trekMap(seed)
      for (const act of acts) {
        const start = act * LEGS
        const ways = roads(seed, act)
        const from = (row: number, lane = 0) =>
          ways.filter((way) => way.row === row && way.lane === lane).map(({ to }) => to)
        // The camp of an act stands in for the boss of the one before.
        expect(from(start - 1)).toEqual([0, 1])
        for (const row of rows.slice(start, bossRow(act)))
          for (const lane of [0, 1]) expect(from(row, lane)).toEqual(map[row][lane].exits)
        expect(ways.every(({ row }) => start - 1 <= row && row < bossRow(act))).toBe(true)
        for (const { row, lane, to, curves } of ways) {
          expect(curves[0][0]).toEqual(row < start ? CAMP : spotAt(seed, row, lane))
          expect(curves[curves.length - 1][3]).toEqual(spotAt(seed, row + 1, to))
        }
      }
    }
  })

  it('puts a river into the middle of every act, with one bridge for those who turn', () => {
    for (const seed of seeds.slice(0, 40))
      for (const act of acts) {
        const next = act * LEGS + BANK
        for (const lane of [0, 1]) {
          expect(spotAt(seed, next - 1, lane).along).toBeLessThan(RIVER)
          expect(spotAt(seed, next, lane).along).toBeGreaterThan(RIVER)
        }
        const ways = roads(seed, act)
        expect(ways.filter(({ curves }) => curves.length > 1).map(({ row }) => row)).toEqual(
          ways.filter(({ row }) => row === next - 1).map(({ row }) => row)
        )
        const turning = ways.filter(({ row, lane, to }) => row === next - 1 && lane !== to)
        const bridges = turning.map(({ curves }) => curves[1][0])
        for (const bridge of bridges)
          expect(bridge).toEqual({ along: RIVER, across: bridges[0].across })
      }
  })

  it('paints the same land for the same act, without a gap', () => {
    for (const sheet of [upright, lying])
      for (const act of acts) {
        const { data } = paintLand(5, act, sheet)
        expect(data).toHaveLength(sheet.width * sheet.height * 4)
        expect(data.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true)
        expect(paintLand(5, act, sheet).data).toEqual(data)
        expect(paintLand(6, act, sheet).data).not.toEqual(data)
        expect(paintLand(5, (act + 1) % ACTS, sheet).data).not.toEqual(data)
      }
  })
})
