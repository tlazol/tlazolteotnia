import { EnemySchedule, grown, tollAfter } from './engine/schedule.ts'
import {
  type Battle,
  type EnemyAct,
  type EnemyForm,
  FOE,
  finalStrike,
  type Op,
  type TurnLog
} from './engine.ts'
import type { StatusId } from './statuses.ts'

export type FoeTurn = {
  form: EnemyForm
  act: EnemyAct
  blocked?: StatusId
  toll?: boolean
  /** How often it lands, where that grows with every round. */
  shots?: number
}
// The last turn may have both a scheduled move and the final strike.
export type FoeTiming = number | 'final'

/** Previews keep both sides alive. In a completed battle only show a strike that happened. */
export function hasFinalStrike(last: TurnLog) {
  return (
    !last.after.hp.includes(0) || last.events.some((event) => event.type === 'act' && event.final)
  )
}

const mostShots = (ops: Op[]): number =>
  ops.reduce((most, op) => {
    if (op.do === 'hit') return Math.max(most, op.times ?? 1)
    return op.do === 'if' ? Math.max(most, mostShots(op.then), mostShots(op.else)) : most
  }, 0)

/** Actual enemy turns so far, then the current form's schedule if nothing interferes. */
export function foeTurns(
  battle: Battle,
  total: number,
  played: readonly TurnLog[] = [],
  /** The last turn of each round. Leave it out only for rounds of one length, up to a limit. */
  ends = Array.from({ length: battle.rounds }, (_, i) => ((i + 1) * total) / battle.rounds)
) {
  const turns = new Map<FoeTiming, FoeTurn>()
  const roundOf = (turn: number) => ends.findIndex((end) => turn <= end) + 1
  /** Whatever the enemy would do in this turn, or the blow that ends the round in its place. */
  function moveAt(turn: number, form: EnemyForm, next: () => EnemyAct | undefined) {
    const round = roundOf(turn)
    const toll = ends.includes(turn) ? tollAfter(battle, round) : undefined
    const act = toll ?? next()
    if (!act) return
    const move: FoeTurn = { form, act: grown(battle, act, round) }
    if (toll) move.toll = true
    const shots = battle.toll ? mostShots(move.act.ops) : 0
    if (shots > 1) move.shots = shots
    return move
  }
  for (const [i, turn] of played.entries()) {
    const action = turn.effects[FOE]
    if (!action) continue

    // The action snapshot is taken after the ally acts and before poison or counters
    // can change the form again. Only a continuing form inherits the previous index.
    const previous = played[i - 1]?.after
    const index = previous?.form === action.form ? previous.act : 0
    const form = battle.forms[action.form]
    const move = moveAt(i + 1, form, () => form.acts[index])
    if (!move) continue
    for (const event of turn.events) {
      if (event.type === 'blocked' && event.team === FOE) move.blocked = event.by
    }
    turns.set(i + 1, move)
  }

  const last = played.at(-1)
  if (!total || (last && !hasFinalStrike(last))) return turns
  const form = battle.forms[last?.after.form ?? 0]
  if (played.length < total) {
    const schedule = new EnemySchedule(form, last?.after)
    for (let at = played.length + 1; at <= total; at++) {
      const move = moveAt(at, form, () => schedule.advance())
      if (move) turns.set(at, move)
    }
  }
  if (battle.rounds !== Infinity) turns.set('final', { form, act: finalStrike })
  return turns
}
