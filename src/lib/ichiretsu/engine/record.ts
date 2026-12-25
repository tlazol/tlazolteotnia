import { statusIndex as I, statusCount, statuses, statusIds } from '../statuses.ts'
import {
  type ActionEffects,
  type BattleEvent,
  type FlipChange,
  FOE,
  type Outcome,
  type ResolvedHit,
  type Snapshot,
  type Team,
  type TurnLog,
  US
} from './model.ts'
import type { BattleState } from './state.ts'

/** Each action owns its uses and grants. Events continue after both actions have ended. */
export class TurnRecord {
  private readonly state: BattleState
  private readonly slot: number
  private action?: ActionEffects
  private readonly effects: TurnLog['effects']
  private readonly events: BattleEvent[] = []

  constructor(state: BattleState, slot: number, name?: string) {
    this.slot = slot
    this.state = state
    this.effects = [this.beginAction(US, name)]
  }

  private statuses(): Snapshot['statuses'] {
    return [this.state.status[US].snapshot(), this.state.status[FOE].snapshot()]
  }

  private beginAction(team: Team, name?: string): ActionEffects {
    const before = this.statuses()
    this.events.push({ type: 'act', team, slot: this.slot, name, statuses: before })
    this.action = {
      form: this.state.form,
      before,
      given: [{}, {}],
      used: [{}, {}]
    }
    return this.action
  }

  beginFoeAction(name: string) {
    this.effects[FOE] = this.beginAction(FOE, name)
  }

  endActions() {
    this.action = undefined
  }

  use(team: Team, i: number, n: number) {
    // Keep the amount before the first hit, even if later hits spend more charges.
    if (this.action) this.action.used[team][statusIds[i]] ??= n
  }

  grant(team: Team, i: number, n: number) {
    if (this.action && i !== I.combo) this.action.given[team][statusIds[i]] = n
  }

  extend(team: Team, i: number, from: number) {
    const to = this.state.status[team].amounts[i]
    if (!this.action || from === to) return
    const id = statusIds[i]
    this.action.extensions ??= []
    const { extensions } = this.action
    // Haste can extend the same timer twice on one card.
    const previous = extensions.find((item) => item.team === team && item.id === id)
    if (previous) previous.to = to
    else extensions.push({ team, id, from, to })
  }

  flip(team: Team, changes: FlipChange[]) {
    if (this.action) {
      this.action.flips ??= []
      this.action.flips.push({ team, changes })
    }
    const [first] = changes
    const text = first
      ? `${statuses[first.from].name}→${statuses[first.to].name}${changes.length > 1 ? ' ほか' : ''}`
      : '反転なし'
    this.say({ type: 'note', team, text, flip: changes })
  }

  changeForm() {
    if (this.action) this.action.given[FOE] = {}
  }

  hit(shot: ResolvedHit, amount: number) {
    this.say({
      type: 'hit',
      team: shot.victim,
      amount,
      hp: this.state.hp[shot.victim],
      element: shot.element,
      physical: shot.physical,
      terms: shot.terms ?? [],
      by: shot.guarded ? 'barrier' : undefined,
      result: shot.reflected ? 'reflected' : 'hit'
    })
  }

  say(event: Outcome) {
    this.events.push({ ...event, statuses: this.statuses() })
  }

  swap() {
    if (!this.action) return
    const { status } = this.state
    for (let i = 0; i < statusCount; i++) {
      const own = status[US].amounts[i]
      const foe = status[FOE].amounts[i]
      if (own) this.grant(FOE, i, own)
      if (foe) this.grant(US, i, foe)
    }
  }

  finish(): TurnLog {
    const {
      hp,
      form,
      schedule: { wait, act }
    } = this.state
    return {
      slot: this.slot,
      events: this.events,
      effects: this.effects,
      after: { hp: [hp[US], hp[FOE]], statuses: this.statuses(), form, wait, act }
    }
  }
}
