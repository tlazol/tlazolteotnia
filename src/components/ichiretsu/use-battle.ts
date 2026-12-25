import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type Attempt, attempt } from '#/lib/ichiretsu/comparison'
import { type Result, simulate } from '#/lib/ichiretsu/engine'
import { type Frame, opening, playBattle } from '#/lib/ichiretsu/playback'
import type { Save } from '#/lib/ichiretsu/save'
import { muteSound, playEnd, playEvent, wakeSound } from '#/lib/ichiretsu/sound'
import type { Stage } from '#/lib/ichiretsu/stages'
import { battleTimeline, lineupCards } from '#/lib/ichiretsu/timeline'
import { getUnit } from '#/lib/ichiretsu/units'
import { useBattleScene } from './use-battle-scene'

type BattleState =
  | { phase: 'plan'; round: number; previous?: Attempt }
  | { phase: 'play'; round: number; frame: Frame }
  | {
      phase: 'done'
      round: number
      result: Result
      record: boolean
      current: Attempt
      previous?: Attempt
    }

export type BattleProps = {
  stage: Stage
  initial: string[]
  save: Save
  update: (change: Partial<Save>) => void
  leave: () => void
  go: (stage: Stage) => void
}

export function useBattle({ stage, initial, save, update }: BattleProps, onResult: () => void) {
  const [order, setOrder] = useState(initial)
  const [state, setState] = useState<BattleState>({ phase: 'plan', round: 0 })
  // The render loop and playback callbacks follow the live settings, even mid-turn.
  const speed = useRef({ value: save.speed })
  const sound = useRef(save.sound)
  useLayoutEffect(() => {
    speed.current.value = save.speed
    sound.current = save.sound
  }, [save.speed, save.sound])
  const { scene, mode, refs } = useBattleScene(stage, order, speed)
  const playback = useRef<ReturnType<typeof playBattle> | null>(null)
  useEffect(
    () => () => {
      playback.current?.cancel()
      muteSound()
    },
    []
  )

  const { battle } = stage
  const { phase, round } = state
  // Editing several cards must not turn an unplayed order into the previous attempt.
  const last = phase === 'done' ? state.current : phase === 'plan' ? state.previous : undefined
  const change = useCallback(
    (next: string[]) => {
      if (playback.current || phase === 'play') return
      if (phase === 'done') {
        void scene?.setFoe(battle.forms[0].art)
        scene?.reset()
        setState({ phase: 'plan', round, previous: last })
      }
      setOrder(next)
      update({ orders: { ...save.orders, [stage.id]: next } })
    },
    [phase, round, scene, battle, save.orders, stage.id, update, last]
  )

  function fight() {
    if (!order.length || mode === 'loading' || playback.current) return
    if (sound.current) wakeSound()
    const units = order.map(getUnit)
    const result = simulate(
      battle,
      units,
      true,
      units.map((unit) => unit.name)
    )
    const best = save.best[stage.id]
    const improved = result.won && (!best || result.turns < best)
    const roundOf = (turn: number) => Math.floor((turn - 1) / order.length)

    playback.current = playBattle(battle, result, {
      scene,
      speed: speed.current,
      display(frame) {
        setState({ phase: 'play', round: roundOf(frame.turn), frame })
      },
      cue(event, chain) {
        if (sound.current) playEvent(event, speed.current.value, chain)
      },
      record() {
        if (improved) update({ best: { ...save.best, [stage.id]: result.turns } })
      },
      cheer(skipped) {
        if (!sound.current) return
        if (skipped) {
          muteSound()
          wakeSound()
        }
        playEnd(result.won, speed.current.value)
      },
      done() {
        playback.current = null
        setState({
          phase: 'done',
          round: roundOf(result.turns),
          result,
          current: attempt(battle, order, result),
          previous: last,
          record: improved && !!best
        })
        onResult()
      }
    })
  }

  function setRound(round: number) {
    setState((current) => (current.phase === 'play' ? current : { ...current, round }))
  }

  // Keep the complete forecast during playback. Showing the actual log early
  // would reveal which turn wins or loses the battle.
  const result = state.phase === 'done' ? state.result : undefined
  const timeline = useMemo(() => battleTimeline(battle, order, result), [battle, order, result])
  const turns = timeline.rounds[round]
  const cards = useMemo(() => lineupCards(turns, stage.pick), [turns, stage.pick])
  const frame = state.phase === 'play' ? state.frame : undefined
  const hud = frame?.hud ?? result?.log.at(-1)?.after ?? opening(battle)
  const turn = frame && turns[(frame.turn - 1) % order.length]
  const active = frame && turn?.[frame.actor]

  return {
    state,
    order,
    hud,
    mode,
    refs,
    timeline,
    cards,
    active,
    change,
    fight,
    skip: () => playback.current?.skip(),
    setRound
  }
}

export type BattleModel = ReturnType<typeof useBattle>
