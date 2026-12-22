import { describe, expect, it, vi } from 'vitest'
import {
  cameraAxis,
  DEFAULT_PITCH,
  DIVE_PITCH,
  frameView,
  panView,
  rotateView,
  screenToWorld,
  tileAt,
  worldToScreen,
  zoomViewAt
} from '../src/lib/island-camera'
import { createIslandInput, type IslandInputBindings } from '../src/lib/island-input'
import { tileHeight } from '../src/lib/island-relief'
import {
  createIsland,
  MAX_ELEVATION_CODE,
  ROCK,
  SAND,
  SEA_LEVEL_CODE,
  TILE_SIZE,
  WATER
} from '../src/lib/island-world'

function setup() {
  const resident = {
    dataset: { resident: 'a' },
    setPointerCapture: vi.fn(),
    closest: () => resident
  }
  const bindings: IslandInputBindings = {
    surface: () => null,
    view: () => ({ x: 640, y: 480, zoom: 2, pitch: DEFAULT_PITCH }),
    size: () => ({ width: 800, height: 600 }),
    setView: vi.fn(),
    ready: () => true,
    firstPerson: () => false,
    lookAround: vi.fn(),
    eyeZoom: () => 1,
    setEyeZoom: vi.fn(),
    editing: () => false,
    setPanState: vi.fn(),
    pickTile: (point) => ({ x: Math.floor(point.x / 10), y: Math.floor(point.y / 10) }),
    hover: vi.fn(),
    strokeStart: vi.fn(),
    strokeMove: vi.fn(),
    strokeEnd: vi.fn(),
    tap: vi.fn(),
    setDragging: vi.fn(),
    residentStart: vi.fn(),
    residentMove: vi.fn(),
    residentEnd: vi.fn()
  }
  const input = createIslandInput(bindings)
  const event = (x: number, id = 1, target = resident) => ({
    pointerId: id,
    pointerType: 'touch',
    button: 0,
    clientX: x,
    clientY: 300,
    type: 'pointerup',
    target: target as unknown as EventTarget,
    preventDefault: vi.fn()
  })
  const mapPointer = (x: number, id = 1) => ({ ...event(x, id), target: null })
  return { input, bindings, event, mapPointer }
}

describe('resident gestures', () => {
  it('keeps a tap as a click and cancels the temporary hold', () => {
    const { input, bindings, event } = setup()
    input.pointerDown(event(400))
    input.pointerMove(event(402))
    input.pointerUp(event(402))
    expect(bindings.residentMove).not.toHaveBeenCalled()
    expect(bindings.residentEnd).toHaveBeenCalledWith(true)
    expect(input.consumeResidentClick()).toBe(false)
  })

  it('drags in world coordinates without panning or clicking', () => {
    const { input, bindings, event } = setup()
    input.pointerDown(event(400))
    input.pointerMove(event(500))
    input.pointerUp(event(520))
    expect(bindings.residentStart).toHaveBeenCalledWith('a', { x: 640, y: 480 })
    expect(bindings.residentMove).toHaveBeenLastCalledWith({
      x: 640 + 60 * Math.SQRT1_2,
      y: 480 - 60 * Math.SQRT1_2
    })
    expect(bindings.residentEnd).toHaveBeenCalledWith(false)
    expect(bindings.setView).not.toHaveBeenCalled()
    expect(bindings.tap).not.toHaveBeenCalled()
    expect(input.consumeResidentClick()).toBe(true)
    expect(input.consumeResidentClick()).toBe(false)
  })

  it('restores a drag on cancellation and ignores the later release', () => {
    const { input, bindings, event } = setup()
    input.pointerDown(event(400))
    input.pointerMove(event(500))
    input.cancel()
    input.pointerUp(event(500))
    expect(bindings.residentEnd).toHaveBeenCalledExactlyOnceWith(true)
    expect(input.consumeResidentClick()).toBe(true)
  })

  it('cancels the resident drag when a second touch starts a pinch', () => {
    const { input, bindings, event } = setup()
    input.pointerDown(event(400))
    input.pointerMove(event(420))
    input.pointerDown(event(500, 2))
    input.pointerMove(event(600, 2))
    expect(bindings.residentEnd).toHaveBeenCalledExactlyOnceWith(true)
    expect(bindings.setView).toHaveBeenCalled()
    input.pointerCancel(event(600, 2))
    expect(bindings.setDragging).toHaveBeenLastCalledWith(false)
  })
})

describe('shared editing gestures', () => {
  const surface = { setPointerCapture: vi.fn(), closest: () => null }
  const down = (id: number, x: number) => ({
    pointerId: id,
    pointerType: 'touch',
    button: 0,
    clientX: x,
    clientY: 300,
    type: 'pointerdown',
    target: surface as unknown as EventTarget,
    preventDefault: vi.fn()
  })

  const key = (key: string, options: KeyboardEventInit = {}) =>
    ({ key, ...options, preventDefault: vi.fn() }) as unknown as KeyboardEvent

  it('only applies a fresh Enter press while editing is available', () => {
    const { input, bindings } = setup()
    expect(input.canApplyKey(key('Enter'))).toBe(false)
    bindings.editing = () => true
    expect(input.canApplyKey(key(' '))).toBe(false)
    expect(input.canApplyKey(key('Enter', { isComposing: true }))).toBe(false)
    expect(input.canApplyKey(key('Enter', { ctrlKey: true }))).toBe(false)
    expect(input.canApplyKey(key('Enter'))).toBe(true)
    expect(input.canApplyKey(key('Enter', { repeat: true }))).toBe(false)
    bindings.canStroke = () => false
    expect(input.canApplyKey(key('Enter'))).toBe(false)
  })

  it('resets held Space on blur without deselecting the hand tool', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    input.spaceDown(key(' '), false)
    expect(input.canApplyKey(key('Enter'))).toBe(false)
    input.cancel()
    expect(input.canApplyKey(key('Enter'))).toBe(true)
    input.setPanTool(true)
    input.spaceDown(key(' '), false)
    input.cancel()
    expect(input.canApplyKey(key('Enter'))).toBe(false)
    expect(bindings.setPanState).toHaveBeenLastCalledWith({ panTool: true, panning: true })
    input.setPanTool(false)
    expect(input.canApplyKey(key('Enter'))).toBe(true)
  })

  it.each(['mouse', 'touch'])(
    'keeps %s and keyboard edits off during a Space drag',
    (pointerType) => {
      const { input, bindings } = setup()
      bindings.editing = () => true
      const start = { ...down(1, 400), pointerType }
      input.spaceDown(key(' '), false)
      input.pointerDown(start)
      input.spaceUp(key(' '))
      input.pointerMove({ ...start, clientX: 500 })
      expect(input.canApplyKey(key('Enter'))).toBe(false)
      input.pointerUp({ ...start, type: 'pointerup' })
      expect(input.canApplyKey(key('Enter'))).toBe(true)
      expect(bindings.setView).toHaveBeenCalledTimes(1)
      expect(bindings.strokeStart).not.toHaveBeenCalled()
      expect(bindings.strokeEnd).not.toHaveBeenCalled()
    }
  )

  it('preserves Space button activation unless a map drag consumes the key', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    const buttonDown = key(' ')
    const buttonUp = key(' ')
    input.spaceDown(buttonDown, true)
    input.spaceUp(buttonUp)
    expect(buttonDown.preventDefault).not.toHaveBeenCalled()
    expect(buttonUp.preventDefault).not.toHaveBeenCalled()

    const start = { ...down(1, 400), pointerType: 'mouse' }
    input.spaceDown(key(' '), true)
    input.pointerDown(start)
    input.pointerMove({ ...start, clientX: 500 })
    input.pointerUp({ ...start, type: 'pointerup' })
    const dragUp = key(' ')
    input.spaceUp(dragUp)
    expect(dragUp.preventDefault).toHaveBeenCalledOnce()
    expect(bindings.setView).toHaveBeenCalledOnce()
    expect(bindings.strokeStart).not.toHaveBeenCalled()
    expect(bindings.strokeEnd).not.toHaveBeenCalled()
  })

  it.each(['hand', 'Space'])('cancels the pending stroke on %s', (mode) => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    input.pointerDown(down(1, 400))
    expect(input.canApplyKey(key('Enter'))).toBe(false)
    if (mode === 'hand') input.setPanTool(true)
    else input.spaceDown(key(' '), false)
    input.pointerMove(down(1, 500))
    input.pointerUp({ ...down(1, 500), type: 'pointerup' })
    expect(bindings.strokeEnd).toHaveBeenCalledExactlyOnceWith(true)
    expect(bindings.strokeMove).not.toHaveBeenCalled()
    expect(bindings.setView).toHaveBeenCalledTimes(1)
    expect(input.canApplyKey(key('Enter'))).toBe(false)
  })

  it('discards a stroke if the tool or material changes before release', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    input.pointerDown(down(1, 400))
    expect(input.idle).toBe(false)
    input.cancelStroke()
    expect(input.idle).toBe(true)
    input.pointerMove(down(1, 500))
    input.pointerUp({ ...down(1, 500), type: 'pointerup' })
    expect(bindings.strokeEnd).toHaveBeenCalledExactlyOnceWith(true)
    expect(bindings.strokeMove).not.toHaveBeenCalled()
    input.pointerDown(down(2, 600))
    input.pointerUp({ ...down(2, 600), type: 'pointerup' })
    expect(bindings.strokeEnd).toHaveBeenLastCalledWith(false)
    input.spaceDown(key(' '), false)
    input.cancelStroke()
    expect(input.canApplyKey(key('Enter'))).toBe(false)
  })

  it('shares the displayed edit tile between arrow keys, pointer hover and Enter', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    const pointer = { ...down(1, 400), pointerType: 'mouse' }
    const byArrow = { x: 18, y: 25 }
    input.hover({ x: 180, y: 250 }, byArrow)
    expect(input.cursorTile).toBe(byArrow)
    input.pointerMove(pointer)
    expect(input.canApplyKey(key('Enter'))).toBe(true)
    expect(input.cursorTile).toEqual({ x: 40, y: 30 })
    expect(bindings.hover).toHaveBeenLastCalledWith({ x: 400, y: 300 }, input.cursorTile)
    input.pointerLeave(pointer)
    expect(input.cursorTile).toBeNull()
    input.pointerMove(pointer)
    input.spaceDown(key(' '), false)
    expect(input.cursorTile).toBeNull()
  })

  it('moves the camera instead of editing while edits are not allowed', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    bindings.canStroke = () => false
    input.pointerDown(down(1, 400))
    expect(bindings.strokeStart).not.toHaveBeenCalled()
    input.pointerUp({ ...down(1, 400), type: 'pointerup' })
    bindings.canStroke = () => true
    input.pointerDown(down(2, 400))
    expect(bindings.strokeStart).toHaveBeenCalledTimes(1)
  })

  it('drops an unsent stroke when a second finger starts a pinch', () => {
    const { input, bindings } = setup()
    bindings.editing = () => true
    bindings.canStroke = () => true
    input.pointerDown(down(1, 400))
    input.pointerDown(down(2, 500))
    expect(bindings.strokeEnd).toHaveBeenCalledWith(true)
  })
})

describe('camera gestures', () => {
  it.each(['mouse', 'touch'])(
    'rotates around the map center on a primary %s drag',
    (pointerType) => {
      const { input, bindings, mapPointer } = setup()
      const start = { ...mapPointer(400), pointerType }
      input.pointerDown(start)
      input.pointerMove({ ...start, clientX: 402 })
      expect(bindings.setView).not.toHaveBeenCalled()
      const end = { ...start, clientX: 600, clientY: 350 }
      input.pointerMove(end)
      expect(bindings.setView).toHaveBeenCalledExactlyOnceWith({
        ...bindings.view(),
        turn: 3,
        pitch: expect.closeTo(DEFAULT_PITCH + Math.PI / 12, 10)
      })
      input.pointerUp(end)
      expect(bindings.tap).not.toHaveBeenCalled()
      expect(input.consumeResidentClick()).toBe(true)
      expect(bindings.setDragging).toHaveBeenLastCalledWith(false)
    }
  )

  it('drags up underwater and down to overhead, reversing immediately at either limit', () => {
    const { input, bindings, mapPointer } = setup()
    bindings.view = () => ({ x: 640, y: 480, zoom: 2, turn: 1.25, pitch: 0.4 })
    input.pointerDown(mapPointer(400))
    for (const clientY of [100, 110, 550, 540]) input.pointerMove({ ...mapPointer(400), clientY })
    const views = vi.mocked(bindings.setView).mock.calls
    expect(views[0][0]).toEqual({ ...bindings.view(), pitch: DIVE_PITCH })
    expect(views[1][0].pitch).toBeCloseTo(DIVE_PITCH + Math.PI / 180)
    expect(views[2][0]).toEqual({ ...bindings.view(), pitch: Math.PI / 2 })
    expect(views[3][0].pitch).toBeCloseTo(Math.PI / 2 - Math.PI / 60)
  })

  it('crosses sea level in both directions without changing the rotation center', () => {
    const { bindings } = setup()
    const start = { ...bindings.view(), turn: 0.75 }
    const below = rotateView(start, 0.5, -0.9)
    expect(below.pitch).toBeLessThan(0)
    expect(rotateView(below, -0.5, 0.9)).toEqual(start)
    const size = bindings.size()
    const view = { ...below, pitch: DIVE_PITCH }
    const panned = panView(view, size, 36, 25)
    const point = worldToScreen(panned, size, view)
    expect(point.x).toBeCloseTo(436)
    expect(point.y).toBeCloseTo(325)
    const zoomed = zoomViewAt(panned, size, 3, point)
    expect(worldToScreen(zoomed, size, view).y).toBeCloseTo(point.y)
    expect(tileAt(view, size, point, createIsland())).toEqual({ x: -1, y: -1 })
  })

  it('stops at the waterline during an editor camera drag', () => {
    const { input, bindings, mapPointer } = setup()
    bindings.editing = () => true
    const start = { ...mapPointer(400), button: 2, pointerType: 'mouse' }
    input.pointerDown(start)
    input.pointerMove({ ...start, clientY: 0 })
    expect(bindings.setView).toHaveBeenLastCalledWith({ ...bindings.view(), turn: 0, pitch: 0 })
    expect(bindings.strokeStart).not.toHaveBeenCalled()
  })

  it.each([0, 0.08, 0.3])('frames a speaker without losing the island at pitch %s', (pitch) => {
    const { bindings } = setup()
    const view = { ...bindings.view(), pitch }
    const size = bindings.size()
    const framed = frameView(view, size, 30, 200)
    const point = worldToScreen(framed, size, view)
    expect(point.x).toBeCloseTo(430)
    expect(point.y).toBeCloseTo(500)
    expect(Math.hypot(framed.x - view.x, framed.y - view.y)).toBeLessThan(100)
    const panned = panView(framed, size, 20, 0)
    const moved = worldToScreen(panned, size, view)
    expect(moved.x).toBeCloseTo(450)
    expect(moved.y).toBeCloseTo(500)
  })

  it('keeps a tap on the map distinct from a drag or a two-finger gesture', () => {
    const { input, bindings, mapPointer } = setup()
    input.pointerDown(mapPointer(400))
    input.pointerMove(mapPointer(402))
    input.pointerUp(mapPointer(402))
    input.pointerDown(mapPointer(200))
    input.pointerDown(mapPointer(300, 2))
    input.pointerUp(mapPointer(200))
    input.pointerUp(mapPointer(300, 2))
    expect(bindings.tap).toHaveBeenCalledExactlyOnceWith({ x: 402, y: 300 })
    expect(bindings.setView).not.toHaveBeenCalled()
  })

  it('pans with the hand tool while editing', () => {
    const { input, bindings, mapPointer } = setup()
    bindings.editing = () => true
    input.setPanTool(true)
    input.pointerDown(mapPointer(400))
    input.pointerMove(mapPointer(450))
    const [view] = vi.mocked(bindings.setView).mock.calls[0]
    expect(worldToScreen(view, bindings.size(), bindings.view()).x).toBeCloseTo(450)
    expect(bindings.strokeStart).not.toHaveBeenCalled()
  })

  it('pans on both trackpad axes and still zooms on a pinch', () => {
    const { input, bindings } = setup()
    const wheel = {
      deltaMode: 0,
      deltaX: 24,
      deltaY: -80,
      clientX: 400,
      clientY: 300,
      preventDefault: vi.fn()
    }
    input.wheel(wheel as unknown as WheelEvent)
    expect(wheel.preventDefault).toHaveBeenCalled()
    const [view] = vi.mocked(bindings.setView).mock.calls[0]
    const point = worldToScreen(view, bindings.size(), bindings.view())
    expect(point.x).toBeCloseTo(376)
    expect(point.y).toBeCloseTo(380)
    expect(view.zoom).toBe(2)
    input.wheel({ ...wheel, ctrlKey: true } as unknown as WheelEvent)
    expect(bindings.setView).toHaveBeenLastCalledWith({ ...bindings.view(), zoom: 2.5 })
  })

  it('lets the article preview scroll when the wheel is over it', () => {
    const { input, bindings } = setup()
    const wheel = {
      target: { closest: (selector: string) => selector === '[data-island-ui]' },
      deltaMode: 0,
      deltaY: 120,
      preventDefault: vi.fn()
    } as unknown as WheelEvent
    input.wheel(wheel)
    expect(wheel.preventDefault).not.toHaveBeenCalled()
    expect(bindings.setView).not.toHaveBeenCalled()
  })

  it('picks at the release point of a first-person tap and ignores cancelled taps', () => {
    const { input, bindings, event } = setup()
    bindings.firstPerson = () => true
    input.pointerDown(event(400))
    input.pointerMove(event(401))
    input.pointerUp(event(402))
    input.pointerDown(event(430))
    input.pointerCancel(event(430))
    input.pointerUp(event(430))
    expect(bindings.tap).toHaveBeenCalledExactlyOnceWith({ x: 402, y: 300 })
    expect(bindings.lookAround).not.toHaveBeenCalled()
  })

  it('zooms from the initial finger spacing and keeps looking with the remaining finger', () => {
    const { input, bindings, event } = setup()
    bindings.firstPerson = () => true
    bindings.eyeZoom = () => 1.5
    input.pointerDown(event(200))
    input.pointerDown(event(300, 2))
    input.pointerMove(event(400, 2))
    input.pointerMove(event(250, 2))
    expect(vi.mocked(bindings.setEyeZoom).mock.calls).toEqual([[3], [0.75]])
    expect(bindings.lookAround).not.toHaveBeenCalled()
    expect(bindings.setView).not.toHaveBeenCalled()
    input.pointerUp(event(200))
    input.pointerMove(event(260, 2))
    expect(bindings.lookAround).toHaveBeenCalledExactlyOnceWith(10, 0)
    input.pointerUp(event(260, 2))
    expect(bindings.tap).not.toHaveBeenCalled()
    expect(bindings.setDragging).toHaveBeenLastCalledWith(false)
  })

  it('uses native trackpad scale once when both gesture and wheel events arrive', () => {
    const { input, bindings } = setup()
    bindings.firstPerson = () => true
    const wheel = {
      ctrlKey: true,
      deltaY: -10,
      deltaMode: 0,
      preventDefault: vi.fn()
    } as unknown as WheelEvent
    input.trackpadGesture(new Event('gesturestart'))
    input.wheel(wheel)
    input.trackpadGesture(Object.assign(new Event('gesturechange'), { scale: 2 }))
    expect(bindings.setEyeZoom).toHaveBeenCalledExactlyOnceWith(2)
    input.trackpadGesture(new Event('gestureend'))
    input.wheel(wheel)
    expect(bindings.setEyeZoom).toHaveBeenLastCalledWith(Math.exp(0.1))
    expect(wheel.preventDefault).toHaveBeenCalled()
  })

  it('looks around with one pointer and resumes map input after leaving first person', () => {
    const { input, bindings, event } = setup()
    bindings.firstPerson = () => true
    input.pointerDown(event(400))
    input.pointerMove({ ...event(420), clientY: 285 })
    input.pointerDown(event(600, 2))
    input.pointerMove(event(640, 2))
    input.pointerCancel(event(640, 2))
    input.pointerMove(event(415))
    input.pointerUp(event(415))
    input.pointerMove(event(430))
    expect(vi.mocked(bindings.lookAround).mock.calls).toEqual([
      [20, -15],
      [-5, 15]
    ])
    expect(bindings.setDragging).toHaveBeenLastCalledWith(false)
    expect(bindings.setView).not.toHaveBeenCalled()
    expect(bindings.tap).not.toHaveBeenCalled()
    expect(bindings.residentStart).not.toHaveBeenCalled()

    bindings.firstPerson = () => false
    input.pointerDown(event(400))
    expect(bindings.residentStart).toHaveBeenCalledTimes(1)
  })

  it('orbits continuously on right drag without moving the center or starting an edit', () => {
    const { input, bindings, event } = setup()
    bindings.editing = () => true
    const right = { ...event(400), pointerType: 'mouse', button: 2 }
    input.pointerDown(right)
    input.pointerMove({ ...right, clientX: 500 })
    expect(bindings.setView).toHaveBeenLastCalledWith({ ...bindings.view(), turn: 3.5 })
    input.pointerMove({ ...right, clientX: 300 })
    expect(bindings.setView).toHaveBeenLastCalledWith({ ...bindings.view(), turn: 0.5 })
    input.pointerUp(right)
    expect(bindings.strokeStart).not.toHaveBeenCalled()
    expect(bindings.residentStart).not.toHaveBeenCalled()
    expect(bindings.tap).not.toHaveBeenCalled()
  })

  it('pans with two fingers and resumes rotation from the remaining finger', () => {
    const { input, bindings, mapPointer } = setup()
    const anchor = bindings.view()
    input.pointerDown(mapPointer(350))
    input.pointerDown(mapPointer(450, 2))
    input.pointerMove({ ...mapPointer(380), clientY: 340 })
    input.pointerMove({ ...mapPointer(480, 2), clientY: 340 })
    const [view] = vi.mocked(bindings.setView).mock.calls[1]
    const point = worldToScreen(view, bindings.size(), anchor)
    expect(point.x).toBeCloseTo(430)
    expect(point.y).toBeCloseTo(340)
    expect(view.zoom).toBe(anchor.zoom)
    expect(view.turn).toBe(anchor.turn)
    expect(view.pitch).toBe(anchor.pitch)
    bindings.view = () => view
    input.pointerUp({ ...mapPointer(380), clientY: 340 })
    input.pointerMove({ ...mapPointer(580, 2), clientY: 340 })
    expect(bindings.setView).toHaveBeenLastCalledWith({ ...view, turn: 3.5 })
    input.pointerUp(mapPointer(580, 2))
    expect(bindings.tap).not.toHaveBeenCalled()
  })

  it('keeps the heading and the point between the fingers when pinching at an angle', () => {
    const { input, bindings, mapPointer } = setup()
    bindings.view = () => ({ x: 640, y: 480, zoom: 2, turn: 1.25, pitch: 1.2 })
    const setView = vi.mocked(bindings.setView)
    const anchor = screenToWorld(bindings.view(), bindings.size(), { x: 250, y: 300 })
    input.pointerDown(mapPointer(200))
    input.pointerDown(mapPointer(300, 2))
    input.pointerMove({ ...mapPointer(320, 2), clientY: 420 })
    const [next] = setView.mock.calls[0]
    expect(next.turn).toBe(1.25)
    expect(next.pitch).toBe(1.2)
    expect(next.zoom).toBe(3)
    const point = worldToScreen(next, bindings.size(), anchor)
    expect(point.x).toBeCloseTo(260)
    expect(point.y).toBeCloseTo(360)
  })
})

describe('voxel terrain picking', () => {
  const size = { width: 800, height: 600 }
  it('selects the nearest visible wall at sea level and misses the sky', () => {
    const world = createIsland()
    const view = { x: 648, y: 488, zoom: 2, turn: 0.5, pitch: 0 }
    world.ground[30 * world.columns + 40] = ROCK
    world.ground[30 * world.columns + 44] = SAND
    const near = worldToScreen(view, size, view, 2)
    const high = worldToScreen(view, size, view, 12)
    expect(tileAt(view, size, near, world)).toEqual({ x: 44, y: 30 })
    expect(tileAt(view, size, high, world)).toEqual({ x: 40, y: 30 })
    expect(tileAt(view, size, { x: 400, y: 10 }, world)).toEqual({ x: -1, y: -1 })
    expect(panView(view, size, 0, 100)).toEqual(view)
    expect(zoomViewAt(view, size, 3, { x: 400, y: 10 })).toEqual({ ...view, zoom: 3 })
  })

  it.each([0.001, 0.3, 1.1, Math.PI / 2])('picks the projected terrace at pitch %s', (pitch) => {
    const world = createIsland()
    const view = { x: 640, y: 480, zoom: 2, turn: 1.7, pitch }
    const tile = { x: 39, y: 28 }
    const center = { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }
    world.ground[tile.y * world.columns + tile.x] = ROCK
    const point = worldToScreen(view, size, center, tileHeight(world, tile.x, tile.y))
    expect(tileAt(view, size, point, world)).toEqual(tile)
    if (pitch === Math.PI / 2) {
      expect(point).toEqual(worldToScreen(view, size, center))
      const ground = screenToWorld(view, size, point)
      expect(ground.x).toBeCloseTo(center.x)
      expect(ground.y).toBeCloseTo(center.y)
    }
  })

  it('picks a floor below sea level and lets the height tools reach a narrow pit by its wall', () => {
    const world = createIsland()
    world.ground.fill(SAND)
    world.elevation.fill(MAX_ELEVATION_CODE)
    const tile = { x: 39, y: 28 }
    const middle = { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }
    const view = { ...middle, zoom: 2, turn: 0.5 }
    const floor = worldToScreen(view, size, middle, tileHeight(world, tile.x, tile.y))
    expect(tileAt(view, size, floor, world)).toEqual(tile)

    world.elevation.fill(0)
    world.elevation[tile.y * world.columns + tile.x] = SEA_LEVEL_CODE + 3
    const opening = worldToScreen(view, size, middle, 4)
    expect(tileAt(view, size, opening, world)).toEqual({ x: tile.x - 1, y: tile.y })
    expect(tileAt(view, size, opening, world, true)).toEqual(tile)

    world.ground.fill(ROCK)
    world.elevation.fill(0)
    const rock = worldToScreen(view, size, middle, tileHeight(world, tile.x, tile.y))
    world.elevation[tile.y * world.columns + tile.x] = 2
    expect(tileAt(view, size, rock, world, true)).toEqual(tile)
  })

  it.each([0, 0.3, 0.5, 1, 1.5, 2, 2.5, 3, 3.5])(
    'picks the drawn top and exposed wall at turn %s',
    (turn) => {
      const world = createIsland()
      world.ground.fill(WATER)
      const tile = { x: 39, y: 28 }
      world.ground[tile.y * world.columns + tile.x] = ROCK
      const middle = { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }
      const view = { ...middle, zoom: 2.5, turn }
      const h = tileHeight(world, tile.x, tile.y)
      const top = worldToScreen(view, size, middle, h)
      expect(tileAt(view, size, top, world)).toEqual(tile)
      const axis = cameraAxis(view)
      const side = Math.abs(axis.x) >= Math.abs(axis.y) ? 'x' : 'y'
      const face = { ...middle, [side]: middle[side] + (Math.sign(axis[side]) * TILE_SIZE) / 2 }
      const cliff = worldToScreen(view, size, face, h / 2)
      expect(tileAt(view, size, cliff, world)).toEqual(tile)
      const sea = { x: middle.x + 64, y: middle.y - 64 }
      expect(tileAt(view, size, worldToScreen(view, size, sea), world)).toEqual({
        x: tile.x + 4,
        y: tile.y - 4
      })
    }
  )
})
