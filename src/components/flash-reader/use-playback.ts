import { type RefObject, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { type FlashCard, type FlashSpeed, getFlashTimeline } from '#/lib/flash-reader'
import { initialPlayback, type PlaybackAction, reducePlayback } from './playback'

const speedOrder: FlashSpeed[] = ['slow', 'normal', 'fast']
const speedStorageKey = 'flash-reader-speed'

function storedSpeed(): FlashSpeed {
  try {
    const value = localStorage.getItem(speedStorageKey)
    return speedOrder.find((speed) => speed === value) ?? 'normal'
  } catch {
    return 'normal'
  }
}

export function usePlayback(cards: FlashCard[], transcript: RefObject<HTMLDetailsElement | null>) {
  const [speed, setSpeed] = useState<FlashSpeed>('normal')
  const [motion, setMotion] = useState(false)
  const timeline = useMemo(() => getFlashTimeline(cards, speed), [cards, speed])
  const [state, dispatch] = useReducer(
    (current: typeof initialPlayback, action: PlaybackAction) =>
      reducePlayback(current, action, timeline.durations),
    initialPlayback
  )
  const exposure = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | null>(null)
  const duration = timeline.durations[state.index]
  const timed = typeof duration === 'number'

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => {
      setMotion(!preference.matches)
      if (preference.matches) dispatch({ type: 'pause' })
    }
    const pauseWhenHidden = () => {
      if (document.hidden) dispatch({ type: 'pause' })
    }
    setSpeed(storedSpeed())
    syncMotion()
    if (!preference.matches && !document.hidden && !transcript.current?.open) {
      dispatch({ type: 'play' })
    }
    preference.addEventListener('change', syncMotion)
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      preference.removeEventListener('change', syncMotion)
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [transcript])

  // The exposure meter is the clock. Keeping a fixed timeline and changing its
  // rate preserves elapsed progress through both pauses and speed changes.
  useEffect(() => {
    if (!timed || !exposure.current) return
    const clock = exposure.current.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 1000, fill: 'forwards' }
    )
    clock.pause()
    clock.onfinish = () => {
      if (!document.hidden && !transcript.current?.open)
        dispatch({ type: 'elapsed', index: state.index })
    }
    animation.current = clock
    return () => {
      clock.onfinish = null
      clock.cancel()
      animation.current = null
    }
  }, [state.index, timed, transcript])

  useEffect(() => {
    const clock = animation.current
    if (!clock || !duration) return
    clock.playbackRate = 1000 / duration
    if (state.playing) clock.play()
    else clock.pause()
  }, [state.index, state.playing, duration])

  function changeSpeed() {
    const next = speedOrder[(speedOrder.indexOf(speed) + 1) % speedOrder.length]
    setSpeed(next)
    try {
      localStorage.setItem(speedStorageKey, next)
    } catch {
      // The new speed still applies to this reader when storage is unavailable.
    }
  }

  return {
    ...state,
    dispatch,
    exposure,
    motion,
    speed,
    changeSpeed,
    waiting: duration === null,
    remainingMs: timeline.remainingMs[state.index]
  }
}

export type SlidePlayback = ReturnType<typeof usePlayback>
