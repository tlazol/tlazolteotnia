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

/** One turn of time for one side: what it carries fires, then counts down. */
export function advanceStatuses(state: BattleState, team: Team) {
  const side = state.status[team]
  const own = side.amounts
  // Skills can advance time mid-action, in which case ticking a status counts as using it.
  const live = (i: number) => {
    if (own[i] <= 0 || side.fresh.has(i)) return false
    state.record?.use(team, i, own[i])
    return true
  }
  // Time stops from the turn it is given, which is not counted. That turn still ends the
  // first-turn protection of whatever else was given with it.
  if (state.active(team, I.stop)) {
    if (side.fresh.has(I.stop)) side.fresh.clear()
    else own[I.stop]--
    return
  }
  const here = state.form
  const gone = () => state.over || state.form !== here
  // Works from the turn it is given too, unlike the effects below. Waiting a turn would let
  // the poison it was meant to cure strike once more.
  if (state.active(team, I.antidote) && (own[I.poison] || own[I.venom])) {
    own[I.poison] = own[I.venom] = 0
    state.record?.say({ type: 'note', team, by: 'antidote', text: '解毒で毒と猛毒を解除' })
  }
  if (live(I.poison)) {
    if (live(I.infection)) state.adjust(team, I.poison, Math.min(10, own[I.poison]))
    state.hurt(team, own[I.poison], 'poison')
    if (gone()) return
    own[I.poison]--
  }
  if (live(I.venom)) {
    state.hurt(team, own[I.venom], 'venom')
    if (gone()) return
    own[I.venom]++
  }
  if (live(I.burn)) state.hurt(team, BURN_DAMAGE, 'burn')
  if (gone()) return
  if (live(I.plague)) state.hurt(team, state.count(team, DEBUFFS) * 3, 'plague')
  if (gone()) return
  if (live(I.blight)) state.hurt(team, state.count(team, BUFFS) * 4, 'blight')
  if (gone()) return
  if (live(I.chill)) state.hurt(team, own[I.chill] * 3, 'chill')
  if (gone()) return
  if (live(I.debt)) state.hurt(team, own[I.debt], 'debt')
  if (gone()) return
  if (live(I.leech)) {
    state.hurt(team, LEECH_DAMAGE, 'leech')
    if (gone()) return
    state.heal(opposite(team), LEECH_DAMAGE, 'leech')
    if (gone()) return
  }
  if (live(I.regen)) state.heal(team, 4, 'regen')
  if (gone()) return
  if (live(I.momentum)) state.give(team, I.strength, 1)
  if (gone()) return
  if (live(I.rampart)) state.give(team, I.barrier, 5)
  if (gone()) return
  if (live(I.mire) && own[I.strength]) state.adjust(team, I.strength, -2, 'mire')
  if (live(I.rust) && own[I.barrier]) state.adjust(team, I.barrier, -5, 'rust')
  if (live(I.rot)) state.give(team, I.sunder, 2)
  if (live(I.focus) && own[I.focus] === 1) state.give(team, I.charge, 1)
  if (gone()) return
  if (live(I.spring) && own[I.spring] === 1) state.heal(team, SPRING_HEAL, 'spring')
  if (gone()) return
  if (live(I.countdown) && own[I.countdown] === 1) state.give(team, I.stun, 1)
  const bomb = live(I.bomb) && own[I.bomb] === 1
  const doom = live(I.doom) && own[I.doom] === 1
  // Fire before counting down, so a vulnerability on its last turn still counts.
  if (bomb) state.hurt(team, BOMB_DAMAGE, 'bomb')
  if (gone()) return
  if (doom) {
    own[I.doom] = 0
    const taken = state.lower(team, team === US ? state.hp[US] : Math.floor(state.hp[team] / 2))
    state.record?.say({ type: 'hurt', team, amount: taken, hp: state.hp[team], by: 'doom' })
    state.settle(team)
    if (gone()) return
  }
  side.tick()
}
