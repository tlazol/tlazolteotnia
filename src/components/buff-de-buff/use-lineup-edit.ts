import {
  type ButtonHTMLAttributes,
  type PointerEvent,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { dragViewport, type LineupDrop, lineupDrop, reorder } from '#/lib/buff-de-buff/lineup'
import { playTap } from '#/lib/buff-de-buff/sound'

const DRAG_DISTANCE = 7
type Point = { x: number; y: number }
type Press = Point & { pointerId: number; frame?: number }
export type Drag = Point & { id: string; drop: LineupDrop | null }

type Editor = {
  lineRef: RefObject<HTMLOListElement | null>
  order: string[]
  picking: boolean
  playing: boolean
  selected?: string
  inspect: (selection: { kind: 'unit'; id: string } | null) => void
  change: (next: string[]) => void
  /** The ally just put down, or nothing once another is picked up. */
  place: (id?: string) => void
}

// Read slot positions after scrolling. Only keep scrolling while the list actually moved.
function measureDrop(
  line: HTMLOListElement,
  pointer: Point & { from: number; count: number },
  picking: boolean,
  preview: boolean
) {
  const viewport = line.scrollHeight > line.clientHeight ? line.getBoundingClientRect() : undefined
  const { inside, scroll } = dragViewport(pointer.y, viewport)
  const before = line.scrollTop
  if (preview && scroll) line.scrollTop += scroll
  const drop = lineupDrop({
    ...pointer,
    slots: inside
      ? Array.from(line.querySelectorAll('[data-slot]'), (slot) => slot.getBoundingClientRect())
      : [],
    removeAbove: picking ? line.closest('.bdb-lineup')?.getBoundingClientRect().top : undefined
  })
  return { drop, scrolled: before !== line.scrollTop }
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
  place
}: Editor) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const press = useRef<Press | null>(null)
  // A click can arrive after pointer capture was lost. Keyboard clicks always count.
  const dragged = useRef(false)

  const clear = useCallback((event?: PointerEvent) => {
    const start = press.current
    if (!start || (event && event.pointerId !== start.pointerId)) return
    if (start.frame !== undefined) cancelAnimationFrame(start.frame)
    press.current = null
    setDrag(null)
  }, [])

  // Another input may change the lineup or start playback mid-gesture.
  useLayoutEffect(() => clear, [order, playing, clear])

  const controls = useCallback(
    (slot: number) => {
      const id = order[slot]

      function track(event: PointerEvent, released: boolean) {
        const start = press.current
        const line = lineRef.current
        if (!line || !start || start.pointerId !== event.pointerId) return
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const { clientX: x, clientY: y } = event
        if (!dragged.current) {
          if (Math.hypot(x - start.x, y - start.y) < DRAG_DISTANCE) {
            if (released) clear()
            return
          }
          dragged.current = true
          playTap('lift')
          place()
          if (selected && selected !== id) inspect({ kind: 'unit', id })
        }

        const pointer = { x, y, from: slot, count: order.length }
        // Release uses the final pointer coordinates even if a preview is still pending.
        if (released) {
          clear()
          const { drop } = measureDrop(line, pointer, picking, false)
          playTap('drop')
          if (drop) change(reorder(order, slot, drop))
          if (drop?.kind !== 'remove') place(id)
          return
        }
        const preview = () => {
          const { drop, scrolled } = measureDrop(line, pointer, picking, true)
          setDrag({ id, x, y, drop })
          start.frame = scrolled ? requestAnimationFrame(preview) : undefined
        }
        if (start.frame !== undefined) cancelAnimationFrame(start.frame)
        start.frame = requestAnimationFrame(preview)
      }

      return {
        onPointerDown(event) {
          if (playing || press.current || event.button !== 0 || !event.isPrimary) return
          event.currentTarget.setPointerCapture(event.pointerId)
          press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
          dragged.current = false
        },
        onPointerMove: (event) => track(event, false),
        onPointerUp: (event) => track(event, true),
        onPointerCancel: clear,
        onLostPointerCapture: clear,
        onClick(event) {
          if (!dragged.current || event.detail === 0)
            inspect(selected === id ? null : { kind: 'unit', id })
        },
        onKeyDown(event) {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
          if (playing || !step) return
          event.preventDefault()
          const index = slot + step
          if (index < 0 || index >= order.length) return
          playTap('drop')
          change(reorder(order, slot, { index, kind: 'swap' }))
          place(id)
        }
      } satisfies ButtonHTMLAttributes<HTMLButtonElement>
    },
    [order, lineRef, playing, picking, selected, inspect, change, place, clear]
  )

  return { drag, controls }
}
