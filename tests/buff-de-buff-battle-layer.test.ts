import { OrthographicCamera, Vector3 } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBattleLayer } from '#/lib/buff-de-buff/battle-layer.client'

afterEach(() => vi.unstubAllGlobals())

function stage(tile: number, calm = false) {
  // The effects sheet extends above the WebGL viewport to make room for tall spells.
  const width = tile * 12
  const height = tile * 8
  const headroom = 32
  const camera = new OrthographicCamera(-6, 6, 4, -4)
  camera.position.z = 10
  camera.updateMatrixWorld()

  const pen = {
    save() {},
    restore() {},
    scale() {},
    translate: vi.fn<(x: number, y: number) => void>(),
    clearRect: vi.fn()
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => pen,
    getBoundingClientRect: () => ({ top: 0, width, height: height + headroom })
  }
  vi.stubGlobal('document', { createElement: () => canvas })
  const overlay = {
    appendChild() {},
    getBoundingClientRect: () => ({ top: headroom })
  } as unknown as HTMLElement
  const tween = vi.fn(async (_span: number, _run: (t: number) => void) => {})
  const layer = createBattleLayer(overlay, camera, tween, calm)
  layer.resize(tile, height)

  function frame(t: number) {
    tween.mock.calls[0][1](t)
  }
  function screenPosition() {
    const [x, y] = pen.translate.mock.calls.at(-1) ?? [NaN, NaN]
    return [
      Math.round((x * width) / canvas.width),
      Math.round((y * (height + headroom)) / canvas.height)
    ]
  }
  return { layer, frame, tween, screenPosition, camera, canvas, pen }
}

describe('buff-de-buff battle effects', () => {
  it.each([24, 64])('follows the camera at %i screen pixels per tile', (tile) => {
    const { layer, frame, screenPosition, camera } = stage(tile)
    const draw = vi.fn()
    void layer.paint(new Vector3(), 1, draw)
    frame(0.1)
    expect(screenPosition()).toEqual([6 * tile, 4 * tile + 32])
    camera.position.set(2, 1, 10)
    camera.updateMatrixWorld()
    frame(0.5)
    expect(screenPosition()).toEqual([4 * tile, 5 * tile + 32])
    frame(1)
    expect(draw.mock.calls.map(([, t]) => t)).toEqual([0.1, 0.5])
  })

  it('shows a visible trail even when one 4× frame consumes the whole flight', () => {
    const { layer, frame, pen, canvas } = stage(64)
    const draw = vi.fn((c: CanvasRenderingContext2D, t: number) => {
      expect(c.globalAlpha).toBeGreaterThan(0)
      expect(t).toBeGreaterThan(0)
      expect(t).toBeLessThan(1)
    })
    void layer.paint(new Vector3(), 0.14, draw)
    frame(1)
    expect(draw).toHaveBeenCalledOnce()
    layer.clear()
    expect(pen.clearRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height)
    layer.clear()
    expect(pen.clearRect).toHaveBeenCalledOnce()
  })

  it('keeps the flight time without painting in reduced motion mode', () => {
    const { layer, frame, tween } = stage(24, true)
    const draw = vi.fn()
    void layer.paint(new Vector3(), 0.14, draw)
    expect(tween.mock.calls[0][0]).toBe(0.14)
    frame(0.5)
    expect(draw).not.toHaveBeenCalled()
  })
})
