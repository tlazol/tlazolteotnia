import { createClientOnlyFn } from '@tanstack/react-start'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import { type Result, simulate } from '#/lib/ichiretsu/engine'
import { type Frame, opening, playBattle } from '#/lib/ichiretsu/playback'
import type { Save } from '#/lib/ichiretsu/save'
import type { BattleScene } from '#/lib/ichiretsu/scene.client'
import { muteSound, playEnd, playEvent, wakeSound } from '#/lib/ichiretsu/sound'
import type { Stage } from '#/lib/ichiretsu/stages'
import { battleTimeline, lineupCards } from '#/lib/ichiretsu/timeline'
import { getUnit } from '#/lib/ichiretsu/units'

const loadScene = createClientOnlyFn(() => import('#/lib/ichiretsu/scene.client'))

function useBattleScene(stage: Stage, order: string[], save: Save) {
  const screen = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fx = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const foeHud = useRef<HTMLDivElement>(null)
  const partyHud = useRef<HTMLDivElement>(null)
  const foeTarget = useRef<HTMLButtonElement>(null)
  const scene = useRef<BattleScene | null>(null)
  const [mode, setMode] = useState<'loading' | 'webgl' | 'fallback'>('loading')

  // Playback and the render loop read the same live settings between events.
  const speed = useRef({ value: save.speed })
  const sound = useRef(save.sound)
  useLayoutEffect(() => {
    speed.current.value = save.speed
    sound.current = save.sound
  }, [save.speed, save.sound])

  // The player can reorder the line while the renderer is still downloading.
  const latestLine = useEffectEvent(() => order.map(getUnit))
  useEffect(() => {
    let gone = false
    void loadScene()
      .then(({ createBattleScene }) => {
        if (gone) return
        if (
          !screen.current ||
          !canvas.current ||
          !fx.current ||
          !overlay.current ||
          !foeHud.current ||
          !partyHud.current ||
          !foeTarget.current
        ) {
          setMode('fallback')
          return
        }
        const view = createBattleScene(
          {
            screen: screen.current,
            canvas: canvas.current,
            fx: fx.current,
            overlay: overlay.current,
            foeHud: foeHud.current,
            partyHud: partyHud.current,
            foeTarget: foeTarget.current
          },
          speed.current
        )
        scene.current = view
        view.setTheme(stage.chapter)
        void view.setFoe(stage.battle.forms[0].art)
        view.preload(stage.battle.forms.map((form) => form.art))
        view.setLine(latestLine())
        setMode('webgl')
      })
      .catch(() => {
        if (gone) return
        scene.current?.dispose()
        scene.current = null
        setMode('fallback')
      })
    return () => {
      gone = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [stage])

  useEffect(() => {
    scene.current?.setLine(order.map(getUnit))
  }, [order])

  return {
    scene,
    speed,
    sound,
    mode,
    refs: { screen, canvas, fx, overlay, foeHud, partyHud, foeTarget }
  }
}

export type FieldRefs = ReturnType<typeof useBattleScene>['refs']

type BattleState =
  | { phase: 'plan'; round: number }
  | { phase: 'play'; round: number; frame: Frame }
  | { phase: 'done'; round: number; result: Result; record: boolean }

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
  const { scene, speed, sound, mode, refs } = useBattleScene(stage, order, save)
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
  const change = useCallback(
    (next: string[]) => {
      if (phase === 'play') return
      if (phase === 'done') {
        void scene.current?.setFoe(battle.forms[0].art)
        scene.current?.reset()
        setState({ phase: 'plan', round })
      }
      setOrder(next)
      update({ orders: { ...save.orders, [stage.id]: next } })
    },
    [phase, round, scene, battle, save.orders, stage.id, update]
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
      scene: scene.current,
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
          record: improved && !!best
        })
        onResult()
      }
    })
  }

  function setRound(round: number) {
    if (state.phase !== 'play') setState({ ...state, round })
  }

  const hud =
    state.phase === 'play'
      ? state.frame.hud
      : state.phase === 'done'
        ? state.result.log[state.result.turns - 1].after
        : opening(battle)

  // Keep the complete forecast during playback. Showing the actual log early
  // would reveal which turn wins or loses the battle.
  const result = state.phase === 'done' ? state.result : undefined
  const timeline = useMemo(() => battleTimeline(battle, order, result), [battle, order, result])
  const turns = timeline.rounds[round]
  const cards = useMemo(() => lineupCards(turns, stage.pick), [turns, stage.pick])
  const frame = state.phase === 'play' ? state.frame : undefined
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
