import { describe, expect, it } from 'vitest'
import {
  applyEdits,
  cloneIsland,
  commandOf,
  type EditOptions,
  planStroke
} from '../src/lib/island-edit'
import { createIslandPreview, type Stroke } from '../src/lib/island-preview'
import { createIsland, decorCode, GRASS, SAND } from '../src/lib/island-world'

function start(tool: EditOptions['tool'], limit = 300, brush: EditOptions['brush'] = 1) {
  const base = createIsland()
  base.ground.fill(GRASS)
  if (tool === 'remove') base.decor.fill(decorCode('tree'))
  const options: EditOptions = { tool, ground: SAND, decor: 'tree', brush }
  const stroke: Stroke = { command: commandOf(options), targets: [], limit, sent: false }
  const preview = createIslandPreview(base)
  const extend = (...xs: number[]) =>
    preview.extend(
      stroke,
      xs.map((x) => ({ x, y: 10 })),
      options,
      'ja'
    )
  return { base, stroke, preview, extend }
}

describe('incremental stroke preview', () => {
  it.each(['land', 'erase', 'raise', 'lower', 'decor', 'remove'] as const)(
    'matches a full %s stroke after overlapping samples, then rolls back on cancellation',
    (tool) => {
      const { base, stroke, preview, extend } = start(tool, 11, 3)
      for (const samples of [[5], [], [5], [6, 7], [8, 9, 10], [5, 4, 3]]) {
        const before = stroke.targets.length
        expect(extend(...samples).added).toEqual(stroke.targets.slice(before))
        const expected = cloneIsland(base)
        applyEdits(expected, planStroke(base, stroke.command, stroke.targets))
        expect(preview.drawn).toEqual(expected)
      }
      expect(stroke.targets.length).toBeGreaterThan(0)
      expect(stroke.targets.length).toBeLessThanOrEqual(stroke.limit)
      preview.refresh(null, [])
      expect(preview.drawn).toEqual(base)
    }
  )

  it('keeps a concurrent repaint when continuing or cancelling a stroke', () => {
    const { base, stroke, preview, extend } = start('land')
    const [first] = extend(4, 5).added
    base.ground[first] = SAND
    preview.refresh(stroke, [first])
    expect(extend(4, 6).added).toEqual([first + 2])
    expect(preview.refresh(null, [])).toEqual([first + 1, first + 2])
    expect(preview.drawn).toEqual(base)
  })

  it('does not apply a pending relative height edit twice when the patch arrives', () => {
    const { base, stroke, preview, extend } = start('raise')
    const [first, second] = extend(4, 5).added
    stroke.sent = true
    applyEdits(base, planStroke(base, stroke.command, [first]))
    expect(preview.refresh(stroke, [first])).toEqual([])
    expect(preview.drawn.elevation[first]).toBe(base.elevation[first])
    expect(preview.refresh(null, [])).toEqual([second])
    expect(preview.drawn).toEqual(base)
  })
})
