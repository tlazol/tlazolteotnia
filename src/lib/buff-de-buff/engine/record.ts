import { statusIndex as I, statusCount, statuses, statusIds } from '../statuses.ts'
import type { Attack } from './attack.ts'
import {
  type ActionEffects,
  type BattleEvent,
  type FlipChange,
  FOE,
  type Held,
  type Outcome,
  opposite,
  type ResolvedHit,
  type Team,
  type TurnLog,
  US
} from './model.ts'
import { naturesIn } from './natures.ts'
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

  private held(): Held {
    const [us, foe] = this.state.status
    const held: Held = { statuses: [us.snapshot(), foe.snapshot()] }
    if (us.stacked || foe.stacked) held.stacks = [us.stacks(), foe.stacks()]
    return held
  }

  private beginAction(team: Team, name?: string): ActionEffects {
    const held = this.held()
    this.events.push({ type: 'act', team, slot: this.slot, name, ...held })
    this.action = {
      form: this.state.form,
      before: held.statuses,
      ...(held.stacks && { stacks: held.stacks }),
      given: [{}, {}],
      used: [{}, {}],
      last: naturesIn(this.state.lastNatures[team]),
      weak: naturesIn(this.state.weakTo(opposite(team)))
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

  /** One attack it was made for outweighs all the others in the same action. */
  suit(team: Team, i: number, suited: boolean) {
    if (!this.action) return
    this.action.suited ??= [{}, {}]
    this.action.suited[team][statusIds[i]] ||= suited
  }

  grant(team: Team, i: number, n: number) {
    if (this.action && i !== I.combo) this.action.given[team][statusIds[i]] = n
  }

  extend(team: Team, i: number, from: number, to: number) {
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

  hit(shot: ResolvedHit, { target, kind, element }: Pick<Attack, 'target' | 'kind' | 'element'>) {
    this.say({
      type: 'hit',
      team: shot.victim,
      amount: shot.amount,
      hp: this.state.hp[shot.victim],
      natures: naturesIn(kind),
      ...(element && { element }),
      terms: shot.terms ?? [],
      by: shot.guarded ? 'barrier' : undefined,
      result: shot.reflected ? 'reflected' : 'hit',
      ...(kind & this.state.weakTo(target) && { weak: true })
    })
  }

  say(event: Outcome) {
    this.events.push({ ...event, ...this.held() })
  }

  swap() {
    if (!this.action) return
    const { status } = this.state
    for (let i = 0; i < statusCount; i++) {
      const own = status[US].get(i)
      const foe = status[FOE].get(i)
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
      after: { hp: [hp[US], hp[FOE]], ...this.held(), form, wait, act }
    }
  }
}
