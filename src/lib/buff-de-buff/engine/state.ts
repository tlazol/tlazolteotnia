import { statusIndex as I, type StatusId, statusIds } from '../statuses.ts'
import type { Attack } from './attack.ts'
import {
  type Battle,
  type Boon,
  type Condition,
  FOE,
  type Op,
  opposite,
  type ResolvedHit,
  type Skill,
  type Team,
  US
} from './model.ts'
import { bitOf, bitsOf } from './natures.ts'
import { TurnRecord } from './record.ts'
import { EnemySchedule, grown, tollAfter } from './schedule.ts'
import { isDebuff, isFuse, StatusSet } from './status-set.ts'

/** One simulation owns all mutable data. The solver skips snapshots and event allocation. */
export class BattleState {
  readonly battle: Battle
  readonly mode: 'solve' | 'play' | 'preview'
  record?: TurnRecord
  readonly hp: [number, number]
  readonly status: [StatusSet, StatusSet]

  form = 0
  schedule: EnemySchedule
  turn = 0
  /** Counted from 1, as the turns are. */
  round = 0
  /** How many act in this round, and who is acting. */
  private line = 0
  private slot = 0
  dealt = 0
  lastOps: Op[] | null = null
  /** What the last attack of each side was, and all of them together. A new form changes nothing. */
  readonly lastNatures: [number, number] = [0, 0]
  readonly natures: [number, number] = [0, 0]
  /** What the enemy is weak to and what it shrugs off. */
  weak: number
  resist: number
  private defeated?: Team

  get over() {
    return this.defeated !== undefined
  }

  get won() {
    return this.defeated === FOE
  }

  /** Turns still to come if every later round goes in the order of this one. Where the rounds
   * grow harder, no one knows how many will follow, so only this one counts. */
  get left() {
    const { rounds, toll } = this.battle
    const later = toll ? 0 : rounds - this.round
    return later * this.line + this.line - this.slot - 1
  }

  get lastTurn() {
    return this.round === this.battle.rounds && this.slot + 1 === this.line
  }

  constructor(battle: Battle, mode: BattleState['mode']) {
    this.battle = battle
    this.mode = mode
    this.schedule = new EnemySchedule(battle.forms[0])
    this.weak = bitsOf(this.enemy.weak)
    this.resist = bitsOf(this.enemy.resist)
    this.hp = [battle.hp - (battle.hurt ?? 0), this.enemy.hp]
    this.status = [new StatusSet(battle.start), new StatusSet(this.enemy.start)]
  }

  beginRound(line: number) {
    this.round++
    this.line = line
  }

  beginTurn(slot: number, skill: Skill) {
    this.turn++
    this.slot = slot
    if (this.battle.boons) this.bestow(this.battle.boons, skill)
    if (this.mode !== 'solve') this.record = new TurnRecord(this, slot, skill.name)
    return this.record
  }

  /** Whether a boon comes before whoever acts now. */
  private isDue({ at, from = 1, until = Infinity, when }: Boon, { role }: Skill) {
    const { slot, line, round } = this
    if (round < from || round > until) return false
    if (typeof at === 'number') {
      if (slot !== (at < 0 ? line + at : at)) return false
    } else if (typeof at === 'object') {
      if (role !== at.role) return false
    } else if (slot % 2 !== (at === 'odd' ? 0 : 1)) return false
    return !when || this.holds(US, when)
  }

  /** Nobody's action brings them, so they are simply there when the turn is recorded. Their clocks
   * already run in it: two turns are this one and the next. */
  private bestow(boons: Boon[], skill: Skill) {
    this.record = undefined
    for (const boon of boons) {
      if (!this.isDue(boon, skill)) continue
      const { to, status, n } = boon
      const team = to === 'own' ? US : FOE
      const i = I[status]
      if (isDebuff[i] ? this.spend(team, I.immunity) : this.use(team, I.fear)) continue
      this.set(team, i, this.status[team].get(i) + n)
    }
  }

  get enemy() {
    return this.schedule.form
  }

  /** A hit or tick never crosses a form change, even when it was the party that took damage. */
  inForm(form: number) {
    return !this.over && this.form === form
  }

  /** Allies can keep acting against a successor. A defeated enemy cannot finish its skill. */
  canAct(team: Team, form: number) {
    return !this.over && (team === US || this.form === form)
  }

  scheduledMove() {
    const toll = this.slot + 1 === this.line ? tollAfter(this.battle, this.round) : undefined
    const move = toll ?? this.schedule.advance(this.status[FOE].get(I.stop) > 0)
    return move && grown(this.battle, move, this.round)
  }

  maxHp(team: Team) {
    return team === US ? this.battle.hp : this.enemy.hp
  }

  /** What a side is weak to, which only an enemy can be. */
  weakTo(team: Team) {
    return team === FOE ? this.weak : 0
  }

  /** Record use only when a status actually contributes, not when it is inspected or moved. */
  use(team: Team, i: number) {
    const n = this.status[team].get(i)
    if (n) this.record?.use(team, i, n)
    return n
  }

  /** Return the amount before consumption. Bleeding deals that much damage. */
  spend(team: Team, i: number, amount: number | 'all' = 1) {
    const n = this.use(team, i)
    if (n) this.status[team].reduce(i, amount === 'all' ? n : amount)
    return n
  }

  /** Seen by one side. */
  holds(team: Team, when: Condition) {
    if (when.is === 'follows') return (this.lastNatures[team] & bitOf[when.nature]) > 0
    const on = when.on === 'own' ? team : opposite(team)
    switch (when.is) {
      case 'hpAtMost':
        return this.hp[on] * 100 <= this.maxHp(on) * when.percent
      case 'hpFull':
        return this.hp[on] >= this.maxHp(on)
      case 'has':
        return when.any.some((id) => this.use(on, I[id]) > 0)
    }
  }

  noteNatures(team: Team, kind: number) {
    this.lastNatures[team] = kind
    this.natures[team] |= kind
  }

  count(team: Team, list: readonly number[]) {
    let n = 0
    for (const i of list) if (this.use(team, i)) n++
    return n
  }

  set(team: Team, i: number, n: number) {
    const side = this.status[team]
    const previous = side.get(i)
    const value = side.set(i, n)
    if (value > previous) this.record?.grant(team, i, value)
    return value
  }

  /** Adjust an existing status without reapplying resistance or first-turn protection. */
  adjust(team: Team, i: number, delta: number, by?: StatusId) {
    const n = this.set(team, i, this.status[team].get(i) + delta)
    this.record?.say({ type: 'status', team, status: statusIds[i], ...(by && { by }), n })
    return n
  }

  swap() {
    this.record?.swap()
    const ours = this.status[US]
    this.status[US] = this.status[FOE]
    this.status[FOE] = ours
  }

  /** A grant can be resisted and a newly granted status skips its first tick. A fuse can arrive
   * from the other side with several `grants` already in it. */
  give(team: Team, i: number, n: number, grants = 1) {
    if (this.over) return
    if (isDebuff[i]) {
      if (this.spend(team, I.immunity)) {
        this.record?.say({ type: 'resist', team, status: statusIds[i], by: 'immunity' })
        return
      }
    } else if (this.use(team, I.fear)) {
      this.record?.say({ type: 'resist', team, status: statusIds[i], by: 'fear' })
      return
    }
    if (isFuse[i]) {
      const left = this.status[team].join(i, n, grants)
      this.record?.grant(team, i, left)
      this.record?.say({ type: 'status', team, status: statusIds[i], n: left })
    } else {
      this.status[team].protectFirstTurn(i)
      this.adjust(team, i, n)
    }
    if (!isDebuff[i] && this.use(team, I.curse)) this.hurt(team, 6, 'curse')
  }

  private enter(next: number) {
    this.record?.changeForm()
    this.form = next
    this.schedule = new EnemySchedule(this.battle.forms[next])
    this.weak = bitsOf(this.enemy.weak)
    this.resist = bitsOf(this.enemy.resist)
    this.hp[FOE] = this.enemy.hp
    this.status[FOE] = new StatusSet(this.enemy.start)
  }

  // Log the damage between lower and settle, while the old form is still visible at 0 HP.
  // The log keeps the full amount, however little HP was left to take it. Rules such as
  // draining and links count only the HP that was really lost, which this returns.
  private lower(team: Team, amount: number) {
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

  private settle(team: Team) {
    if (this.over || this.hp[team] > 0) return
    if (team === FOE && this.form + 1 < this.battle.forms.length) {
      this.enter(this.form + 1)
      this.record?.say({ type: 'form', form: this.form })
      return
    }
    this.defeated = team
  }

  // Check the link on the old form. Only the original victim can echo damage.
  private settleWithLink(team: Team, taken: number) {
    const linked = this.use(team, I.link) > 0
    this.settle(team)
    if (!linked || !taken || this.over) return
    this.loseHp(opposite(team), taken, 'link')
  }

  // Direct HP loss respects endure but cannot echo or trigger damage modifiers.
  loseHp(team: Team, amount: number, by: 'doom' | 'link' | 'pay') {
    this.lower(team, amount)
    this.record?.say({ type: 'hurt', team, amount, hp: this.hp[team], by })
    this.settle(team)
  }

  pay(team: Team, amount: number) {
    this.loseHp(team, Math.min(amount, this.hp[team] - 1), 'pay')
  }

  // The final strike bypasses every defence, including endure.
  finish(team: Team) {
    const amount = this.hp[team]
    this.hp[team] = 0
    this.record?.say({
      type: 'hit',
      team,
      amount,
      hp: 0,
      natures: ['physical'],
      terms: ['防御不可'],
      result: 'hit'
    })
    this.settle(team)
  }

  takeHit(shot: ResolvedHit, attack: Pick<Attack, 'target' | 'kind' | 'element'>) {
    const taken = this.lower(shot.victim, shot.amount)
    this.record?.hit(shot, attack)
    this.settleWithLink(shot.victim, taken)
    return taken
  }

  hurt(team: Team, amount: number, by: StatusId) {
    if (this.over || amount <= 0) return
    if (this.use(team, I.vulnerable)) amount *= 2
    if (this.use(team, I.peril)) amount *= 2
    if (this.use(team, I.shelter)) amount = Math.floor(amount / 2)
    const taken = this.lower(team, amount)
    this.record?.say({ type: 'hurt', team, amount, hp: this.hp[team], by })
    this.settleWithLink(team, taken)
  }

  heal(team: Team, n: number, by?: StatusId) {
    if (this.over || n <= 0) return
    if (this.use(team, I.grace)) n *= 2
    if (this.use(team, I.thirst)) n = Math.floor(n / 2)
    if (this.use(team, I.undead)) {
      this.hurt(team, n, 'undead')
      return
    }
    if (this.use(team, I.noheal)) {
      this.record?.say({ type: 'note', team, by: 'noheal', text: '禁癒で回復不可' })
      return
    }
    const amount = Math.min(n, this.maxHp(team) - this.hp[team])
    this.hp[team] += amount
    this.record?.say({ type: 'heal', team, amount, hp: this.hp[team], by })
    if (amount && this.spend(team, I.debt, 'all')) {
      this.record?.say({ type: 'note', team, by: 'debt', text: '血の契約を解除' })
    }
  }
}
