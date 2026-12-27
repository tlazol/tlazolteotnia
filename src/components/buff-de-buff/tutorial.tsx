import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { holdsBattle, nextStep, type TutorialStep } from '#/lib/buff-de-buff/tutorial'
import { Icon } from './icon'
import { Sprite } from './sprite'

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
    <div className="bdb-bubble">
      <p role="status">
        {/* Every other part stood between two marks. */}
        {text.split('**').map((part, i) => (i % 2 ? <strong key={part}>{part}</strong> : part))}
      </p>
      {close && (
        <button type="button" onClick={close}>
          OK
        </button>
      )}
    </div>
  )
}

/** Runs before every frame. The scene places the enemy with a transform, which no observer
 * reports. */
function useFollow<T extends HTMLElement>(place: (follower: T, screen: Element) => void) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const follower = ref.current
    const screen = follower?.offsetParent
    if (!follower || !screen) return
    let frame = 0
    function follow() {
      frame = requestAnimationFrame(follow)
      if (follower && screen) place(follower, screen)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [place])
  return ref
}

const targets = {
  // The middle of the party. The line itself is wider than its cards on a large screen.
  intro: '[data-slot]:nth-child(2) .bdb-card',
  goal: '.bdb-card.is-foe',
  move: '[data-unit="warrior"]',
  effects: '[data-unit="warrior"]',
  fight: '[data-unit="warrior"]',
  charge: '[data-unit="mentor"]',
  boost: '[data-unit="priest"]',
  unit: '[data-slot] .bdb-card',
  enemy: '.bdb-card.is-foe',
  shield: '[data-unit="shieldbearer"]',
  foe: '.bdb-field__enemy button',
  hint: '.bdb-hint',
  // Whichever comes first. Only two allies on 1-5 are not among them, so held upright it is always in
  // the first row, where the bubble hides no card.
  poison: '[data-unit="poisoner"], [data-unit="snaker"], [data-unit="pharmacist"]',
  roster: '.bdb-reserves',
  round: '.bdb-rounds button:last-child'
}
type Spot = keyof typeof targets
/** How much room a bubble needs to stand beside its control instead of above it. */
const BESIDE = 340
/** Above the enemy it covers part of the picture rather than the HP it talks about. */
const GAP = 26
/** How close to the bottom of the screen a bubble may come. */
const EDGE = 10
/** `--reach` of the stylesheet. */
const REACH = 18
/** `--lean` of the stylesheet. */
const LEAN = 0.2

/** A bubble beside a control on the battle screen. CSS keeps it inside the screen.
 * It shakes each time `nudges` goes up. */
export function Coach({ spot, nudges, ...bubble }: BubbleProps & { spot: Spot; nudges: number }) {
  const [before] = useState(nudges)
  const place = useCallback(
    (coach: HTMLDivElement, screen: Element) => {
      const from = screen.getBoundingClientRect()
      const wide = from.width > from.height
      // Held upright, a bubble over the main command would hide the cards.
      const go = spot === 'fight' && wide
      const control = screen.querySelector(go ? '.bdb-go' : targets[spot])
      const visible = control?.checkVisibility({ visibilityProperty: true })
      coach.style.setProperty('visibility', visible ? 'visible' : 'hidden')
      if (!control || !visible) return
      const box = control.getBoundingClientRect()
      // On a wide screen the enemy stands in the middle, and the commands climb the right edge.
      const beside =
        go || (spot === 'foe' ? box.left - from.left > BESIDE : spot === 'roster' && wide)
      const x = beside ? box.left : box.left + box.width / 2
      const gauge = spot === 'foe' && screen.querySelector('.bdb-gauge.is-foe')
      const roof = gauge ? gauge.getBoundingClientRect().bottom : 0
      const middle = box.top + box.height / 2
      const above = Math.max(box.top, roof + coach.offsetHeight + GAP)
      // Held upright, the cards wrap. Over the second row a bubble would hide where an ally can go.
      const row = screen.querySelector('[data-slot] .bdb-card')?.getBoundingClientRect()
      const wrapped = spot === 'shield' && !!row && row.bottom <= box.top
      // On a small phone a long text would hide the whole enemy, so it goes under its feet.
      const side = beside ? 'left' : above > middle || wrapped ? 'below' : 'above'
      const left = Math.min(middle, from.bottom - EDGE - coach.offsetHeight / 2)
      // The box of a card includes the statuses under it.
      const foot = control.querySelector('.bdb-card__face')?.getBoundingClientRect().bottom
      const below = Math.min(foot ?? box.bottom, from.bottom - coach.offsetHeight - REACH)
      const y = { left, above, below }[side]
      coach.setAttribute('data-side', side)
      coach.style.setProperty('--x', `${x - from.left}px`)
      coach.style.setProperty('--y', `${y - from.top}px`)
      coach.style.setProperty('--drop', `${middle - left}px`)
      coach.style.setProperty('--corner', `${(coach.offsetHeight / 2) * LEAN}px`)
    },
    [spot]
  )
  const ref = useFollow(place)
  return (
    <div className="bdb-coach" ref={ref} data-nudged={nudges > before || undefined}>
      <Bubble key={nudges} {...bubble} />
    </div>
  )
}

/** What stays lit on 1-1. */
const lights: Partial<Record<Spot, string>> = {
  intro: '[data-slot] .bdb-card',
  goal: '.bdb-card.is-foe',
  move: '[data-slot] .bdb-card',
  // Side by side: the warrior has the buff, and the enemy the debuff.
  effects: '[data-unit="warrior"], .bdb-card.is-foe',
  fight: '.bdb-go'
}
export const hasLight = (spot: Spot) => spot in lights

/** Room over and under the lit controls. The next card stands right beside them. */
const MARGIN = 6

/** Everything but what the bubble talks about goes dark and loses its color, and a hand shows what
 * to do there. The dark lets every tap through. */
export function Spotlight({ spot, drag }: { spot: Spot; drag?: [from: string, onto: string] }) {
  const [from, onto] = drag ?? []
  const place = useCallback(
    (spotlight: HTMLDivElement, screen: Element) => {
      const origin = screen.getBoundingClientRect()
      const boxes = Array.from(screen.querySelectorAll(lights[spot] ?? ''), (control) => {
        const box = control.getBoundingClientRect()
        // A card stands on its box and leans out of it. A command leans about its middle.
        const face = control.querySelector('.bdb-card__face')?.getBoundingClientRect()
        const foot = face ? face.bottom : (box.top + box.bottom) / 2
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, foot }
      })
      if (!boxes.length) return
      const top = Math.min(...boxes.map((box) => box.top)) - MARGIN
      const bottom = Math.max(...boxes.map((box) => box.bottom)) + MARGIN
      const left = Math.min(...boxes.map((box) => box.left))
      const right = Math.max(...boxes.map((box) => box.right))
      const corner = (x: number, y: number) =>
        `${x + (boxes[0].foot - y) * LEAN - origin.left}px ${y - origin.top}px`
      const first = corner(left, top)
      spotlight.style.setProperty(
        '--hole',
        [first, corner(right, top), corner(right, bottom), corner(left, bottom), first].join()
      )

      const center = (id?: string) =>
        screen.querySelector(`[data-unit="${id}"] .bdb-card__face`)?.getBoundingClientRect()
      const [start, end] = [center(from), center(onto)]
      if (!start || !end) return
      spotlight.style.setProperty('--x', `${start.left + start.width / 2 - origin.left}px`)
      spotlight.style.setProperty('--y', `${start.top + start.height / 2 - origin.top}px`)
      spotlight.style.setProperty('--away', `${end.left - start.left}px`)
    },
    [spot, from, onto]
  )
  const ref = useFollow(place)
  return (
    <div className="bdb-spotlight" ref={ref} aria-hidden="true">
      <i />
      {from && (
        <span key={`${from} ${onto}`} className="bdb-hand">
          <Sprite id={from} />
          <Icon name="hand" />
        </span>
      )}
    </div>
  )
}
