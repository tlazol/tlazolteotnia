import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSceneClock } from '#/lib/ichiretsu/scene-clock'
import type { SceneEffects } from '#/lib/ichiretsu/scene-effects.client'
import { createSceneEvents } from '#/lib/ichiretsu/scene-events.client'
import { createSceneStage, type SceneParts } from '#/lib/ichiretsu/scene-stage.client'
import { units } from '#/lib/ichiretsu/units'

afterEach(() => vi.unstubAllGlobals())

describe('ichiretsu scene clock', () => {
  it('changes speed mid-flight without speeding up the lineup', async () => {
    const clock = createSceneClock()
    const flight = vi.fn()
    const lineup = vi.fn()
    const landed = clock.tween(0.25, flight)
    const arranged = clock.tween(0.25, lineup, 'real')
    clock.animate(clock.tick(0.05, 1))
    expect(flight).toHaveBeenLastCalledWith(0.2)
    expect(lineup).toHaveBeenLastCalledWith(0.2)
    clock.animate(clock.tick(0.05, 4))
    await landed
    expect(flight).toHaveBeenLastCalledWith(1)
    expect(lineup).toHaveBeenLastCalledWith(0.4)
    clock.animate(clock.tick(0.15, 4))
    await arranged
    expect(lineup).toHaveBeenLastCalledWith(1)
    expect(flight).toHaveBeenCalledTimes(2)
  })

  it('keeps particles moving through hit stop and slows only the finale', () => {
    const clock = createSceneClock()
    clock.freeze(1, 0)
    const held = clock.tick(0.025, 4)
    expect(held.battle).toBeLessThan(held.drift)
    expect(held.drift).toBeLessThan(held.scaled)
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
    clock.slowFinale()
    const last = clock.tick(0.025, 4)
    expect(last.scaled).toBe(0.05)
    expect(last.battle).toBeLessThan(last.scaled)
    clock.reset()
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
  })

  it('releases all pending waits on skip and never draws those frames again', async () => {
    const clock = createSceneClock()
    const paint = vi.fn()
    const pending = [clock.wait(1), clock.tween(1, paint), clock.tween(1, paint, 'real')]
    clock.reset()
    await Promise.all(pending)
    clock.animate(clock.tick(0.05, 1))
    expect(paint).not.toHaveBeenCalled()
  })

  it('keeps the real-time flash gate across speed changes, skips and replays', () => {
    const clock = createSceneClock()
    expect(clock.allowFlash()).toBe(true)
    for (let i = 0; i < 6; i++) clock.tick(0.05, 4)
    clock.reset()
    expect(clock.allowFlash()).toBe(false)
    clock.slowFinale()
    expect(clock.allowFlash()).toBe(true)
    clock.reset()
    for (let i = 0; i < 13; i++) clock.tick(0.05, 1)
    expect(clock.allowFlash()).toBe(false)
    clock.tick(0.05, 1)
    expect(clock.allowFlash()).toBe(true)
  })
})

function createStage() {
  const decode = vi.fn(async () => {})
  vi.stubGlobal(
    'Image',
    class {
      width = 64
      height = 64
      decode = decode
    }
  )
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  const box = { getBoundingClientRect: () => ({ width: 800, height: 480, top: 0 }), style: {} }
  const parts = {
    canvas: box,
    overlay: box,
    screen: box,
    foeHud: { style: { setProperty() {} } },
    foeTarget: { style: {} }
  } as unknown as SceneParts
  const clock = createSceneClock()
  const stage = createSceneStage(parts, clock)
  stage.resize()
  return { stage, clock, decode, target: parts.foeTarget }
}

describe('ichiretsu scene actors', () => {
  it.each([true, false])('skips before the last form decodes (won = %s)', async (won) => {
    const { stage, clock } = createStage()
    const events = createSceneEvents(stage, {} as SceneEffects, clock, false)
    const land = vi.fn()
    const pending = stage.setFoe('bat')
    const finished = events.finish(won, true, land)
    expect(land).toHaveBeenCalledOnce()
    await Promise.all([finished, pending])
    // A late picture can still show a surviving enemy, never a defeated one.
    expect(stage.foe !== null).toBe(!won)
    expect(land).toHaveBeenCalledOnce()
    stage.dispose()
  })

  it('does not animate a defeat when the winning blow has no sprite to shatter', async () => {
    const { stage, clock, decode } = createStage()
    decode.mockRejectedValueOnce(new Error('Offline'))
    await stage.setFoe('bat')
    const defeat = vi.fn()
    const events = createSceneEvents(stage, { defeat } as unknown as SceneEffects, clock, false)
    const land = vi.fn()
    await events.finish(true, false, land)
    expect(land).toHaveBeenCalledOnce()
    expect(defeat).not.toHaveBeenCalled()
    stage.dispose()
  })

  it('keeps one sprite when the same form is requested twice around a skip', async () => {
    const { stage, decode } = createStage()
    await Promise.all([stage.setFoe('bat'), stage.setFoe('boar'), stage.setFoe('bat')])
    expect(decode).toHaveBeenCalledTimes(2)
    expect(stage.foeArt).toBe('bat')
    expect(stage.scene.children).toEqual([stage.foe?.group])
    stage.dispose()
    expect(stage.scene.children).toHaveLength(0)
  })

  it('anchors the target to the moving sprite and hides it after the explosion', async () => {
    const { stage, target } = createStage()
    await stage.setFoe('bat')
    const foe = stage.foe
    if (!foe) throw new Error('Expected the foe to arrive')
    stage.aim(0.05)
    stage.camera.updateMatrixWorld()
    stage.placeFoeTarget()
    expect(target.style.visibility).toBe('visible')
    const origin = target.style.transform
    foe.group.position.add(stage.right)
    stage.placeFoeTarget()
    expect(target.style.transform).not.toBe(origin)
    foe.melt = 1
    stage.placeFoeTarget()
    expect(target.style.visibility).toBe('hidden')
    stage.dispose()
  })

  it('retries a failed preload and ignores images decoded after unmount', async () => {
    const { stage, decode } = createStage()
    decode.mockRejectedValueOnce(new Error('Offline'))
    stage.preload(['bat'])
    await stage.setFoe('bat')
    expect(stage.foe).toBeNull()
    await stage.setFoe('bat')
    expect(stage.foe).not.toBeNull()
    const pending = stage.setFoe('boar')
    stage.dispose()
    await pending
    expect(stage.scene.children).toHaveLength(0)
  })

  it('reuses sprites across reordering, releases only departing allies and resets a move in flight', () => {
    const { stage, clock } = createStage()
    const [first, second, third] = units
    stage.setLine([first, second, third])
    const [a, b, c] = stage.line
    const released = vi.spyOn(b.picture, 'dispose')
    stage.setLine([third, first])
    expect(stage.line[0]).toBe(c)
    expect(stage.line[1]).toBe(a)
    expect(released).toHaveBeenCalledOnce()
    clock.animate(clock.tick(0.05, 4))
    expect(a.group.position.y).toBeGreaterThan(0)
    clock.reset()
    stage.reset()
    expect(a.group.position).toEqual(a.home)
    expect(a.group.scale.x).toBe(a.size)
    stage.dispose()
    expect(released).toHaveBeenCalledOnce()
    expect(stage.scene.children).toHaveLength(0)
  })
})
