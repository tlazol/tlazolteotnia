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

/** Clipped rows cannot catch a drop outside the list. A finger resting near
 * either edge reveals the next row four pixels per frame. */
export function dragViewport(y: number, clip?: Pick<DOMRect, 'top' | 'bottom'>) {
  if (!clip) return { inside: true, scroll: 0 }
  if (y < clip.top || y > clip.bottom) return { inside: false, scroll: 0 }
  const scroll = y < clip.top + 12 ? -4 : y > clip.bottom - 12 ? 4 : 0
  return { inside: true, scroll }
}
