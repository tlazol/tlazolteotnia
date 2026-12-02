import { describe, expect, it } from 'vitest'
import { initialPlayback, reducePlayback } from '../src/components/flash-reader/playback'

const durations = [2000, null, 4000]
const playing = { ...initialPlayback, playing: true }
const waiting = { ...playing, index: 1 }

describe('slide playback', () => {
  it('hands over to the reader after a manual move even when the previous timer finishes', () => {
    const next = reducePlayback(playing, { type: 'step', delta: 1 }, durations)
    expect(next).toMatchObject({ index: 1, playing: false })
    expect(reducePlayback(next, { type: 'elapsed', index: 0 }, durations)).toBe(next)
  })

  it('keeps the current card on a late finish after pause or a seek', () => {
    const paused = reducePlayback(playing, { type: 'pause' }, durations)
    expect(reducePlayback(paused, { type: 'elapsed', index: 0 }, durations)).toBe(paused)
    const sought = reducePlayback(playing, { type: 'seek', index: 2 }, durations)
    const resumed = reducePlayback(sought, { type: 'toggle' }, durations)
    expect(reducePlayback(resumed, { type: 'elapsed', index: 0 }, durations)).toBe(resumed)
  })

  it('holds a media card and preserves the previous play mode on a manual step past it', () => {
    expect(reducePlayback(waiting, { type: 'elapsed', index: 1 }, durations)).toBe(waiting)
    expect(reducePlayback(waiting, { type: 'step', delta: 1 }, durations)).toMatchObject({
      index: 2,
      playing: true
    })
    const paused = { ...waiting, playing: false }
    expect(reducePlayback(paused, { type: 'step', delta: 1 }, durations).playing).toBe(false)
    expect(reducePlayback(paused, { type: 'toggle' }, durations)).toMatchObject({
      index: 2,
      playing: true
    })
  })

  it('stops at the end, can step back from it, and replays from the cover', () => {
    const last = { ...playing, index: durations.length - 1 }
    const end = reducePlayback(last, { type: 'elapsed', index: last.index }, durations)
    expect(end).toMatchObject({ index: durations.length, playing: false })
    expect(reducePlayback(end, { type: 'step', delta: 1 }, durations)).toBe(end)
    expect(reducePlayback(end, { type: 'step', delta: -1 }, durations)).toEqual({
      index: last.index,
      playing: false,
      direction: 'back'
    })
    expect(reducePlayback(end, { type: 'toggle' }, durations)).toEqual(playing)
  })
})
