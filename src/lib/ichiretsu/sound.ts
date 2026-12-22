import type { BattleEvent } from './engine.ts'
import { statuses } from './statuses.ts'

// Every sound is a short synthesized blip, so there is nothing to download.
let context: AudioContext | null = null

function tone(
  from: number,
  to: number,
  span: number,
  type: OscillatorType = 'square',
  volume = 0.05,
  delay = 0
) {
  if (!context) return
  const at = context.currentTime + delay
  const wave = context.createOscillator()
  const gain = context.createGain()
  wave.type = type
  wave.frequency.setValueAtTime(from, at)
  wave.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + span)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + span)
  wave.connect(gain).connect(context.destination)
  wave.start(at)
  wave.stop(at + span)
}

/** Browsers only allow sound after a tap, so this runs from a button. */
export function wakeSound() {
  context ??= new AudioContext()
  void context.resume()
}

export function playEvent(event: BattleEvent) {
  switch (event.type) {
    case 'hit':
      if (event.result === 'miss') return tone(900, 500, 0.06, 'triangle', 0.03)
      tone(event.amount >= 60 ? 180 : 320, 50, event.amount >= 60 ? 0.3 : 0.1, 'square', 0.06)
      if (event.element) tone(700, 1400, 0.1, 'triangle', 0.03)
      return
    case 'hurt':
      return event.by === 'bomb' || event.by === 'doom'
        ? tone(140, 30, 0.5, 'sawtooth', 0.09)
        : tone(240, 120, 0.09, 'sawtooth', 0.03)
    case 'heal':
      tone(520, 780, 0.12, 'sine', 0.05)
      return tone(780, 1040, 0.14, 'sine', 0.04, 0.08)
    case 'status':
      return statuses[event.status].kind === 'buff'
        ? tone(440, 880, 0.12, 'triangle', 0.05)
        : tone(420, 180, 0.14, 'triangle', 0.05)
    case 'form':
      return tone(90, 40, 0.6, 'sawtooth', 0.09)
  }
}

export function playEnd(won: boolean) {
  const notes = won ? [523, 659, 784, 1047] : [330, 262, 196]
  for (const [i, note] of notes.entries())
    tone(note, note, won ? 0.22 : 0.3, 'triangle', 0.07, i * 0.13)
}
