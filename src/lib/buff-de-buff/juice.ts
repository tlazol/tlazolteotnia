// How strongly the screen answers a blow. Pure, so the pacing and the safety limits can be tested.

export const BIG = 0.3
export const HUGE = 0.65

/** 0 to 1, by the number alone or by its share of the target's HP, whichever feels heavier. */
export function forceOf(amount: number, max: number) {
  return Math.min(1, Math.max(amount / 300, amount / max))
}

/**
 * Lets a big burst of light through at most every `gap` seconds of real time, also at 4× and
 * in a ten-hit combo. Three flashes a second is the limit for photosensitive viewers (WCAG
 * 2.3.1), and the small sparks and slashes that skip this gate already use up some of it.
 * The blow that wins and the explosion after it may not go dark: `sure` opens the gate early.
 */
export function createFlashGate(gap = 0.7) {
  let ready = 0
  return (now: number, sure = false) => {
    if (now < ready && !sure) return false
    ready = now + gap
    return true
  }
}

const STIFF = 620
const DAMP = 25
const REST = 0.002

/**
 * Screen shake with weight: a spring punched in the direction of the blow, with a rattle on
 * top that grows with the square of the trauma. Everything is a share of the full swing.
 * Blows in quick succession each shake less: a screen that never rests makes bright edges
 * flicker, and leaves nothing for the heavy one at the end.
 */
export function createShaker() {
  let trauma = 0
  let heat = 0
  let clock = 0
  const spring = { x: 0, y: 0, zoom: 0 }
  const pace = { x: 0, y: 0, zoom: 0 }
  const axes = ['x', 'y', 'zoom'] as const

  function hit(force: number, x = 0, y = 0) {
    if (force === 1) heat = 0
    const blow = force * (1 - 0.65 * heat)
    heat = Math.min(1, heat + 0.22)
    trauma = Math.min(1, Math.max(trauma, blow * 0.8) + blow * 0.25)
    pace.x += x * blow * 26
    pace.y += y * blow * 26
    pace.zoom += blow * 26
    for (const axis of axes) pace[axis] = Math.max(-30, Math.min(30, pace[axis]))
  }

  function step(dt: number) {
    clock += dt
    trauma = Math.max(0, trauma - dt * 2.2)
    heat = Math.max(0, heat - dt * 0.9)
    // Fixed small steps keep the spring stable through a dropped frame.
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      for (const axis of axes) {
        pace[axis] -= (STIFF * spring[axis] + DAMP * pace[axis]) * h
        // Blows pile up in a fast combo. Hold on to the edge of the swing.
        spring[axis] = Math.max(-1.2, Math.min(1.2, spring[axis] + pace[axis] * h))
      }
    }
    for (const axis of axes)
      if (!trauma && Math.abs(spring[axis]) < REST && Math.abs(pace[axis]) < REST * 40)
        spring[axis] = pace[axis] = 0
    const rattle = trauma * trauma
    const wobble = (a: number, b: number) =>
      (Math.sin(clock * a) + Math.sin(clock * b + a)) * 0.5 * rattle
    return {
      x: spring.x + wobble(34, 53),
      y: spring.y + wobble(38, 57),
      roll: wobble(29, 47),
      zoom: Math.max(0, spring.zoom) + rattle * 0.25
    }
  }

  function reset() {
    trauma = heat = 0
    for (const axis of axes) spring[axis] = pace[axis] = 0
  }
  return { hit, step, reset }
}
