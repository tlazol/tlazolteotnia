import { WebGLRenderer } from 'three'
import { createSceneClock } from './scene-clock.ts'
import { createSceneEffects } from './scene-effects.client.ts'
import { createSceneEvents } from './scene-events.client.ts'
import { createSceneStage, type SceneParts } from './scene-stage.client.ts'
import type { Unit } from './units.ts'

export type { SceneParts } from './scene-stage.client.ts'
export type Speed = { value: number }
export type BattleScene = ReturnType<typeof createBattleScene>

/** One canvas, render loop and animation timeline per mounted battle screen. */
export function createBattleScene(parts: SceneParts, speed: Speed) {
  const { canvas, overlay } = parts
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true })
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock = createSceneClock()
  const stage = createSceneStage(parts, clock)
  const effects = createSceneEffects(parts, renderer, stage, clock, calm)
  const events = createSceneEvents(stage, effects, clock, calm)

  function resize() {
    const size = stage.resize()
    if (!size) return
    renderer.setPixelRatio(size.ratio)
    renderer.setSize(size.width, size.canvasHeight, false)
    effects.resize(size)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(overlay)
  resize()

  function setLine(next: readonly Unit[]) {
    const rows = stage.partyRows()
    stage.setLine(next)
    if (rows !== stage.partyRows()) resize()
  }

  let disposed = false
  let before = performance.now()
  function loop(now: number) {
    if (disposed) return
    frame = requestAnimationFrame(loop)
    // The first frame can carry a time from before the scene was made.
    const time = clock.tick(Math.min(0.05, Math.max(0, now - before) / 1000), speed.value)
    before = now
    stage.aim(time.real)
    effects.prepareFrame(time)
    clock.animate(time)
    effects.render(time, now, events.acting)
    stage.placeFoeTarget()
  }
  let frame = requestAnimationFrame(loop)

  function reset() {
    // Invalidate pending events before releasing the promises they are awaiting.
    events.reset()
    clock.reset()
    effects.reset()
    stage.reset()
  }

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(frame)
    observer.disconnect()
    reset()
    stage.dispose()
    effects.dispose()
    renderer.dispose()
    // Release the WebGL slot even when the next battle starts before garbage collection.
    if (!canvas.isConnected) renderer.forceContextLoss()
  }

  return {
    setTheme: effects.setTheme,
    setLine,
    preload: stage.preload,
    setFoe: stage.setFoe,
    begin: events.begin,
    startTurn: events.startTurn,
    show: events.show,
    endTurn: events.endTurn,
    newRound: events.newRound,
    finish: events.finish,
    reset,
    dispose
  }
}
