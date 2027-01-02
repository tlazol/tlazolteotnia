import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from 'react'
import { sendEvent } from '#/lib/analytics'
import { enemySound, weaponSound } from '#/lib/buff-de-buff/attack-style'
import { type BattleSession, battleSession, planRound } from '#/lib/buff-de-buff/battle-session'
import { type Result, type Skill, simulate } from '#/lib/buff-de-buff/engine'
import { inspire } from '#/lib/buff-de-buff/growth'
import { opening, playBattle } from '#/lib/buff-de-buff/playback'
import type { SavedGame } from '#/lib/buff-de-buff/save'
import { muteSound, playEnd, playEvent, wakeSound } from '#/lib/buff-de-buff/sound'
import type { Stage } from '#/lib/buff-de-buff/stages'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import type { Trek } from '#/lib/buff-de-buff/trek'
import { readLook } from '#/lib/buff-de-buff/unit-art'
import { getUnit } from '#/lib/buff-de-buff/units'
import { useBattleScene } from './use-battle-scene'

/** A battle on a 出撃. It keeps its own record and decides what comes next.
 * It also pauses after every round, for a new order. */
export type TrekBattle = {
  /** The run as it was when the battle began. */
  run: Trek
  /** The orders of the rounds fought before the player walked out. */
  past: string[][]
  /** What a victory brings that leaves this much HP. */
  spoils: (hp: number) => ReactNode[]
  /** What to press once this battle is over. It is fought only once. */
  command?: string
  arrange: (order: string[]) => void
  /** Who acts in the round ahead. Some of them may have a flash of insight as they do. */
  line: () => readonly Skill[]
  /** Called before the playback starts, so that walking out does not undo the round. Returns who had
   * a flash of insight in it. */
  keep: (result: Result) => string[]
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
  const { past, round, order } = state
  // The planned line stays mounted for the entire fight. Only the finished
  // battle can reveal the deciding turn. A rematch reuses the same forecast.
  const forecast = useMemo(
    () => battleTimeline(battle, order, undefined, false, past),
    [battle, order, past]
  )
  const { units, actors, standing } = forecast
  const result = state.phase === 'done' ? state.result : undefined
  const last = state.phase === 'plan' ? state.last : undefined
  const timeline = useMemo(() => {
    if (result) return battleTimeline(battle, order, result, false, past)
    return last ? battleTimeline(battle, order, last, true) : forecast
  }, [battle, order, past, result, last, forecast])
  const turns = timeline.rounds[round]
  const cards = useMemo(() => lineupCards(turns, pick), [turns, pick])
  const frame = state.phase === 'play' ? state.frame : undefined
  const hud = frame?.hud ?? result?.log.at(-1)?.after ?? standing ?? opening(battle)
  const active = frame && turns.find(({ ally }) => ally.turn === frame.turn)?.[frame.actor]
  return { units, actors, timeline, cards, hud, active }
}

/** Whoever has had a flash of insight takes their own place on the stage. */
function useInsights(stage: Stage) {
  const [ids, setIds] = useState<string[]>([])
  const current = useMemo(
    () =>
      ids.length
        ? { ...stage, pool: inspire(stage.pool, ids), first: inspire(stage.first, ids) }
        : stage,
    [stage, ids]
  )
  return {
    current,
    remember: useCallback((more: string[]) => setIds((known) => [...known, ...more]), []),
    /** An order from before may still tell them by their old ids. */
    now: useCallback((order: string[]) => inspire(order, ids), [ids])
  }
}

export function useBattle(
  { stage, initial, save, update, trek }: BattleProps,
  onResult: () => void
) {
  const { battle } = stage
  const { current, remember, now } = useInsights(stage)
  const [state, dispatch] = useReducer(battleSession, initial, (order) =>
    planRound(trek?.past ?? [], order)
  )
  const { phase, past, order } = state
  const { units, actors, timeline, cards, hud, active } = useBattleView(stage, state)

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
  const { scene, mode, refs } = useBattleScene(stage, hud.form, units, speed)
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
    (wanted: string[]) => {
      if (playback.current || phase === 'play') return
      const next = now(wanted)
      if (phase === 'done') resetScene()
      dispatch({ type: 'edit', order: next })
      if (trek) trek.arrange(next)
      else update({ stage: stage.id, order: next })
    },
    [phase, resetScene, stage.id, update, trek, now]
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
    const earlier = past.map((line) => line.map(getUnit))
    const result = simulate(battle, trek?.line() ?? units, true, earlier)
    const inspired = trek?.keep(result) ?? []
    const best = save.best[stage.id]
    const held = earlier.flat().length
    const pausing = result.end === 'paused'

    playback.current = playBattle(battle, result, {
      scene,
      speed: speed.current,
      held,
      display(frame) {
        dispatch({ type: 'display', frame })
      },
      cue(event, chain, { actor, turn, hud }) {
        // The cards then tell what comes of it.
        if (event.type === 'spark') dispatch({ type: 'inspire', ids: [actors[turn - 1].id] })
        if (!sound.current) return
        const attack =
          actor === 'ally'
            ? weaponSound(readLook(actors[turn - 1].look).gear)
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
        // A skip passes over them.
        dispatch({ type: 'inspire', ids: inspired })
        remember(inspired)
        if (pausing) {
          dispatch({ type: 'pause' })
          return
        }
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
      past,
      round,
      order,
      mode,
      cards,
      active,
      skip: () => playback.current?.skip(),
      setRound: (round: number) => dispatch({ type: 'round', round })
    }),
    [phase, past, round, order, mode, cards, active]
  )

  return { state, hud, refs, stage: current, timeline, lineup, change, restart, fight }
}

export type LineupModel = ReturnType<typeof useBattle>['lineup']
