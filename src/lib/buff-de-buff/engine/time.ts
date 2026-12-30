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

/** Each grant goes off by itself, even several in one turn. It is gone before its effect lands. */
function setOff(state: BattleState, team: Team, i: number, count: number, apply: () => void) {
  const form = state.form
  for (; count && state.inForm(form); count--) {
    state.status[team].burnOut(i)
    apply()
  }
}

const due = (state: BattleState, team: Team, i: number) =>
  live(state, team, i) ? state.status[team].due(i) : 0

function fuse(i: number, apply: (state: BattleState, team: Team) => void): [number, Tick] {
  return [
    i,
    (state, team) => setOff(state, team, i, state.status[team].due(i), () => apply(state, team))
  ]
}

function erode(index: number, amount: number, by: 'mire' | 'rust'): Tick {
  return (state, team) => {
    if (state.status[team].get(index)) state.adjust(team, index, -amount, by)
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
  fuse(I.focus, (state, team) => state.give(team, I.charge, 1)),
  fuse(I.spring, (state, team) => state.heal(team, SPRING_HEAL, 'spring')),
  fuse(I.countdown, (state, team) => state.give(team, I.stun, 1))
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

  // Check both kinds before either one can remove the current form.
  const bombs = due(state, team, I.bomb)
  const dooms = due(state, team, I.doom)
  setOff(state, team, I.bomb, bombs, () => state.hurt(team, BOMB_DAMAGE, 'bomb'))
  if (!state.inForm(form)) return
  setOff(state, team, I.doom, dooms, () => {
    state.loseHp(team, team === US ? state.hp[US] : Math.floor(state.hp[team] / 2), 'doom')
  })
  if (!state.inForm(form)) return
  side.tick()
}
