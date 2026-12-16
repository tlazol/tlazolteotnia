import { describe, expect, it } from 'vitest'
import { positionResidentButton } from '../src/components/resident-buttons'
import type { ResidentScreen } from '../src/lib/island-three.client'

const viewport = { width: 320, height: 480 }
const resident: ResidentScreen = {
  slug: 'a',
  x: 100,
  y: 200,
  width: 20,
  height: 32,
  headX: 100,
  headY: 168,
  maxHeadHeight: 32,
  swimming: false,
  dragging: false
}

function button() {
  const writes: string[] = []
  const tracked = <T extends object>(object: T) =>
    new Proxy(object, {
      set(target, name, value) {
        writes.push(String(name))
        return Reflect.set(target, name, value)
      }
    })
  const element = tracked({
    dataset: tracked({}),
    style: tracked({
      setProperty(name: string, value: string) {
        Reflect.set(this, name, value)
      }
    })
  }) as unknown as HTMLButtonElement
  return { element, writes }
}

describe('resident hit areas', () => {
  it('leaves stationary buttons alone and only translates a walking resident', () => {
    const state = button()
    positionResidentButton(state, resident, viewport, false)
    expect(state.element.style).toMatchObject({
      visibility: 'visible',
      width: '36px',
      height: '44px',
      '--resident-height': '32px',
      transform: 'translate(82px, 158px)'
    })
    expect(state.element.tabIndex).toBe(0)
    state.writes.length = 0
    positionResidentButton(state, { ...resident }, viewport, false)
    expect(state.writes).toEqual([])
    positionResidentButton(state, { ...resident, x: 101 }, viewport, false)
    expect(state.writes).toEqual(['transform'])
    expect(state.element.style.transform).toBe('translate(83px, 158px)')
  })

  it('updates focusability on leaving the map or entering the editor and catches up on return', () => {
    const state = button()
    positionResidentButton(state, resident, viewport, false)
    positionResidentButton(state, resident, viewport, true)
    expect(state.element.tabIndex).toBe(-1)
    expect(state.element.style.visibility).toBe('hidden')
    const zoomed = { ...resident, width: 60, height: 96, x: 344 }
    state.writes.length = 0
    positionResidentButton(state, zoomed, viewport, false)
    expect(state.writes).toEqual([])
    positionResidentButton(state, { ...zoomed, x: 343, dragging: true }, viewport, false)
    expect(state.element.tabIndex).toBe(0)
    expect(state.element.dataset).toMatchObject({ dragging: 'true', swimming: 'false' })
    expect(state.element.style).toMatchObject({
      visibility: 'visible',
      width: '48px',
      height: '96px',
      '--resident-height': '96px',
      transform: 'translate(319px, 106px)'
    })
  })
})
