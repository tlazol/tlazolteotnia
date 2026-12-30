import { extendableStacks, statusIndex as I, opposites, statuses, statusIds } from '../statuses.ts'
import { attack } from './attack.ts'
import {
  type Condition,
  elementStatuses,
  type FlipChange,
  FOE,
  type Op,
  opposite,
  type Team
} from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS, isDebuff, isFuse } from './status-set.ts'
import { advanceStatuses } from './time.ts'

const flips = opposites.map(([a, b]) => [I[a], I[b]] as const)

function extend(state: BattleState, side: Team, i: number, turns: number) {
  const from = state.status[side].get(i)
  if (!from) return
  const to = state.adjust(side, i, turns)
  state.record?.extend(side, i, from, to)
}

function holds(state: BattleState, team: Team, when: Condition) {
  const on = when.on === 'own' ? team : opposite(team)
  switch (when.is) {
    case 'hpAtMost':
      return state.hp[on] * 100 <= state.maxHp(on) * when.percent
    case 'hpFull':
      return state.hp[on] >= state.maxHp(on)
    case 'has':
      return when.any.some((id) => state.use(on, I[id]) > 0)
  }
}

// Remove each effect before granting it. Resistance and curse apply on the receiving side.
function transfer(state: BattleState, from: Team, list: readonly number[]) {
  const form = state.form
  const source = state.status[from]
  for (const i of list) {
    for (const n of source.take(i)) {
      state.give(opposite(from), i, n)
      if (!state.inForm(form)) return
    }
  }
}

function flipFuses(state: BattleState, team: Team, a: number, b: number): FlipChange[] {
  const side = state.status[team]
  const buffs = side.clocks(a)
  const debuffs = side.clocks(b)
  if (buffs.join() === debuffs.join()) return []
  side.trade(a, b, state.record?.card)
  return [
    ...buffs.map((n) => ({ from: statusIds[a], to: statusIds[b], n })),
    ...debuffs.map((n) => ({ from: statusIds[b], to: statusIds[a], n }))
  ]
}

function flip(state: BattleState, team: Team) {
  const side = state.status[team]
  const changes: FlipChange[] | undefined = state.record && []
  for (const [a, b] of flips) {
    if (isFuse[a]) {
      const flipped = flipFuses(state, team, a, b)
      changes?.push(...flipped)
      for (const { to, n } of flipped) state.record?.grant(team, I[to], n)
      continue
    }
    const buff = side.get(a)
    const debuff = side.get(b)
    if (buff === debuff) continue
    if (buff) changes?.push({ from: statusIds[a], to: statusIds[b], n: buff })
    if (debuff) changes?.push({ from: statusIds[b], to: statusIds[a], n: debuff })
    state.set(team, a, debuff)
    state.set(team, b, buff)
  }
  if (changes) state.record?.flip(team, changes)
}

/** Interpret the same operations for skills, conditional branches and copied moves.
 * Read each status set at the point of use. An earlier operation may have swapped them. */
export function run(state: BattleState, team: Team, ops: readonly Op[]) {
  const form = state.form
  const other = opposite(team)
  for (const op of ops) {
    if (!state.canAct(team, form)) return
    switch (op.do) {
      case 'hit':
        attack(state, team, op)
        break
      case 'finish':
        state.finish(other)
        break
      case 'give':
        state.give(op.to === 'own' ? team : other, I[op.status], op.n)
        break
      case 'attune': {
        const element = state.elements[team].at(-1)
        if (element)
          state.give(
            op.kind === 'weakness' ? other : team,
            I[elementStatuses[element][op.kind]],
            op.n
          )
        else state.record?.say({ type: 'note', team, text: 'まだ属性を使っていない' })
        break
      }
      case 'heal':
        state.heal(team, op.n)
        break
      case 'pay':
        state.pay(team, op.n)
        break
      case 'cleanse':
        state.status[team].clear(DEBUFFS)
        state.record?.say({ type: 'note', team, text: 'デバフをすべて解除' })
        break
      case 'dispel':
        state.status[other].clear(BUFFS)
        state.record?.say({ type: 'note', team: other, text: 'バフをすべて解除' })
        break
      case 'steal':
        transfer(state, other, BUFFS)
        if (!state.inForm(form)) return
        break
      case 'pass':
        transfer(state, team, DEBUFFS)
        break
      case 'flip':
        flip(state, other)
        break
      case 'swap':
        state.swap()
        state.record?.say({ type: 'note', team, text: '敵と味方のバフ・デバフを入れ替え' })
        break
      case 'extend': {
        const side = op.to === 'own' ? team : other
        const extendDebuffs = op.to === 'foe'
        for (const i of state.status[side].runningTimers) {
          if (isDebuff[i] === extendDebuffs) extend(state, side, i, op.n)
        }
        if (extendDebuffs) {
          for (const id of extendableStacks) extend(state, side, I[id], op.n)
        }
        break
      }
      case 'double': {
        const side = op.to === 'own' ? team : other
        for (const id of op.statuses) {
          const i = I[id]
          const n = state.status[side].get(i)
          if (n) state.adjust(side, i, Math.min(n, op.most))
        }
        break
      }
      case 'burst': {
        const n = state.spend(other, I[op.status], 'all')
        if (n) state.hurt(other, n * op.power, op.status)
        else
          state.record?.say({ type: 'note', team: other, text: `${statuses[op.status].name}なし` })
        break
      }
      case 'forward':
        state.record?.say({ type: 'note', team: other, text: `バフ・デバフが${op.n}ターン分発動` })
        for (let i = 0; i < op.n && !state.over; i++) advanceStatuses(state, other)
        break
      case 'delay':
        if (other === FOE) state.schedule.wait += op.n
        state.record?.say({ type: 'note', team: other, text: `次の行動が${op.n}ターン遅れる` })
        break
      case 'mimic':
        if (state.lastOps) run(state, team, state.lastOps)
        else state.record?.say({ type: 'note', team, text: 'まねる技がない' })
        break
      case 'if':
        run(state, team, holds(state, team, op.when) ? op.then : op.else)
        break
      default:
        op satisfies never
    }
  }
}
