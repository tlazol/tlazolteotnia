import { statusIndex as I, opposites, statuses, statusIds } from '../statuses.ts'
import { attack } from './attack.ts'
import { elementStatuses, type FlipChange, FOE, type Op, opposite, type Team } from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS, isDebuff, isFuse } from './status-set.ts'
import { advanceStatuses } from './time.ts'

const flips = opposites.map(([a, b]) => [I[a], I[b]] as const)

function attune(state: BattleState, team: Team, { kind, n }: Extract<Op, { do: 'attune' }>) {
  const blade = kind === 'blade'
  const side = blade ? team : opposite(team)
  const elements = blade ? state.elements[team].slice(-1) : state.weakTo(side)
  for (const element of elements) state.give(side, I[elementStatuses[element][kind]], n)
  if (elements.length) return
  const text = blade ? 'まだ属性を使っていない' : '弱点の属性がない'
  state.record?.say({ type: 'note', team: side, text })
}

// Remove each effect before granting it. Resistance and curse apply on the receiving side.
function transfer(state: BattleState, from: Team, list: readonly number[]) {
  const form = state.form
  const source = state.status[from]
  for (const i of list) {
    const grants = source.grantsOf(i)
    const n = source.remove(i)
    if (!n) continue
    state.give(opposite(from), i, n, grants)
    if (!state.inForm(form)) return
  }
}

function flip(state: BattleState, team: Team) {
  const side = state.status[team]
  const changes: FlipChange[] | undefined = state.record && []
  for (const [a, b] of flips) {
    const buff = side.get(a)
    const debuff = side.get(b)
    if (buff === debuff && side.grantsOf(a) === side.grantsOf(b)) continue
    if (buff) changes?.push({ from: statusIds[a], to: statusIds[b], n: buff })
    if (debuff) changes?.push({ from: statusIds[b], to: statusIds[a], n: debuff })
    state.set(team, a, debuff)
    state.set(team, b, buff)
    side.tradeGrants(a, b)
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
      case 'attune':
        attune(state, team, op)
        break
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
        for (const i of state.status[side].runningTimers) {
          const from = state.status[side].get(i)
          // A timer cleared in this turn stays on the list until the turn ends.
          if (!from || isFuse[i] || isDebuff[i] !== (op.to === 'foe')) continue
          const to = state.adjust(side, i, op.n)
          state.record?.extend(side, i, from, to)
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
        run(state, team, state.holds(team, op.when) ? op.then : op.else)
        break
      default:
        op satisfies never
    }
  }
}
