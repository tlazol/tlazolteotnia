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

const spots = {
  foe: { target: '.hi-field__enemy button', side: 'left' },
  unit: { target: '[data-slot] .hi-card', side: 'above' },
  move: { target: '.hi-line', side: 'above' },
  roster: { target: '.hi-reserves', side: 'above' }
} as const

/** A bubble beside a control on the battle screen. CSS keeps it inside the screen. */
export function Coach({ spot, ...bubble }: BubbleProps & { spot: keyof typeof spots }) {
  const ref = useRef<HTMLDivElement>(null)
  const { target, side } = spots[spot]
  useLayoutEffect(() => {
    const coach = ref.current
    const screen = coach?.offsetParent
    if (!coach || !screen) return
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
      const x = side === 'left' ? box.left : box.left + box.width / 2
      const y = side === 'left' ? box.top + box.height / 2 : box.top
      coach?.style.setProperty('--x', `${x - from.left}px`)
      coach?.style.setProperty('--y', `${y - from.top}px`)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [target, side])
  return (
    <div className="hi-coach" data-side={side} ref={ref}>
      <Bubble {...bubble} />
    </div>
  )
}
