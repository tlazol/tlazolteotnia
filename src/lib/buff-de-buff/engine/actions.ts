import { FROG_DAMAGE, statusIndex as I, statuses } from '../statuses.ts'
import { type Op, opposite, type Skill, sideNames, type Team, US } from './model.ts'
import { run } from './operations.ts'
import type { BattleState } from './state.ts'

const BLOCKERS = (['stun', 'freeze', 'sleep', 'paralyze', 'petrify'] as const).map((id) => ({
  id,
  index: I[id],
  spend: statuses[id].decay === 'use'
}))
const FROG: Op[] = [{ do: 'hit', power: FROG_DAMAGE }]

/** A blocked turn never spends haste, and brings no insight. Frog, silence and charm are checked on
 * each attempt. */
export function act(state: BattleState, team: Team, known: Skill) {
  for (const { id, index, spend } of BLOCKERS) {
    const blocked = spend ? state.spend(team, index) : state.use(team, index)
    if (!blocked) continue
    state.record?.say({ type: 'blocked', team, by: id })
    return
  }

  const { becomes: skill = known } = known
  if (skill !== known) state.record?.say({ type: 'spark', team })
  const form = state.form
  const repeat = state.spend(team, I.haste)
  attempt(state, team, skill)
  if (repeat && state.canAct(team, form)) {
    state.record?.say({ type: 'note', team, by: 'haste', text: '加速で再行動' })
    attempt(state, team, skill)
  }
  // Mimic remembers the original skill, even if it was silenced or replaced by frog.
  if (team === US && !isMimic(skill.ops)) state.lastOps = skill.ops
}

function attempt(state: BattleState, team: Team, skill: Skill) {
  let ops = skill.ops
  if (state.spend(team, I.frog)) {
    ops = FROG
    state.record?.say({ type: 'note', team, by: 'frog', text: 'カエルの体当たり' })
  } else if (skill.spell && state.use(team, I.silence)) {
    state.record?.say({ type: 'blocked', team, by: 'silence' })
    return
  }

  if (state.use(team, I.insomnia)) {
    const form = state.form
    state.hurt(team, 8, 'insomnia')
    if (!state.canAct(team, form)) return
  }

  // Charm reverses the targets, but the original actor still owns the combo.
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
    const played = isMimic(ops) ? state.lastOps : ops
    const combo = played && attacks(played) ? state.status[US].get(I.combo) + 1 : 0
    state.set(US, I.combo, combo)
  }
}

function isMimic(ops: Op[]) {
  return ops.some((op) => op.do === 'mimic')
}

export function attacks(ops: Op[]): boolean {
  return ops.some(
    (op) =>
      op.do === 'hit' ||
      op.do === 'finish' ||
      (op.do === 'if' && (attacks(op.then) || attacks(op.else)))
  )
}
