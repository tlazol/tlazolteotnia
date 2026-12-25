import { EnemySchedule } from './engine/schedule.ts'
import {
  type Battle,
  type EnemyAct,
  type EnemyForm,
  FOE,
  finalStrike,
  type TurnLog
} from './engine.ts'
import type { StatusId } from './statuses.ts'

export type FoeTurn = { form: EnemyForm; act: EnemyAct; blocked?: StatusId }
// The last turn may have both a scheduled move and the final strike.
export type FoeTiming = number | 'final'

/** Previews keep both sides alive. In a completed battle only show a strike that happened. */
export function hasFinalStrike(last: TurnLog) {
  return (
    !last.after.hp.includes(0) || last.events.some((event) => event.type === 'act' && event.final)
  )
}

/** Actual enemy turns so far, then the current form's schedule if nothing interferes. */
export function foeTurns(battle: Battle, total: number, played: readonly TurnLog[] = []) {
  const turns = new Map<FoeTiming, FoeTurn>()
  for (const [i, turn] of played.entries()) {
    const action = turn.effects[FOE]
    if (!action) continue

    // The action snapshot is taken after the ally acts and before poison or counters
    // can change the form again. Only a continuing form inherits the previous index.
    const previous = played[i - 1]?.after
    const index = previous?.form === action.form ? previous.act : 0
    const form = battle.forms[action.form]
    const move: FoeTurn = { form, act: form.acts[index] }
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
      const act = schedule.advance()
      if (act) turns.set(at, { form, act })
    }
  }
  turns.set('final', { form, act: finalStrike })
  return turns
}

type Slot = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
export type DropTarget = { index: number; kind: 'before' | 'swap' | 'after' }

/** Use the card edges as well as the narrow gaps, especially on touch screens. */
export function dropTarget(
  slots: readonly Slot[],
  count: number,
  x: number,
  y: number
): DropTarget | null {
  let nearest = -1
  let distance = Infinity
  for (const [i, { left, top, width, height }] of slots.entries()) {
    const dx = x - left - width / 2
    const dy = y - top - height / 2
    if (Math.abs(dx) > width / 2 + 14 || Math.abs(dy) > height / 2 + 10) continue
    const d = Math.hypot(dx, dy)
    if (d < distance) {
      nearest = i
      distance = d
    }
  }
  if (nearest < 0 || !count) return null
  if (nearest >= count) return { index: count - 1, kind: 'after' }

  const { left, width } = slots[nearest]
  const edge = width * 0.22
  if (x < left + edge) return { index: nearest, kind: 'before' }
  if (x > left + width - edge) return { index: nearest, kind: 'after' }
  return { index: nearest, kind: 'swap' }
}

/** Both edges next to the source card leave it in place. */
export function dropIndex(from: number, { index, kind }: DropTarget) {
  if (kind === 'swap') return index
  // Removing the source shifts every gap to its right one place left.
  const gap = kind === 'before' ? index : index + 1
  return gap > from ? gap - 1 : gap
}

export type LineupDrop = DropTarget | { kind: 'remove' }

/** The indicator and the edit on release must agree, including the gaps that do nothing.
 * Only stages with a bench supply a removal boundary, just above the lineup heading. */
export function lineupDrop({
  slots,
  count,
  from,
  x,
  y,
  removeAbove
}: {
  slots: readonly Slot[]
  count: number
  from: number
  x: number
  y: number
  removeAbove?: number
}): LineupDrop | null {
  const target = dropTarget(slots, count, x, y)
  if (target) return dropIndex(from, target) === from ? null : target
  return removeAbove !== undefined && y < removeAbove ? { kind: 'remove' } : null
}

export function reorder(order: string[], from: number, target: LineupDrop) {
  if (target.kind === 'remove') return order.filter((_, index) => index !== from)
  const to = dropIndex(from, target)
  if (from === to) return order
  const next = [...order]
  if (target.kind === 'swap') {
    next[to] = order[from]
    next[from] = order[to]
  } else {
    next.splice(from, 1)
    next.splice(to, 0, order[from])
  }
  return next
}
