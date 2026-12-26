import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { holdsBattle, nextStep, type TutorialStep } from '#/lib/ichiretsu/tutorial'

type StepId = TutorialStep['id']

/** Repeats on every visit until the stage is cleared. */
export function useTutorial(stage: string, cleared: boolean, order: string[]) {
  const [done, setDone] = useState<ReadonlySet<StepId>>(new Set())
  const finish = useCallback(
    (id: StepId) => setDone((before) => (before.has(id) ? before : new Set(before).add(id))),
    []
  )
  return {
    step: cleared ? undefined : nextStep(stage, done, order),
    held: !cleared && holdsBattle(stage, order),
    finish
  }
}

type BubbleProps = { text: string; close?: () => void }

export function Bubble({ text, close }: BubbleProps) {
  return (
    <div className="hi-bubble">
      <p role="status">{text}</p>
      {close && (
        <button type="button" onClick={close}>
          OK
        </button>
      )}
    </div>
  )
}

const targets = {
  // The middle of the party. The line itself is wider than its cards on a large screen.
  intro: '[data-slot]:nth-child(2) .hi-card',
  goal: '.hi-card.is-foe',
  move: '[data-unit="warrior"]',
  fight: '[data-unit="warrior"]',
  charge: '[data-unit="mentor"]',
  boost: '[data-unit="priest"]',
  unit: '[data-slot] .hi-card',
  enemy: '.hi-card.is-foe',
  foe: '.hi-field__enemy button',
  roster: '.hi-reserves',
  round: '.hi-rounds button:last-child'
}
/** How much room a bubble needs to stand beside its control instead of above it. */
const BESIDE = 340
/** Above the enemy it covers part of the picture rather than the HP it talks about. */
const GAP = 26

/** A bubble beside a control on the battle screen. CSS keeps it inside the screen.
 * It shakes each time `nudges` goes up. */
export function Coach({
  spot,
  nudges,
  ...bubble
}: BubbleProps & { spot: keyof typeof targets; nudges: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [before] = useState(nudges)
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
      const middle = box.top + box.height / 2
      const above = Math.max(box.top, roof + (coach?.offsetHeight ?? 0) + GAP)
      // On a small phone a long text would hide the whole enemy, so it goes under its feet.
      const side = beside ? 'left' : above > middle ? 'below' : 'above'
      const y = { left: middle, above, below: box.bottom }[side]
      coach?.setAttribute('data-side', side)
      coach?.style.setProperty('--x', `${x - from.left}px`)
      coach?.style.setProperty('--y', `${y - from.top}px`)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [target])
  return (
    <div className="hi-coach" ref={ref} data-nudged={nudges > before || undefined}>
      <Bubble key={nudges} {...bubble} />
    </div>
  )
}
