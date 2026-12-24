import { FROG_DAMAGE, statusIndex as I, opposites, statuses, statusIds } from '../statuses.ts'
import { attack } from './attack.ts'
import {
  type Condition,
  FOE,
  type Op,
  opposite,
  type Skill,
  sideNames,
  type Team,
  US
} from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS, isDebuff } from './status-set.ts'
import { advanceStatuses } from './time.ts'

const flips = opposites.map(([a, b]) => [I[a], I[b]] as const)
const BLOCKERS = [I.stun, I.freeze, I.sleep, I.paralyze, I.petrify]
const FROG: Op[] = [{ do: 'hit', power: FROG_DAMAGE }]

function holds(state: BattleState, team: Team, when: Condition) {
  const on = when.on === 'own' ? team : opposite(team)
  switch (when.is) {
    case 'hpAtMost':
      return state.hp[on] * 100 <= state.maxHp(on) * when.percent
    case 'hpFull':
      return state.hp[on] >= state.maxHp(on)
    case 'has':
      return when.any.some((id) => state.active(on, I[id]) > 0)
  }
}

export function run(state: BattleState, team: Team, ops: Op[]) {
  const actorForm = state.form
  const other = opposite(team)
  for (const op of ops) {
    if (state.over || (team === FOE && actorForm !== state.form)) return
    // A previous operation may have swapped the status sets.
    const own = state.status[team].amounts
    const theirs = state.status[other].amounts
    switch (op.do) {
      case 'hit':
        attack(state, team, op)
        break
      case 'finish': {
        const amount = state.hp[other]
        state.hp[other] = 0
        state.record?.say({
          type: 'hit',
          team: other,
          amount,
          hp: 0,
          physical: true,
          terms: ['防御不可'],
          result: 'hit'
        })
        state.settle(other)
        break
      }
      case 'give':
        state.give(op.to === 'own' ? team : other, I[op.status], op.n)
        break
      case 'heal':
        state.heal(team, op.n)
        break
      case 'pay': {
        const taken = state.lower(team, Math.min(op.n, state.hp[team] - 1))
        state.record?.say({ type: 'hurt', team, amount: taken, hp: state.hp[team], by: 'pay' })
        break
      }
      case 'cleanse':
        for (const i of DEBUFFS) own[i] = 0
        state.record?.say({ type: 'note', team, text: 'デバフをすべて解除' })
        break
      case 'dispel':
        for (const i of BUFFS) theirs[i] = 0
        state.record?.say({ type: 'note', team: other, text: 'バフをすべて解除' })
        break
      case 'steal':
        for (const i of BUFFS) {
          const n = theirs[i]
          if (!n) continue
          theirs[i] = 0
          state.give(team, i, n)
          if (state.over || actorForm !== state.form) return
        }
        break
      case 'pass':
        for (const i of DEBUFFS) {
          const n = own[i]
          if (!n) continue
          own[i] = 0
          state.give(other, i, n)
        }
        break
      case 'flip': {
        for (const [a, b] of flips) {
          const n = theirs[a]
          if (!n && !theirs[b]) continue
          state.set(other, a, theirs[b])
          state.set(other, b, n)
        }
        state.record?.say({ type: 'note', team: other, text: '対になるバフとデバフを入れ替え' })
        break
      }
      case 'swap':
        state.swap()
        state.record?.say({ type: 'note', team, text: '敵と味方のバフ・デバフを入れ替え' })
        break
      case 'extend': {
        const side = op.to === 'own' ? team : other
        const { timers, amounts } = state.status[side]
        const extendDebuffs = op.to === 'foe'
        for (const i of timers) {
          if (isDebuff[i] === extendDebuffs && amounts[i]) state.adjust(side, i, op.n)
        }
        break
      }
      case 'double': {
        const side = op.to === 'own' ? team : other
        const { amounts } = state.status[side]
        for (const id of op.statuses) {
          const i = I[id]
          if (amounts[i]) state.adjust(side, i, Math.min(amounts[i], op.most))
        }
        break
      }
      case 'burst': {
        const n = state.active(other, I[op.status])
        theirs[I[op.status]] = 0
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
        if (other === FOE) state.wait += op.n
        state.record?.say({ type: 'note', team: other, text: `次の行動が${op.n}ターン遅れる` })
        break
      case 'mimic':
        if (state.lastOps) run(state, team, state.lastOps)
        else state.record?.say({ type: 'note', team, text: 'まねる技がない' })
        break
      case 'if':
        run(state, team, holds(state, team, op.when) ? op.then : op.else)
        break
    }
  }
}

export function act(state: BattleState, team: Team, skill: Skill) {
  const own = state.status[team].amounts
  const actorForm = state.form
  for (const i of BLOCKERS)
    if (state.active(team, i)) {
      if (i === I.stun || i === I.freeze) own[i]--
      state.record?.say({ type: 'blocked', team, by: statusIds[i] })
      return
    }
  const repeat = state.spend(team, I.haste) ? 2 : 1
  for (let r = 0; r < repeat && !state.over; r++) {
    if (team === FOE && actorForm !== state.form) return
    if (r) state.record?.say({ type: 'note', team, by: 'haste', text: '加速で再行動' })
    let ops = skill.ops
    if (state.spend(team, I.frog)) {
      ops = FROG
      state.record?.say({ type: 'note', team, by: 'frog', text: 'カエルの体当たり' })
    } else if (skill.magic && state.active(team, I.silence)) {
      state.record?.say({ type: 'blocked', team, by: 'silence' })
      continue
    }
    if (state.active(team, I.insomnia)) {
      state.hurt(team, 8, 'insomnia')
      if (state.over || (team === FOE && actorForm !== state.form)) return
    }
    let as = team
    if (state.spend(team, I.charm)) {
      as = opposite(team)
      state.record?.say({
        type: 'note',
        team,
        by: 'charm',
        text: `魅了で${sideNames[as]}の技として発動`
      })
    }
    run(state, as, ops)
    if (team === US) {
      const played: Op[] = isMimic(ops) ? (state.lastOps ?? []) : ops
      if (attacks(played)) state.set(team, I.combo, state.status[team].amounts[I.combo] + 1)
      else state.status[team].amounts[I.combo] = 0
    }
  }
  if (team === US && !isMimic(skill.ops)) state.lastOps = skill.ops
}

function isMimic(ops: Op[]) {
  return ops.length === 1 && ops[0].do === 'mimic'
}

export function attacks(ops: Op[]): boolean {
  return ops.some(
    (op) =>
      op.do === 'hit' ||
      op.do === 'finish' ||
      (op.do === 'if' && (attacks(op.then) || attacks(op.else)))
  )
}
