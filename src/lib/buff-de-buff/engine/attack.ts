import {
  statusIndex as I,
  MINE_DAMAGE,
  SHOCK_DAMAGE,
  type StatusId,
  statuses,
  TRAP_DAMAGE
} from '../statuses.ts'
import { shotDamage } from './damage.ts'
import {
  type Element,
  elementStatuses,
  FOE,
  type Op,
  opposite,
  type Scale,
  type Team
} from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

// Resolved once: the solver reads these on every attack.
const elements = Object.fromEntries(
  Object.entries(elementStatuses).map(([element, { blade, power, weakness }]) => [
    element,
    { blade: I[blade], power: I[power], weakness: I[weakness] }
  ])
) as Record<Element, { blade: number; power: number; weakness: number }>
// Several blades can coexist. Their priority is independent of grant order.
const bladePriority: readonly Element[] = ['dark', 'holy', 'bolt', 'ice', 'fire']

function bladeElement(state: BattleState, team: Team) {
  for (const element of bladePriority) {
    if (state.use(team, elements[element].blade)) return element
  }
}

function scaled(state: BattleState, team: Team, scale: Scale) {
  const other = opposite(team)
  switch (scale.by) {
    case 'foeBuffs':
      return scale.add * state.count(other, BUFFS)
    case 'foeDebuffs':
      return scale.add * state.count(other, DEBUFFS)
    case 'ownBuffs':
      return scale.add * state.count(team, BUFFS)
    case 'ownDebuffs':
      return scale.add * state.count(team, DEBUFFS)
    case 'lost':
      return scale.add * Math.floor((state.maxHp(team) - state.hp[team]) / 10)
    case 'turn':
      return scale.add * state.turn
    case 'left':
      return scale.add * state.left
    case 'combo':
      return scale.add * state.use(team, I.combo)
    case 'barrier':
      return scale.add * state.use(team, I.barrier)
    case 'burn':
    case 'shock':
      return scale.add * state.use(opposite(team), I[scale.by])
    case 'elements':
      return scale.add * state.elements[team].length
  }
}

type Hit = Extract<Op, { do: 'hit' }>
export type Attack = ReturnType<typeof prepare>

/** Spend attack-wide charges once, even when every shot misses. */
function prepare(state: BattleState, team: Team, op: Hit) {
  let target = opposite(team)
  if (state.spend(team, I.confuse)) {
    target = team
    state.record?.say({ type: 'note', team, by: 'confuse', text: '混乱で自分を攻撃' })
  }
  const last = state.elements[team].at(-1)
  const own =
    op.element === 'last' ? last : op.element === 'weak' ? state.weakTo(target)[0] : op.element
  const physical = !own || !!op.blade
  const element = own ?? bladeElement(state, team)
  const charge = state.spend(team, I.charge) > 0
  const crit = state.spend(team, I.crit) > 0
  const multi = state.spend(team, I.multi)
  const echo = state.spend(team, I.echo)
  const pierce = !!op.pierce || crit || state.use(team, I.pierce) > 0
  const sure = !!op.sure || state.use(team, I.truesight) > 0
  const power = op.power + (op.scale ? scaled(state, team, op.scale) : 0)
  const times = (op.times ?? 1) * (multi ? 2 : 1) + (echo ? 1 : 0)
  if (element) state.noteElement(team, element)

  let blocked: StatusId | undefined
  if (physical && state.spend(team, I.disarm)) blocked = 'disarm'
  else if (element && state.spend(team, I.seal)) blocked = 'seal'

  return {
    blocked,
    sure,
    team,
    target,
    formBefore: state.form,
    physical,
    element,
    power,
    times,
    charge,
    crit,
    pierce,
    affinity: element && elements[element],
    /** The buff for following up on the element used last, with the same one or with another. */
    sequel: element && last && (element === last ? I.resonance : I.prism)
  }
}

/** Each shot sees the previous shot's effects. Stop when the original form is gone. */
export function attack(state: BattleState, team: Team, op: Hit) {
  const formBefore = state.form
  if (state.use(team, I.backfire)) {
    state.hurt(team, 8, 'backfire')
    if (!state.inForm(formBefore)) return
  }
  const attack = prepare(state, team, op)
  const { target, times, physical, element, blocked } = attack
  for (let shot = 0; shot < times && state.inForm(formBefore); shot++) {
    const by = blocked ?? defend(state, attack)
    if (by) {
      state.record?.say({
        type: 'hit',
        team: target,
        amount: 0,
        hp: state.hp[target],
        element,
        physical,
        by,
        terms: [statuses[by].name],
        result: 'miss'
      })
    } else {
      land(state, attack)
    }
  }
}

function defend(state: BattleState, attack: Attack): StatusId | undefined {
  const { team, target, physical, element } = attack
  if (!attack.sure) {
    if (physical && state.use(team, I.blind)) return 'blind'
    if (state.spend(target, I.evade)) return 'evade'
  }
  if (physical && state.spend(target, I.parry)) return 'parry'
  if (element && state.spend(target, I.veil)) return 'veil'
}

function land(state: BattleState, attack: Attack) {
  const { target, team, formBefore } = attack
  const shot = shotDamage(state, attack)
  const taken = state.takeHit(shot)
  if (shot.victim !== team) reward(state, team, formBefore, taken)
  if (shot.victim === target && state.inForm(formBefore)) onContact(state, attack)
}

// Even healing and buff grants can replace the attacker via undead or curse.
type Reward = (state: BattleState, team: Team, taken: number) => void
const rewards: readonly [number, Reward][] = [
  [I.drain, (state, team, taken) => state.heal(team, Math.floor(taken / 2), 'drain')],
  [I.mending, (state, team) => state.heal(team, 3, 'mending')],
  [I.bolster, (state, team) => state.give(team, I.barrier, 3)],
  [I.fervor, (state, team) => state.give(team, I.strength, 1)]
]

function reward(state: BattleState, team: Team, formBefore: number, taken: number) {
  for (const [i, apply] of rewards) {
    // A finishing hit still triggers its bonuses, but never on a successor.
    if (team === FOE && state.form !== formBefore) return
    if (state.use(team, i)) apply(state, team, taken)
  }
}

function onContact(state: BattleState, attack: Attack) {
  const { team, target, physical, element, formBefore } = attack
  if (state.use(team, I.toxic)) state.give(target, I.poison, 2)
  if (state.use(team, I.shred)) state.give(target, I.sunder, 1)
  if (state.use(target, I.fracture)) state.give(target, I.sunder, 2)
  if (element === 'fire' && state.use(target, I.kindling)) state.give(target, I.burn, 2)
  if (element === 'ice' && state.use(target, I.shatter)) state.give(target, I.sunder, 5)
  if (state.use(target, I.rage)) state.give(target, I.strength, 2)
  if (!state.inForm(formBefore)) return

  // The original target still spends charges on a lethal contact, but a
  // successor must not trigger them. New charges start on the next shot.
  const bleed = state.spend(target, I.bleed)
  if (bleed) {
    state.hurt(target, bleed, 'bleed')
    if (state.form !== formBefore) return
  }
  if (state.spend(target, I.shock)) {
    state.hurt(target, SHOCK_DAMAGE, 'shock')
    if (state.form !== formBefore) return
  }
  if (state.use(team, I.serration)) state.give(target, I.bleed, 2)
  if (element === 'bolt' && state.use(target, I.static)) state.give(target, I.shock, 1)

  if (physical && state.spend(target, I.mine)) {
    state.hurt(target, MINE_DAMAGE, 'mine')
    if (!state.inForm(formBefore)) return
  }
  if (element && state.spend(target, I.trap)) {
    state.hurt(target, TRAP_DAMAGE, 'trap')
    if (!state.inForm(formBefore)) return
  }
  if (target !== team) retaliate(state, attack)
}

function retaliate(state: BattleState, { target, team, physical, formBefore }: Attack) {
  const thorns = physical && state.use(target, I.thorns)
  if (thorns) state.hurt(team, thorns, 'thorns')
  if (!state.inForm(formBefore)) return
  const counter = state.use(target, I.counter)
  if (counter) state.hurt(team, counter, 'counter')
}
