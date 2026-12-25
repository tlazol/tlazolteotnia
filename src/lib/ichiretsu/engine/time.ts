import {
  BOMB_DAMAGE,
  BURN_DAMAGE,
  statusIndex as I,
  LEECH_DAMAGE,
  SPRING_HEAL
} from '../statuses.ts'
import { opposite, type Team, US } from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

// Forced time is part of a skill. Only effects old enough to tick count as used.
function live(state: BattleState, team: Team, i: number) {
  return state.status[team].ready(i) ? state.active(team, i) : 0
}

function poison(state: BattleState, team: Team, amount: number) {
  const form = state.form
  if (live(state, team, I.infection)) state.adjust(team, I.poison, Math.min(10, amount))
  const { amounts } = state.status[team]
  state.hurt(team, amounts[I.poison], 'poison')
  if (state.inForm(form)) amounts[I.poison]--
}

function venom(state: BattleState, team: Team, amount: number) {
  const form = state.form
  state.hurt(team, amount, 'venom')
  if (state.inForm(form)) state.status[team].amounts[I.venom]++
}

function leech(state: BattleState, team: Team) {
  const form = state.form
  state.hurt(team, LEECH_DAMAGE, 'leech')
  if (state.inForm(form)) state.heal(opposite(team), LEECH_DAMAGE, 'leech')
}

type Tick = (state: BattleState, team: Team, amount: number) => void

function onExpiry(apply: (state: BattleState, team: Team) => void): Tick {
  return (state, team, n) => {
    if (n === 1) apply(state, team)
  }
}

function erode(index: number, amount: number, by: 'mire' | 'rust'): Tick {
  return (state, team) => {
    if (state.status[team].amounts[index]) state.adjust(team, index, -amount, by)
  }
}

// Order matters. Poison can expire before plague counts debuffs, and newly
// granted strength and barrier are already present when mire and rust act.
const ticks: readonly [number, Tick][] = [
  [I.poison, poison],
  [I.venom, venom],
  [I.burn, (state, team) => state.hurt(team, BURN_DAMAGE, 'burn')],
  [I.plague, (state, team) => state.hurt(team, state.count(team, DEBUFFS) * 3, 'plague')],
  [I.blight, (state, team) => state.hurt(team, state.count(team, BUFFS) * 4, 'blight')],
  [I.chill, (state, team, n) => state.hurt(team, n * 3, 'chill')],
  [I.debt, (state, team, n) => state.hurt(team, n, 'debt')],
  [I.leech, leech],
  [I.regen, (state, team) => state.heal(team, 4, 'regen')],
  [I.momentum, (state, team) => state.give(team, I.strength, 1)],
  [I.rampart, (state, team) => state.give(team, I.barrier, 5)],
  [I.mire, erode(I.strength, 2, 'mire')],
  [I.rust, erode(I.barrier, 5, 'rust')],
  [I.rot, (state, team) => state.give(team, I.sunder, 2)],
  [I.focus, onExpiry((state, team) => state.give(team, I.charge, 1))],
  [I.spring, onExpiry((state, team) => state.heal(team, SPRING_HEAL, 'spring'))],
  [I.countdown, onExpiry((state, team) => state.give(team, I.stun, 1))]
]

/** One turn of time for one side. Resolve effects before decrementing timers
 * so vulnerability on its last turn still applies. */
export function advanceStatuses(state: BattleState, team: Team) {
  const side = state.status[team]
  const own = side.amounts
  const form = state.form

  // Stop and antidote work on the turn they are granted.
  if (state.active(team, I.stop)) {
    side.tickStop()
    return
  }
  if (state.active(team, I.antidote) && (own[I.poison] || own[I.venom])) {
    own[I.poison] = own[I.venom] = 0
    state.record?.say({ type: 'note', team, by: 'antidote', text: '解毒で毒と猛毒を解除' })
  }
  for (const [i, apply] of ticks) {
    const amount = live(state, team, i)
    if (!amount) continue
    apply(state, team, amount)
    if (!state.inForm(form)) return
  }

  // Check both timers before either one can remove the current form.
  const bomb = live(state, team, I.bomb) === 1
  const doom = live(state, team, I.doom) === 1
  if (bomb) state.hurt(team, BOMB_DAMAGE, 'bomb')
  if (!state.inForm(form)) return
  if (doom) {
    own[I.doom] = 0
    state.loseHp(team, team === US ? state.hp[US] : Math.floor(state.hp[team] / 2), 'doom')
    if (!state.inForm(form)) return
  }
  side.tick()
}
