import { describe, expect, it } from 'vitest'
import { lineupDrop, reorder } from '#/lib/ichiretsu/lineup'

describe('lineup edits', () => {
  const order = ['a', 'b', 'c']
  const slots = Array.from({ length: 4 }, (_, index) => ({
    left: index * 100,
    top: 150,
    width: 90,
    height: 90
  }))
  const drag = { slots, count: order.length, from: 1, x: 145, y: 195 }

  it('only removes above the heading on stages with a bench', () => {
    expect(lineupDrop({ ...drag, y: 0 })).toBeNull()
    expect(lineupDrop({ ...drag, removeAbove: 110, y: 110 })).toBeNull()
    const drop = lineupDrop({ ...drag, removeAbove: 110, y: 109 })
    expect(drop).toEqual({ kind: 'remove' })
    expect(drop && reorder(order, drag.from, drop)).toEqual(['a', 'c'])
    expect(order).toEqual(['a', 'b', 'c'])
  })

  it('keeps the preview clear over the source and the gaps beside it', () => {
    for (const x of [95, 145, 195]) expect(lineupDrop({ ...drag, x })).toBeNull()
  })

  it('previews an append in an empty slot unless the member is already last', () => {
    const drop = lineupDrop({ ...drag, x: 345 })
    expect(drop).toEqual({ kind: 'after', index: 2 })
    expect(drop && reorder(order, drag.from, drop)).toEqual(['a', 'c', 'b'])
    expect(lineupDrop({ ...drag, from: 2, x: 345 })).toBeNull()
  })
})
