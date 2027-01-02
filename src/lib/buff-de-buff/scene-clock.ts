import { createFlashGate } from './juice.ts'

type Tween = {
  elapsed: number
  span: number
  run: (t: number) => void
  done: () => void
  time: 'battle' | 'real'
}

export type FrameTime = {
  real: number
  scaled: number
  battle: number
  drift: number
  lens: number
}

export type SceneClock = ReturnType<typeof createSceneClock>

/** One timeline for a scene. The caller supplies elapsed seconds and draws each frame. */
export function createSceneClock() {
  const flashes = createFlashGate()
  let elapsed = 0
  let tweens: Tween[] = []
  let hold = 0
  let slow = 0
  let closing = false
  let lull = 0

  function tween(span: number, run: Tween['run'], time: Tween['time'] = 'battle') {
    return new Promise<void>((done) => tweens.push({ elapsed: 0, span, run, done, time }))
  }

  /** A freeze frame stops the fighters but lets the ground, camera and particles move. */
  function tick(real: number, speed: number): FrameTime {
    elapsed += real
    const scaled = real * Math.min(lull ? 1 : closing ? 2 : speed, speed)
    lull = Math.max(0, lull - real)
    hold = Math.max(0, hold - scaled)
    slow = Math.max(0, slow - scaled * 0.35)
    const pace = hold ? 0.03 : slow ? 0.3 : 1
    return {
      real,
      scaled,
      battle: scaled * pace,
      drift: scaled * Math.max(pace, 0.12),
      lens: real * Math.max(1, speed * 0.6)
    }
  }

  /** Run after positioning the camera. Tweens scheduled during this pass start next frame. */
  function animate(frame: FrameTime) {
    const live = tweens
    tweens = []
    for (const item of live) {
      item.elapsed += frame[item.time]
      const t = Math.min(1, item.elapsed / item.span)
      item.run(t)
      if (t < 1) tweens.push(item)
      else item.done()
    }
  }

  function freeze(force: number, chain: number) {
    hold = Math.max(hold, (0.025 + 0.13 * force) / (1 + chain * 0.25))
  }

  /** Cap the winning blow and what follows at 2× so their lights stay apart. */
  function slowFinale() {
    slow = 0.28
    closing = true
  }

  /** Whatever the speed, take the time for what hardly ever happens. In seconds. */
  function linger(span: number) {
    lull = span
  }

  function reset() {
    for (const item of tweens) item.done()
    tweens = []
    hold = slow = lull = 0
    closing = false
    // Keep real time and the flash gate continuous across skips and replays.
  }

  return {
    tween,
    wait: (span: number) => tween(span, () => {}),
    tick,
    animate,
    freeze,
    slowFinale,
    linger,
    reset,
    allowFlash: () => flashes(elapsed, closing),
    get elapsed() {
      return elapsed
    }
  }
}
