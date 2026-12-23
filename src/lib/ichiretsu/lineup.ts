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
