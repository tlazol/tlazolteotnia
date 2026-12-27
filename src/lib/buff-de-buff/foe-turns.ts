import { EnemySchedule, tollAfter } from './engine/schedule.ts'
import {
  type Battle,
  type EnemyAct,
  type EnemyForm,
  FOE,
  finalStrike,
  type TurnLog
} from './engine.ts'
import type { StatusId } from './statuses.ts'

export type FoeTurn = { form: EnemyForm; act: EnemyAct; blocked?: StatusId; toll?: boolean }
// The last turn may have both a scheduled move and the final strike.
export type FoeTiming = number | 'final'

/** Previews keep both sides alive. In a completed battle only show a strike that happened. */
export function hasFinalStrike(last: TurnLog) {
  return (
    !last.after.hp.includes(0) || last.events.some((event) => event.type === 'act' && event.final)
  )
}

/** Actual enemy turns so far, then the current form's schedule if nothing interferes. */
export function foeTurns(
  battle: Battle,
  total: number,
  played: readonly TurnLog[] = [],
  /** The last turn of each round. Only a battle with a past has rounds of different lengths. */
  ends = Array.from({ length: battle.rounds }, (_, i) => ((i + 1) * total) / battle.rounds)
) {
  const turns = new Map<FoeTiming, FoeTurn>()
  const tollAt = (turn: number) => {
    const round = ends.indexOf(turn) + 1
    return round ? tollAfter(battle, round) : undefined
  }
  for (const [i, turn] of played.entries()) {
    const action = turn.effects[FOE]
    if (!action) continue

    // The action snapshot is taken after the ally acts and before poison or counters
    // can change the form again. Only a continuing form inherits the previous index.
    const previous = played[i - 1]?.after
    const index = previous?.form === action.form ? previous.act : 0
    const form = battle.forms[action.form]
    const toll = tollAt(i + 1)
    const move: FoeTurn = toll ? { form, act: toll, toll: true } : { form, act: form.acts[index] }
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
      const toll = tollAt(at)
      const act = toll ?? schedule.advance()
      if (act) turns.set(at, toll ? { form, act, toll: true } : { form, act })
    }
  }
  turns.set('final', { form, act: finalStrike })
  return turns
}
