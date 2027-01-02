import { describe, expect, it } from 'vitest'
import { ACTS, BANK, bossRow, LEGS, ROWS, trekMap } from '#/lib/buff-de-buff/trek'
import {
  CAMP,
  paintLand,
  pointOn,
  RIVER,
  roads,
  type Sheet,
  STEPS,
  spotAt
} from '#/lib/buff-de-buff/trek-land'

const seeds = Array.from({ length: 200 }, (_, seed) => seed)
const acts = Array.from({ length: ACTS }, (_, act) => act)
const rows = Array.from({ length: ROWS }, (_, row) => row)
const spotsOf = (seed: number, row: number) =>
  trekMap(seed)[row].map((_, lane) => spotAt(seed, row, lane))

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
  it('leads onwards from row to row and leaves room for the roads, on every map', () => {
    for (const seed of seeds) {
      for (const row of rows) {
        const spots = spotsOf(seed, row)
        for (const { along, across } of spots) {
          expect(across).toBeGreaterThan(0.1)
          expect(across).toBeLessThan(0.9)
          expect(along).toBeLessThan(1.01)
        }
        // On the smallest phone the map is 328 pixels wide, a step 124 high and a spot 44 wide, or
        // 68 with the spikes of someone strong. It must not touch the one beside it.
        spots.slice(1).forEach(({ along, across }, lane) => {
          const beside = spots[lane]
          const [x, y] = [(across - beside.across) * 328, (along - beside.along) * STEPS * 124]
          expect(Math.hypot(x, y)).toBeGreaterThan((44 + 68) / 2)
          expect(Math.abs(y)).toBeGreaterThan(11)
        })
        const end = row % LEGS === LEGS - 1
        if (end) expect(spots).toEqual([{ along: 1, across: 0.5 }])
        // A boss is 57 wide there, and the party takes 50 at the camp. Between two rows 60 are left
        // for the road. Those who stand far enough to the side never meet.
        const before = row % LEGS ? spotsOf(seed, row - 1) : [CAMP]
        const taken = row % LEGS ? (end ? (44 + 57) / 2 : 44) : 50
        for (const { along, across } of spots)
          for (const other of before)
            if (Math.abs(across - other.across) * 328 < (44 + 68) / 2)
              expect((along - other.along) * STEPS * 124).toBeGreaterThan(taken + 60)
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
        expect(from(start - 1)).toEqual([0, 1, 2, 3, 4])
        for (const row of rows.slice(start, bossRow(act)))
          map[row].forEach(({ exits }, lane) => {
            expect(from(row, lane)).toEqual(exits)
          })
        expect(ways.every(({ row }) => start - 1 <= row && row < bossRow(act))).toBe(true)
        for (const { row, lane, to, curves } of ways) {
          expect(curves[0][0]).toEqual(row < start ? CAMP : spotAt(seed, row, lane))
          expect(curves[curves.length - 1][3]).toEqual(spotAt(seed, row + 1, to))
        }
      }
    }
  })

  it('lets the party walk every road from end to end, always onwards', () => {
    for (const seed of seeds.slice(0, 40))
      for (const act of acts)
        for (const { curves } of roads(seed, act)) {
          const walk = Array.from({ length: 17 }, (_, i) => pointOn(curves, i / 16))
          expect(walk[0]).toEqual(curves[0][0])
          expect(walk[16]).toEqual(curves[curves.length - 1][3])
          walk.slice(1).forEach(({ along }, i) => {
            expect(along).toBeGreaterThan(walk[i].along)
          })
          // Over the river, they are on the bridge halfway.
          if (curves.length > 1) expect(walk[8]).toEqual(curves[1][0])
        }
  })

  it('puts a river into the middle of every act, with a bridge for every road', () => {
    for (const seed of seeds.slice(0, 40))
      for (const act of acts) {
        const next = act * LEGS + BANK
        for (const { along } of spotsOf(seed, next - 1)) expect(along).toBeLessThan(RIVER)
        for (const { along } of spotsOf(seed, next)) expect(along).toBeGreaterThan(RIVER)
        const ways = roads(seed, act)
        const over = ways.filter(({ row }) => row === next - 1)
        expect(ways.filter(({ curves }) => curves.length > 1)).toEqual(over)
        const bridges = over.map(({ curves }) => curves[1][0])
        bridges.forEach(({ along, across }, i) => {
          expect(along).toBe(RIVER)
          // From left to right, and none touches the one before.
          if (i) expect(across - bridges[i - 1].across).toBeGreaterThan(0.09)
        })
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
