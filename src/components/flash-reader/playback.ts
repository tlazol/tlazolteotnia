type Playback = { index: number; direction: 'forward' | 'back'; playing: boolean }

export const initialPlayback: Playback = { index: 0, direction: 'forward', playing: false }

export type PlaybackAction =
  | { type: 'play' | 'pause' | 'toggle' }
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'seek'; index: number }
  | { type: 'elapsed'; index: number }

// Null durations hold media and code on screen. The position just past the last
// card is the end screen and is reachable by every navigation method.
export function reducePlayback(
  state: Playback,
  action: PlaybackAction,
  durations: readonly (number | null)[]
): Playback {
  const end = durations.length
  const waiting = durations[state.index] === null
  function move(next: number, playing: boolean): Playback {
    const index = Math.max(0, Math.min(end, next))
    return {
      index,
      playing: index < end && playing,
      direction: index < state.index ? 'back' : 'forward'
    }
  }

  switch (action.type) {
    case 'elapsed':
      // A manual move or pause can arrive before an already queued finish event.
      if (action.index !== state.index || !state.playing || waiting) return state
      return move(state.index + 1, true)
    case 'seek':
      return move(action.index, false)
    case 'step': {
      const next = state.index + action.delta
      if (next < 0 || next > end) return state
      return move(next, waiting && action.delta > 0 && state.playing)
    }
    case 'toggle':
      if (state.index === end) return { ...initialPlayback, playing: true }
      if (waiting) return move(state.index + 1, true)
      return { ...state, playing: !state.playing }
    case 'play':
      return { ...state, playing: state.index < end }
    case 'pause':
      return state.playing ? { ...state, playing: false } : state
  }
}
