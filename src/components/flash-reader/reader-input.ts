import { type Dispatch, type DOMAttributes, type KeyboardEvent, useRef } from 'react'
import type { PlaybackAction } from './playback'

const nativeInput = 'a, input, select, textarea, iframe, [contenteditable="true"]'

export function readerShortcut(event: KeyboardEvent): PlaybackAction | undefined {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.nativeEvent.isComposing ||
    !(event.target instanceof Element) ||
    event.target.closest(`${nativeInput}, .flash-card__block`)
  )
    return

  switch (event.key) {
    case ' ':
      if (event.target.closest('button')) return
      return event.repeat ? undefined : { type: 'toggle' }
    case 'k':
      return event.repeat ? undefined : { type: 'toggle' }
    case 'ArrowRight':
    case 'l':
      return { type: 'step', delta: 1 }
    case 'ArrowLeft':
    case 'j':
      return { type: 'step', delta: -1 }
    default:
      return
  }
}

type Gesture = { x: number; y: number; index: number; scrollable: boolean }

export function useReaderGestures(
  index: number,
  allowSwipe: boolean,
  dispatch: Dispatch<PlaybackAction>
): DOMAttributes<HTMLDivElement> {
  const gesture = useRef<Gesture | null>(null)
  function start(x: number, y: number, target: EventTarget) {
    gesture.current = null
    // Give the reader time to select text or follow a link before this timed card advances.
    if (allowSwipe) dispatch({ type: 'pause' })
    if (!(target instanceof Element) || target.closest(`${nativeInput}, button`)) return
    if (target.closest('.flash-card__block') && !target.matches('img')) return
    const sheet = target.closest('.flash-reader__sheet')
    gesture.current = {
      x,
      y,
      index,
      scrollable: !!sheet && sheet.scrollHeight > sheet.clientHeight + 1
    }
  }

  function finish(x: number, y: number, stage: HTMLElement): boolean {
    const from = gesture.current
    gesture.current = null
    if (!from || from.index !== index || window.getSelection()?.type === 'Range') return false
    const dx = x - from.x
    const dy = y - from.y
    const vertical = Math.abs(dy) > Math.abs(dx)
    const travel = vertical ? dy : dx
    if (Math.abs(travel) < 10) {
      const { left, width } = stage.getBoundingClientRect()
      dispatch({ type: 'step', delta: x < left + width / 2 ? -1 : 1 })
      return true
    }
    if (!allowSwipe || (vertical && from.scrollable) || Math.abs(travel) < 48) return false
    dispatch({ type: 'step', delta: travel < 0 ? 1 : -1 })
    return true
  }

  // Touch events keep vertical swipes on short slides available alongside
  // browser scrolling on taller slides. Ignore the corresponding pointer events.
  return {
    onTouchStart(event) {
      gesture.current = null
      const touch = event.touches[0]
      if (event.touches.length === 1) start(touch.clientX, touch.clientY, event.target)
    },
    onTouchEnd(event) {
      const touch = event.changedTouches[0]
      if (event.touches.length === 0 && finish(touch.clientX, touch.clientY, event.currentTarget)) {
        if (event.cancelable) event.preventDefault()
      }
    },
    onTouchCancel() {
      gesture.current = null
    },
    onPointerDown(event) {
      if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0)
        start(event.clientX, event.clientY, event.target)
    },
    onPointerCancel(event) {
      if (event.pointerType !== 'touch') gesture.current = null
    },
    onPointerUp(event) {
      if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0)
        finish(event.clientX, event.clientY, event.currentTarget)
    }
  }
}
