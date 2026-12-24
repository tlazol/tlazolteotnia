import { type Battle, type BattleEvent, type Result, type Snapshot, US } from './engine.ts'
import type { BattleScene } from './scene.client.ts'

export type Hud = Pick<Snapshot, 'hp' | 'statuses' | 'form'>
export type Frame = { hud: Hud; turn: number; actor: 'ally' | 'foe' | 'final' }

export function opening(battle: Battle): Hud {
  const [form] = battle.forms
  return { hp: [battle.hp, form.hp], statuses: [{ ...battle.start }, { ...form.start }], form: 0 }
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
  speed: { value: number }
  display: (frame: Frame) => void
  cue: (event: BattleEvent, chain: number) => void
  record: () => void
  cheer: (skipped: boolean) => void
  done: () => void
}

/** One logged fight. Skip can interrupt a hit, a form change or even the ending.
 * Disposing the screen cancels all callbacks, including contacts still in flight. */
export function playBattle(battle: Battle, result: Result, playback: Playback) {
  const { scene, speed, display, cue, record, cheer, done } = playback
  const { log, won, turns } = result
  const last = log.at(-1)
  if (!last) throw new Error('Playback requires a non-empty battle log')
  const { after: finalHud, events: finalEvents } = last
  const artOf = (form: number) => battle.forms[form].art
  let state: 'playing' | 'finishing' | 'skipping' | 'closed' = 'playing'
  let cheered = false
  let frame: Frame = { hud: opening(battle), turn: 1, actor: 'ally' }

  async function finish(skipped: boolean) {
    const first = state === 'playing'
    if (!first && !(skipped && state === 'finishing')) return
    const ending = skipped ? 'skipping' : 'finishing'
    state = ending
    if (skipped) {
      scene?.reset()
      // The last form can still be loading. Highlight the last actual action
      // while we wait, regardless of which card was active at the skip.
      const actor = finalEvents.reduce<Frame['actor']>(acting, 'ally')
      display({ turn: turns, actor, hud: finalHud })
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
    void scene?.setFoe(artOf(0))
    scene?.reset()
    scene?.begin(battle)
    for (const [i, { slot, events, after }] of log.entries()) {
      if (state !== 'playing') return
      frame = { hud: frame.hud, turn: i + 1, actor: 'ally' }
      display(frame)
      if (slot === 0 && i) scene?.newRound()
      scene?.startTurn(won && i === log.length - 1)

      let chain = 0
      for (const [j, event] of events.entries()) {
        if (state !== 'playing') return
        const land = () => {
          if (state !== 'playing') return
          if (event.type === 'act') chain = 0
          cue(event, chain)
          if (event.type === 'hit') chain++
          frame = contact(battle, frame, event)
          display(frame)
        }
        if (scene) await scene.show(event, artOf, land, events[j + 1])
        else {
          land()
          await new Promise((resolve) => setTimeout(resolve, 120 / speed.value))
        }
      }
      if (state !== 'playing') return
      frame = { ...frame, hud: after }
      display(frame)
      await scene?.endTurn(slot, after)
    }
    await finish(false)
  }

  void play()
  return {
    skip: () => finish(true),
    cancel() {
      state = 'closed'
    }
  }
}
