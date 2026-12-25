import {
  type ButtonHTMLAttributes,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef
} from 'react'
import { type LineupDrop, lineupDrop, reorder } from '#/lib/ichiretsu/lineup'
import { playTap } from '#/lib/ichiretsu/sound'

const DRAG_DISTANCE = 7
type Press = { pointerId: number; x: number; y: number; frame?: number }
export type Drag = { id: string; x: number; y: number; drop: LineupDrop | null }

type Editor = {
  lineRef: RefObject<HTMLOListElement | null>
  order: string[]
  picking: boolean
  playing: boolean
  selected?: string
  inspect: (id: string | null) => void
  change: (next: string[]) => void
  setDrag: (drag: Drag | null) => void
}

/** All allies share one pointer capture. Moving the pointer only previews a drop,
 * so crossing a row never moves the other cards out from under the pointer. */
export function useLineupEdit({
  lineRef,
  order,
  picking,
  playing,
  selected,
  inspect,
  change,
  setDrag
}: Editor) {
  const press = useRef<Press | null>(null)
  // A click can arrive after pointer capture was lost. Keyboard clicks always count.
  const dragged = useRef(false)

  useEffect(() => {
    // Another input may have changed the lineup or started playback mid-gesture.
    if (!press.current) return
    press.current = null
    setDrag(null)
  }, [order, playing, setDrag])

  function capture(event: PointerEvent) {
    if (playing || event.button !== 0 || !event.isPrimary) return
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    dragged.current = false
  }

  function clearPress(event: PointerEvent) {
    if (event.pointerId !== press.current?.pointerId) return
    press.current = null
    setDrag(null)
  }

  function drag(event: PointerEvent, from: number) {
    const start = press.current
    const line = lineRef.current
    if (playing || !line || !start || start.pointerId !== event.pointerId) return
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { clientX: x, clientY: y } = event
    const id = order[from]
    if (!dragged.current) {
      if (Math.hypot(x - start.x, y - start.y) < DRAG_DISTANCE) return
      dragged.current = true
      playTap('lift')
      if (selected && selected !== id) inspect(id)
    }

    const released = event.type === 'pointerup'
    if (start.frame !== undefined) cancelAnimationFrame(start.frame)
    const update = () => {
      if (press.current !== start || lineRef.current !== line) return
      // On short screens, reveal the next row while the finger rests near an edge.
      // A clipped row must never catch a drop above or below the visible list.
      let inside = true
      if (line.scrollHeight > line.clientHeight) {
        const { top, bottom } = line.getBoundingClientRect()
        inside = y >= top && y <= bottom
        if (!released && inside) {
          const previous = line.scrollTop
          if (y < top + 12) line.scrollTop -= 4
          else if (y > bottom - 12) line.scrollTop += 4
          if (line.scrollTop !== previous) start.frame = requestAnimationFrame(update)
        }
      }
      const drop = lineupDrop({
        slots: inside
          ? Array.from(line.querySelectorAll('[data-slot]'), (slot) => slot.getBoundingClientRect())
          : [],
        count: order.length,
        from,
        x,
        y,
        removeAbove: picking ? line.closest('.hi-lineup')?.getBoundingClientRect().top : undefined
      })
      if (!released) setDrag({ id, x, y, drop })
      return drop
    }
    const drop = update()
    if (released) {
      clearPress(event)
      playTap('drop')
      if (drop) change(reorder(order, from, drop))
    }
  }

  return function controls(slot: number) {
    const id = order[slot]
    return {
      onPointerDown: capture,
      onPointerMove: (event) => drag(event, slot),
      onPointerUp: (event) => drag(event, slot),
      onPointerCancel: clearPress,
      onLostPointerCapture: clearPress,
      onClick(event) {
        if (!dragged.current || event.detail === 0) inspect(selected === id ? null : id)
      },
      onKeyDown(event) {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (playing || !step) return
        event.preventDefault()
        const index = slot + step
        if (index < 0 || index >= order.length) return
        playTap('drop')
        change(reorder(order, slot, { index, kind: 'swap' }))
      }
    } satisfies ButtonHTMLAttributes<HTMLButtonElement>
  }
}
