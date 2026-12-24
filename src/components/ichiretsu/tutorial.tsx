import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { nextStep, type TutorialStep } from '#/lib/ichiretsu/tutorial'

type StepId = TutorialStep['id']

/** Repeats on every visit until the stage is cleared. */
export function useTutorial(stage: string, cleared: boolean) {
  const [done, setDone] = useState<ReadonlySet<StepId>>(new Set())
  const finish = useCallback(
    (id: StepId) => setDone((before) => (before.has(id) ? before : new Set(before).add(id))),
    []
  )
  return { step: cleared ? undefined : nextStep(stage, done), finish }
}

type BubbleProps = { text: string; close: () => void }

export function Bubble({ text, close }: BubbleProps) {
  return (
    <div className="hi-bubble">
      <p role="status">{text}</p>
      <button type="button" onClick={close}>
        OK
      </button>
    </div>
  )
}

const targets = {
  foe: '.hi-field__enemy button',
  unit: '[data-slot] .hi-card',
  move: '.hi-line',
  roster: '.hi-reserves'
}
/** How much room a bubble needs to stand beside its control instead of above it. */
const BESIDE = 340
/** Above the enemy it covers part of the picture rather than the HP it talks about. */
const GAP = 26

/** A bubble beside a control on the battle screen. CSS keeps it inside the screen. */
export function Coach({ spot, ...bubble }: BubbleProps & { spot: keyof typeof targets }) {
  const ref = useRef<HTMLDivElement>(null)
  const target = targets[spot]
  useLayoutEffect(() => {
    const coach = ref.current
    const screen = coach?.offsetParent
    if (!coach || !screen) return
    const gauge = screen.querySelector('.hi-gauge.is-foe')
    let frame = 0
    // The scene places the enemy with a transform, which no observer reports.
    function follow() {
      frame = requestAnimationFrame(follow)
      const control = screen?.querySelector(target)
      const visible = control?.checkVisibility({ visibilityProperty: true })
      coach?.style.setProperty('visibility', visible ? 'visible' : 'hidden')
      if (!screen || !control || !visible) return
      const from = screen.getBoundingClientRect()
      const box = control.getBoundingClientRect()
      // On a wide screen the enemy stands in the middle, and the commands climb the right edge.
      const beside =
        target === targets.foe
          ? box.left - from.left > BESIDE
          : target === targets.roster && from.width > from.height
      const x = beside ? box.left : box.left + box.width / 2
      const roof = target === targets.foe ? (gauge?.getBoundingClientRect().bottom ?? 0) : 0
      const y = beside
        ? box.top + box.height / 2
        : Math.max(box.top, roof + (coach?.offsetHeight ?? 0) + GAP)
      coach?.setAttribute('data-side', beside ? 'left' : 'above')
      coach?.style.setProperty('--x', `${x - from.left}px`)
      coach?.style.setProperty('--y', `${y - from.top}px`)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [target])
  return (
    <div className="hi-coach" ref={ref}>
      <Bubble {...bubble} />
    </div>
  )
}
