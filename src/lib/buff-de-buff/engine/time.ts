import {
  BOMB_DAMAGE,
  BURN_DAMAGE,
  CHAIN_STUNS,
  FOCUS_CHARGES,
  statusIndex as I,
  LEECH_DAMAGE,
  SPRING_HEAL,
  stacked
} from '../statuses.ts'
import { opposite, type Team, US } from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

// Forced time is part of a skill. Only effects old enough to tick count as used.
function live(state: BattleState, team: Team, i: number) {
  return state.status[team].ready(i) ? state.use(team, i) : 0
}

function poison(state: BattleState, team: Team, amount: number) {
  const form = state.form
  if (live(state, team, I.infection)) amount = state.adjust(team, I.poison, Math.min(10, amount))
  state.hurt(team, amount, 'poison')
  if (state.inForm(form)) state.status[team].reduce(I.poison)
}

function venom(state: BattleState, team: Team, amount: number) {
  const form = state.form
  state.hurt(team, amount, 'venom')
  if (state.inForm(form)) state.status[team].growVenom()
}

function leech(state: BattleState, team: Team) {
  const form = state.form
  state.hurt(team, LEECH_DAMAGE, 'leech')
  if (state.inForm(form)) state.heal(opposite(team), LEECH_DAMAGE, 'leech')
}

type Tick = (state: BattleState, team: Team, amount: number) => void

/** How many grants go off at the end of this turn, or none if the fuse still burns. */
const due = (state: BattleState, team: Team, i: number) =>
  live(state, team, i) === 1 ? state.status[team].grantsOf(i) : 0

/** The fuse is gone before its effect lands. */
function fuse(i: number, apply: (state: BattleState, team: Team, grants: number) => void) {
  const tick: Tick = (state, team) => {
    const grants = due(state, team, i)
    if (!grants) return
    state.status[team].remove(i)
    apply(state, team, grants)
  }
  return [i, tick] as const
}

function erode(index: number, amount: number, by: 'mire' | 'rust'): Tick {
  return (state, team) => {
    if (state.status[team].get(index)) state.adjust(team, index, -amount, by)
  }
}

// Order matters. Poison can expire before plague counts debuffs, and newly
// granted strength and barrier are already present when mire and rust act.
const ticks: readonly (readonly [number, Tick])[] = [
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
  fuse(I.focus, (state, team, grants) => state.give(team, I.charge, FOCUS_CHARGES * grants)),
  fuse(I.spring, (state, team, grants) => state.heal(team, stacked(SPRING_HEAL, grants), 'spring')),
  fuse(I.countdown, (state, team, grants) => state.give(team, I.stun, CHAIN_STUNS * grants))
]

/** One turn of time for one side. Resolve effects before decrementing timers
 * so vulnerability on its last turn still applies. */
export function advanceStatuses(state: BattleState, team: Team) {
  const side = state.status[team]
  const form = state.form

  // Stop and antidote work on the turn they are granted.
  if (state.use(team, I.stop)) {
    side.tickStop()
    return
  }
  if (state.use(team, I.antidote) && (side.get(I.poison) || side.get(I.venom))) {
    side.remove(I.poison)
    side.remove(I.venom)
    state.record?.say({ type: 'note', team, by: 'antidote', text: '解毒で毒と猛毒を解除' })
  }
  for (const [i, apply] of ticks) {
    const amount = live(state, team, i)
    if (!amount) continue
    apply(state, team, amount)
    if (!state.inForm(form)) return
  }

  // Check both timers before either one can remove the current form.
  const bomb = due(state, team, I.bomb)
  const doom = due(state, team, I.doom)
  if (bomb) {
    side.remove(I.bomb)
    state.hurt(team, stacked(BOMB_DAMAGE, bomb), 'bomb')
  }
  if (!state.inForm(form)) return
  if (doom) {
    side.remove(I.doom)
    // However many are stacked, doom alone never finishes the enemy.
    const hp = state.hp[team]
    state.loseHp(team, team === US ? hp : Math.min(stacked(hp / 2, doom), hp - 1), 'doom')
    if (!state.inForm(form)) return
  }
  side.tick()
}
