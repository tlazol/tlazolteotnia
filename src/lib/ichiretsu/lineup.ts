import { type Battle, type EnemyAct, type EnemyForm, FOE, type TurnLog } from './engine.ts'
import type { StatusId } from './statuses.ts'

export type FoeTurn = { form: EnemyForm; act: EnemyAct; blocked?: StatusId }

/** Actual enemy turns so far, then the current form's schedule if nothing interferes. */
export function foeTurns(battle: Battle, total: number, played: readonly TurnLog[] = []) {
  const turns = new Map<number, FoeTurn>()
  let form = battle.forms[0]
  let index = 0
  for (const [i, turn] of played.entries()) {
    let move: FoeTurn | undefined
    for (const event of turn.events) {
      // A form can change before the enemy acts or after it, e.g. from poison.
      if (event.type === 'form' && !move) {
        form = battle.forms[event.form]
        index = 0
      } else if (event.type === 'act' && event.team === FOE) {
        move = { form, act: form.acts[index] }
      } else if (event.type === 'blocked' && event.team === FOE && move) {
        move.blocked = event.by
      }
    }
    if (move) turns.set(i + 1, move)
    form = battle.forms[turn.after.form]
    index = turn.after.act
  }

  if (!form.acts.length) return turns
  let wait = played.at(-1)?.after.wait ?? form.acts[0].wait
  for (let at = played.length + 1; at <= total; at++) {
    if (--wait > 0) continue
    turns.set(at, { form, act: form.acts[index] })
    index = (index + 1) % form.acts.length
    wait = form.acts[index].wait
  }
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

export function reorder(order: string[], from: number, { index, kind }: DropTarget) {
  if (from === index) return order
  const next = [...order]
  if (kind === 'swap') {
    next[index] = order[from]
    next[from] = order[index]
  } else {
    // Removing the source shifts every gap to its right one place left.
    const gap = kind === 'before' ? index : index + 1
    const to = gap > from ? gap - 1 : gap
    if (to === from) return order
    next.splice(from, 1)
    next.splice(to, 0, order[from])
  }
  return next
}
