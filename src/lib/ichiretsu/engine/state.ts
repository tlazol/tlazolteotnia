import { statusIndex as I, type StatusId, statusCount, statusIds } from '../statuses.ts'
import {
  type ActionEffects,
  type Battle,
  type BattleEvent,
  FOE,
  type Op,
  type Outcome,
  opposite,
  type Snapshot,
  type Team,
  type TurnLog,
  US
} from './model.ts'
import { isDebuff, StatusSet } from './status-set.ts'

/** One simulation owns all mutable data. The solver skips snapshots and event allocation. */
export class BattleState {
  readonly battle: Battle
  readonly total: number
  readonly mode: 'solve' | 'play' | 'preview'
  record?: TurnRecord
  readonly hp: [number, number]
  readonly status = [new StatusSet(), new StatusSet()]

  form = 0
  actIndex = 0
  wait = 0
  turn = 0
  dealt = 0
  lastOps: Op[] | null = null
  over = false
  won = false

  constructor(battle: Battle, total: number, mode: BattleState['mode']) {
    this.battle = battle
    this.total = total
    this.mode = mode
    this.hp = [battle.hp, 0]
    this.enter(0)
    this.status[US].reset(battle.start)
  }

  beginTurn() {
    this.turn++
    if (this.mode !== 'solve') this.record = new TurnRecord(this)
    return this.record
  }

  get enemy() {
    return this.battle.forms[this.form]
  }

  maxHp(team: Team) {
    return team === US ? this.battle.hp : this.enemy.hp
  }

  /** Record use only when a status actually contributes, not when it is inspected or moved. */
  active(team: Team, i: number) {
    const n = this.status[team].amounts[i]
    if (n) this.record?.use(team, i, n)
    return n
  }

  spend(team: Team, i: number) {
    if (!this.active(team, i)) return false
    this.status[team].amounts[i]--
    return true
  }

  count(team: Team, list: readonly number[]) {
    let n = 0
    const { amounts } = this.status[team]
    for (const i of list) {
      if (!amounts[i]) continue
      this.record?.use(team, i, amounts[i])
      n++
    }
    return n
  }

  set(team: Team, i: number, n: number) {
    const side = this.status[team]
    const previous = side.amounts[i]
    const value = side.set(i, n)
    if (value > previous) this.record?.grant(team, i, value)
  }

  /** Adjust an existing status without reapplying resistance or first-turn protection. */
  adjust(team: Team, i: number, delta: number, by?: StatusId) {
    const { amounts } = this.status[team]
    this.set(team, i, amounts[i] + delta)
    if (by) this.record?.say({ type: 'status', team, status: statusIds[i], by, n: amounts[i] })
    else this.record?.say({ type: 'status', team, status: statusIds[i], n: amounts[i] })
  }

  swap() {
    this.record?.swap()
    const ours = this.status[US]
    this.status[US] = this.status[FOE]
    this.status[FOE] = ours
  }

  /** A grant can be resisted and a newly granted status skips its first tick. */
  give(team: Team, i: number, n: number) {
    if (this.over) return
    const own = this.status[team].amounts
    if (isDebuff[i]) {
      if (this.spend(team, I.immunity)) {
        this.record?.say({ type: 'resist', team, status: statusIds[i], by: 'immunity' })
        return
      }
    } else if (this.active(team, I.fear)) {
      this.record?.say({ type: 'resist', team, status: statusIds[i], by: 'fear' })
      return
    }
    if (!own[i]) this.status[team].fresh.add(i)
    this.adjust(team, i, n)
    if (!isDebuff[i] && this.active(team, I.curse)) this.hurt(team, 6, 'curse')
  }

  private enter(next: number) {
    this.record?.changeForm()
    this.form = next
    this.hp[FOE] = this.enemy.hp
    this.status[FOE].reset(this.enemy.start)
    this.actIndex = 0
    this.wait = this.enemy.acts[0]?.wait ?? 0
  }

  // Log the damage between lower and settle, while the old form is still visible at 0 HP.
  lower(team: Team, amount: number) {
    if (this.over) return 0
    let taken = amount
    if (taken >= this.hp[team]) {
      if (this.spend(team, I.endure)) {
        taken = this.hp[team] - 1
        this.record?.say({ type: 'note', team, by: 'endure', text: '食いしばりでHP1' })
      } else if (
        this.mode === 'preview' &&
        (team === US || this.form + 1 === this.battle.forms.length)
      ) {
        taken = this.hp[team] - 1
      } else taken = this.hp[team]
    }
    this.hp[team] -= taken
    if (team === FOE) this.dealt += taken
    return taken
  }

  settle(team: Team) {
    if (this.over || this.hp[team] > 0) return
    if (team === FOE && this.form + 1 < this.battle.forms.length) {
      this.enter(this.form + 1)
      this.record?.say({ type: 'form', form: this.form })
      return
    }
    this.over = true
    this.won = team === FOE
  }

  // Check the link on the old form. Only the original victim can echo damage.
  settleWithLink(team: Team, taken: number) {
    const linked = this.active(team, I.link) > 0
    this.settle(team)
    if (!linked || !taken || this.over) return
    const other = opposite(team)
    const amount = this.lower(other, taken)
    this.record?.say({ type: 'hurt', team: other, amount, hp: this.hp[other], by: 'link' })
    this.settle(other)
  }

  hurt(team: Team, amount: number, by: StatusId) {
    if (this.over || amount <= 0) return
    if (this.active(team, I.vulnerable)) amount *= 2
    if (this.active(team, I.peril)) amount *= 2
    if (this.active(team, I.shelter)) amount = Math.floor(amount / 2)
    const taken = this.lower(team, amount)
    this.record?.say({ type: 'hurt', team, amount: taken, hp: this.hp[team], by })
    this.settleWithLink(team, taken)
  }

  heal(team: Team, n: number, by?: StatusId) {
    if (this.over || n <= 0) return
    if (this.active(team, I.grace)) n *= 2
    if (this.active(team, I.thirst)) n = Math.floor(n / 2)
    if (this.active(team, I.undead)) {
      this.hurt(team, n, 'undead')
      return
    }
    if (this.active(team, I.noheal)) {
      this.record?.say({ type: 'note', team, by: 'noheal', text: '禁癒で回復不可' })
      return
    }
    const amount = Math.min(n, this.maxHp(team) - this.hp[team])
    this.hp[team] += amount
    this.record?.say({ type: 'heal', team, amount, hp: this.hp[team], by })
    if (amount && this.active(team, I.debt)) {
      this.status[team].amounts[I.debt] = 0
      this.record?.say({ type: 'note', team, by: 'debt', text: '血の契約を解除' })
    }
  }
}

class TurnRecord {
  private readonly state: BattleState
  private action?: ActionEffects
  private readonly effects: TurnLog['effects']
  private readonly events: BattleEvent[] = []

  constructor(state: BattleState) {
    this.state = state
    this.effects = [this.beginAction()]
  }

  private statuses(): Snapshot['statuses'] {
    return [this.state.status[US].snapshot(), this.state.status[FOE].snapshot()]
  }

  private beginAction(): ActionEffects {
    this.action = {
      form: this.state.form,
      before: this.statuses(),
      given: [{}, {}],
      used: [{}, {}]
    }
    return this.action
  }

  beginFoeAction() {
    this.effects[FOE] = this.beginAction()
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

  changeForm() {
    if (this.action) this.action.given[FOE] = {}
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

  finish(slot: number): TurnLog {
    const { hp, form, wait, actIndex } = this.state
    return {
      slot,
      events: this.events,
      effects: this.effects,
      after: { hp: [hp[US], hp[FOE]], statuses: this.statuses(), form, wait, act: actIndex }
    }
  }
}
