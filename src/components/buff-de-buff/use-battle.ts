import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef
} from 'react'
import { sendEvent } from '#/lib/analytics'
import { enemySound, weaponSound } from '#/lib/buff-de-buff/attack-style'
import { type BattleSession, battleSession, planBattle } from '#/lib/buff-de-buff/battle-session'
import { type Result, simulate } from '#/lib/buff-de-buff/engine'
import { opening, playBattle } from '#/lib/buff-de-buff/playback'
import type { SavedGame } from '#/lib/buff-de-buff/save'
import { muteSound, playEnd, playEvent, wakeSound } from '#/lib/buff-de-buff/sound'
import type { Stage } from '#/lib/buff-de-buff/stages'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import { readLook } from '#/lib/buff-de-buff/unit-art'
import { useBattleScene } from './use-battle-scene'

/** A battle on a 出撃. It keeps its own record and decides what comes next. */
export type TrekBattle = {
  /** Losses the party can still take. The last one leaves it below zero. */
  lights: number
  /** What to press once this battle is over. It is fought only once: even a loss leads on. */
  command?: string
  arrange: (order: string[]) => void
  /** Called before the playback starts, so that walking out of a lost battle still costs a light. */
  settle: (result: Result) => void
  /** Called once the screen may give the result away. */
  reveal: () => void
  next: () => void
}

export type BattleProps = SavedGame & {
  stage: Stage
  initial: string[]
  leave: () => void
  go: (stage: Stage) => void
  trek?: TrekBattle
}

function useBattleView({ battle, pick }: Stage, state: BattleSession) {
  const { round, order } = state
  // The planned line stays mounted for the entire fight. Only the finished
  // battle can reveal the deciding turn. A rematch reuses the same forecast.
  const forecast = useMemo(() => battleTimeline(battle, order), [battle, order])
  const { units } = forecast
  const result = state.phase === 'done' ? state.result : undefined
  const last = state.phase === 'plan' ? state.last : undefined
  const timeline = useMemo(() => {
    if (result) return battleTimeline(battle, order, result)
    return last ? battleTimeline(battle, order, last, true) : forecast
  }, [battle, order, result, last, forecast])
  const turns = timeline.rounds[round]
  const cards = useMemo(() => lineupCards(turns, pick), [turns, pick])
  const frame = state.phase === 'play' ? state.frame : undefined
  const hud = frame?.hud ?? result?.log.at(-1)?.after ?? opening(battle)
  const active = frame && turns[(frame.turn - 1) % order.length]?.[frame.actor]
  return { units, timeline, cards, hud, active }
}

export function useBattle(
  { stage, initial, save, update, trek }: BattleProps,
  onResult: () => void
) {
  const { battle } = stage
  const [state, dispatch] = useReducer(battleSession, initial, planBattle)
  const { phase, order } = state
  const { units, timeline, cards, hud, active } = useBattleView(stage, state)

  // Replays of a cleared stage would hide where new players stop.
  const enter = useEffectEvent(() => {
    if (!trek && save.best[stage.id] === undefined)
      sendEvent('level_start', { level_name: stage.id })
  })
  useEffect(() => enter(), [])

  // The render loop and playback callbacks follow the live settings, even mid-turn.
  const speed = useRef({ value: save.speed })
  const sound = useRef(save.sound)
  useLayoutEffect(() => {
    speed.current.value = save.speed
    sound.current = save.sound
  }, [save.speed, save.sound])
  const { scene, mode, refs } = useBattleScene(stage, units, speed)
  const playback = useRef<ReturnType<typeof playBattle> | null>(null)
  useEffect(
    () => () => {
      playback.current?.cancel()
      muteSound()
    },
    []
  )

  const resetScene = useCallback(() => {
    void scene?.setFoe(battle.forms[0].art)
    scene?.reset()
  }, [scene, battle])

  const change = useCallback(
    (next: string[]) => {
      if (playback.current || phase === 'play') return
      if (phase === 'done') resetScene()
      dispatch({ type: 'edit', order: next })
      if (trek) trek.arrange(next)
      else update({ stage: stage.id, order: next })
    },
    [phase, resetScene, stage.id, update, trek]
  )

  /** Back to the plan with the same order. It would only lose again, so no fight starts by itself. */
  function restart() {
    if (phase !== 'done') return
    resetScene()
    dispatch({ type: 'restart' })
  }

  function fight() {
    if (!order.length || mode === 'loading' || playback.current) return
    if (sound.current) wakeSound()
    const result = simulate(
      battle,
      units,
      true,
      units.map((unit) => unit.name)
    )
    const best = save.best[stage.id]
    trek?.settle(result)

    playback.current = playBattle(battle, result, {
      scene,
      speed: speed.current,
      display(frame) {
        dispatch({ type: 'display', frame })
      },
      cue(event, chain, { actor, turn, hud }) {
        if (!sound.current) return
        const attack =
          actor === 'ally'
            ? weaponSound(readLook(units[(turn - 1) % units.length].look).gear)
            : enemySound(battle.forms[hud.form].art)
        playEvent(event, speed.current.value, chain, attack)
      },
      record() {
        if (!trek) update({ stage: stage.id, turns: result.turns })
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
        dispatch({ type: 'finish', result, previousBest: best })
        if (trek) trek.reveal()
        else if (best === undefined)
          sendEvent('level_end', { level_name: stage.id, success: result.won })
        onResult()
      }
    })
  }

  // HP and status updates within one action don't affect the lineup.
  const { round } = state
  const lineup = useMemo(
    () => ({
      phase,
      round,
      order,
      mode,
      cards,
      active,
      skip: () => playback.current?.skip(),
      setRound: (round: number) => dispatch({ type: 'round', round })
    }),
    [phase, round, order, mode, cards, active]
  )

  return { state, hud, refs, timeline, lineup, change, restart, fight }
}

export type LineupModel = ReturnType<typeof useBattle>['lineup']
