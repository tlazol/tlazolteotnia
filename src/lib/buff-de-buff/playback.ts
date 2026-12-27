import { type Battle, type BattleEvent, type Result, type Snapshot, US } from './engine.ts'
import type { BattleScene, Speed } from './scene.client.ts'

export type Hud = Pick<Snapshot, 'hp' | 'statuses' | 'form'>
export type Frame = { hud: Hud; turn: number; actor: 'ally' | 'foe' | 'final' }

export function opening(battle: Battle): Hud {
  const [form] = battle.forms
  return {
    hp: [battle.hp - (battle.hurt ?? 0), form.hp],
    statuses: [{ ...battle.start }, { ...form.start }],
    form: 0
  }
}

function acting(actor: Frame['actor'], event: BattleEvent): Frame['actor'] {
  if (event.type !== 'act') return actor
  if (event.team === US) return 'ally'
  return event.final ? 'final' : 'foe'
}

// At contact, the log already knows which effects were consumed. Use the
// complete end-of-turn snapshot only after the last event has landed.
function contact(battle: Battle, frame: Frame, event: BattleEvent): Frame {
  const { statuses } = event
  let { form, hp } = frame.hud
  if (event.type === 'form') {
    form = event.form
    hp = [hp[US], battle.forms[form].hp]
  } else if ('hp' in event) {
    hp = [...hp]
    hp[event.team] = event.hp
  }
  return { turn: frame.turn, actor: acting(frame.actor, event), hud: { form, hp, statuses } }
}

type Scene = Pick<
  BattleScene,
  'setFoe' | 'reset' | 'begin' | 'newRound' | 'startTurn' | 'show' | 'endTurn' | 'finish'
>
type Playback = {
  scene: Scene | null
  speed: Speed
  display: (frame: Frame) => void
  /** The log also holds the rounds before a pause. Only what follows these turns is played. */
  held?: number
  /** Stop here for the next order, with the battle still undecided. */
  until?: number
  /** `before` is what the screen shows until this event lands. */
  cue: (event: BattleEvent, chain: number, before: Frame) => void
  record: () => void
  cheer: (skipped: boolean) => void
  done: () => void
}

/** One logged fight. Skip can interrupt a hit, a form change or even the ending.
 * Disposing the screen cancels all callbacks, including contacts still in flight. */
export function playBattle(battle: Battle, result: Result, playback: Playback) {
  const { scene, speed, held = 0, display, cue, record, cheer, done } = playback
  const { log, won } = result
  const turns = playback.until ?? result.turns
  const pausing = turns < result.turns
  const last = log[turns - 1]
  if (!last) throw new Error('Playback requires a non-empty battle log')
  const { after: finalHud, events: finalEvents } = last
  const artOf = (form: number) => battle.forms[form].art
  let state: 'playing' | 'finishing' | 'skipping' | 'closed' = 'playing'
  let cheered = false
  let resume: (() => void) | undefined

  // The WebGL clock releases interrupted animations on reset. With no renderer,
  // release the equivalent wait immediately on skip or navigation.
  function waitForNextEvent() {
    return new Promise<void>((resolve) => {
      const next = () => {
        clearTimeout(timer)
        resume = undefined
        resolve()
      }
      const timer = setTimeout(next, 120 / speed.value)
      resume = next
    })
  }

  async function finish(skipped: boolean) {
    const first = state === 'playing'
    if (!first && !(skipped && state === 'finishing')) return
    const ending = skipped ? 'skipping' : 'finishing'
    state = ending
    if (skipped) {
      resume?.()
      scene?.reset()
      // The last form can still be loading. Highlight the last actual action
      // while we wait, regardless of which card was active at the skip.
      const actor = finalEvents.reduce<Frame['actor']>(acting, 'ally')
      display({ turn: turns, actor, hud: finalHud })
    }
    if (pausing) {
      // Everyone is ready again. A skip may still have to load the form it ends on.
      if (scene) {
        scene.newRound()
        await scene.setFoe(artOf(finalHud.form))
      }
      if (state !== ending) return
      state = 'closed'
      done()
      return
    }
    if (first && won) record()

    const land = () => {
      if (state !== ending || cheered) return
      cheered = true
      cheer(skipped)
    }
    if (scene) {
      void scene.setFoe(artOf(finalHud.form))
      await scene.finish(won, skipped, land)
    } else land()
    if (state !== ending) return
    state = 'closed'
    done()
  }

  async function play() {
    let hud = held ? log[held - 1].after : opening(battle)
    void scene?.setFoe(artOf(hud.form))
    scene?.reset()
    scene?.begin(battle, hud.form)
    for (let i = held; i < turns; i++) {
      const { slot, events, after } = log[i]
      if (state !== 'playing') return
      let frame: Frame = { hud, turn: i + 1, actor: 'ally' }
      display(frame)
      if (slot === 0 && i) scene?.newRound()
      scene?.startTurn(won && i === result.turns - 1)

      let chain = 0
      for (const [j, event] of events.entries()) {
        if (state !== 'playing') return
        const land = () => {
          if (state !== 'playing') return
          if (event.type === 'act') chain = 0
          cue(event, chain, frame)
          if (event.type === 'hit') chain++
          frame = contact(battle, frame, event)
          display(frame)
        }
        if (scene) await scene.show(event, artOf, land, events[j + 1])
        else {
          land()
          await waitForNextEvent()
        }
      }
      if (state !== 'playing') return
      hud = after
      display({ ...frame, hud })
      await scene?.endTurn(slot, after)
    }
    await finish(false)
  }

  void play()
  return {
    skip: () => finish(true),
    cancel() {
      state = 'closed'
      resume?.()
    }
  }
}
