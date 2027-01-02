import type { AttackSound } from './attack-style.ts'
import { lookOf } from './battle-art.ts'
import type { BattleEvent } from './engine.ts'
import slashUrl from './sounds/slash.ogg?url&no-inline'
import strikeUrl from './sounds/strike.mp3?url&no-inline'
import { statuses } from './statuses.ts'

// Almost everything is synthesized. Only these two are recordings; docs/buff-de-buff.md has the sources.
const recordings: Record<AttackSound, { url: string; volume: number }> = {
  slash: { url: slashUrl, volume: 0.1 },
  strike: { url: strikeUrl, volume: 0.4 }
}
type Take = { buffer: AudioBuffer; from: number }
const takes = new Map<AttackSound, Take | 'loading'>()

let context: AudioContext | null = null
let noise: AudioBuffer | null = null
let output: GainNode | null = null

/** Browsers only allow sound after a tap, so this runs from a button. */
export function wakeSound() {
  if (typeof AudioContext === 'undefined') return
  context ??= new AudioContext()
  void context.resume()
  if (!output) {
    output = context.createGain()
    output.connect(context.destination)
  }
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  for (const name of ['slash', 'strike'] as const) void load(context, name)
}

/** Players with the sound off never download these. A failed download retries on the next tap. */
async function load(ctx: AudioContext, name: AttackSound) {
  if (takes.has(name)) return
  takes.set(name, 'loading')
  try {
    const response = await fetch(recordings[name].url)
    if (!response.ok) throw new Error(`${response.status}`)
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    // Skip the silence at the start. How much an MP3 has depends on the browser.
    const first = buffer.getChannelData(0).findIndex((level) => Math.abs(level) > 0.02)
    takes.set(name, { buffer, from: Math.max(0, first) / buffer.sampleRate })
  } catch {
    takes.delete(name)
  }
}

export function muteSound() {
  if (!output || !context) return
  // Fade the entire cue, including scheduled notes. A new tap gets a fresh bus.
  output.gain.setTargetAtTime(0, context.currentTime, 0.003)
  output = null
}

// Schedule all layers from the same sample clock. At 4× leave a little more
// room for the ear to hear the pitch, and soften the overlapping tails.
function cue(ctx: AudioContext, bus: GainNode, hiss: AudioBuffer, speed: number) {
  const start = ctx.currentTime
  const scale = 1 / Math.min(speed, 2.5)
  function sound(
    type: OscillatorType | 'noise',
    from: number,
    to: number,
    seconds: number,
    volume: number,
    delay = 0
  ) {
    const at = start + delay / speed
    const end = at + seconds * scale
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume * Math.sqrt(scale), at + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    gain.connect(bus)

    function sweep(pitch: AudioParam) {
      pitch.setValueAtTime(from, at)
      pitch.exponentialRampToValueAtTime(to, end)
    }
    if (type === 'noise') {
      const burst = ctx.createBufferSource()
      burst.buffer = hiss
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      sweep(filter.frequency)
      burst.connect(filter).connect(gain)
      burst.start(at, 0, end - at)
    } else {
      const wave = ctx.createOscillator()
      wave.type = type
      sweep(wave.frequency)
      wave.connect(gain)
      wave.start(at)
      wave.stop(end)
    }
  }

  function notes(pitches: number[], step: number, span = 0.18, volume = 0.045) {
    for (const [i, pitch] of pitches.entries())
      sound('triangle', pitch, pitch, span, volume, i * step)
  }

  /** Returns false until the recording has loaded. */
  function play(name: AttackSound, pitch: number, force: number) {
    const take = takes.get(name)
    if (!take || take === 'loading') return false
    const gain = ctx.createGain()
    gain.gain.value = recordings[name].volume * force * Math.sqrt(scale)
    const source = ctx.createBufferSource()
    source.buffer = take.buffer
    source.playbackRate.value = pitch * scale ** -0.3
    source.connect(gain).connect(bus)
    source.start(start, take.from)
    return true
  }
  return { sound, notes, play }
}

/**
 * `chain` counts the hits already landed in this action. Each one rings a step higher.
 * `attack` is the recording for whoever is acting. Only physical hits use it.
 */
export function playEvent(event: BattleEvent, speed = 1, chain = 0, attack?: AttackSound) {
  if (!context || !noise || !output) return
  // The scene takes its time for a flash of insight, whatever the speed.
  const pace = event.type === 'spark' ? 1 : speed
  const { sound, notes, play } = cue(context, output, noise, pace)
  switch (event.type) {
    case 'act':
      if (event.team === 0) return sound('triangle', 340, 620, 0.09, 0.026)
      sound('noise', 450, 2200, 0.3, 0.07)
      sound('sawtooth', 98, 196, 0.25, 0.04)
      return sound('square', 147, 110, 0.14, 0.029, 0.1)
    case 'spark':
      sound('sine', 1047, 2093, 0.1, 0.05)
      return notes([1319, 2093, 2637], 0.075, 0.55, 0.06)
    case 'hit': {
      if (event.result === 'miss') return sound('noise', 3200, 340, 0.2, 0.09)
      if (event.result === 'reflected') notes([1568, 2093], 0.036)
      if (event.amount === 0) return notes([784, 1175, 784], 0.025)
      const heavy = event.amount >= 60 || event.hp === 0
      sound('sine', heavy ? 165 : 240, 44, heavy ? 0.4 : 0.19, 0.09)
      if (heavy) sound('noise', 900, 60, 0.55, 0.13)
      if (chain) notes([587 * 2 ** (Math.min(chain, 16) / 6)], 0, 0.16, 0.05)
      const pitch = (heavy ? 0.85 : 1) * 1.02 ** Math.min(chain, 16)
      const physical = event.natures.includes('physical')
      if (physical && !(attack && play(attack, pitch, heavy ? 1.4 : 1))) {
        sound('noise', 4500, 700, 0.13, 0.11)
        sound('square', heavy ? 145 : 310, 60, heavy ? 0.25 : 0.11, 0.038)
      }
      switch (lookOf(event)) {
        case 'fire':
          sound('noise', 1700, 120, 0.42, 0.16)
          return sound('sawtooth', 190, 48, 0.28, 0.043)
        case 'ice':
          sound('noise', 5800, 2600, 0.11, 0.06)
          return notes([2093, 1568, 2349, 1319], 0.028, 0.19, 0.034)
        case 'bolt':
          sound('noise', 5800, 170, 0.26, 0.12)
          for (let i = 0; i < 3; i++) sound('sawtooth', 1540, 95, 0.065, 0.039, i * 0.043)
          return
        case 'holy':
          sound('sine', 523, 523, 0.42, 0.052)
          return notes([784, 1047, 1319, 1568], 0.038, 0.31)
        case 'dark':
          sound('sawtooth', 210, 40, 0.37, 0.043)
          return sound('triangle', 420, 65, 0.3, 0.055, 0.045)
        case 'magic':
          sound('noise', 1200, 6400, 0.24, 0.05)
          return notes([659, 988, 1319, 1760], 0.03, 0.24, 0.04)
        case 'mind':
          // Two tones a hair apart beat against each other.
          sound('sine', 698, 466, 0.44, 0.05)
          sound('sine', 716, 474, 0.44, 0.05)
          return sound('triangle', 233, 175, 0.34, 0.045, 0.05)
      }
      return
    }
    case 'hurt':
      if (event.by === 'bomb' || event.by === 'doom') {
        sound('noise', 3200, 90, 0.62, 0.16)
        sound('sine', 128, 38, 0.5, 0.11)
        return sound('sawtooth', 110, 28, 0.4, 0.048)
      }
      sound('sawtooth', 260, 90, 0.1, 0.036)
      return sound('triangle', 370, 185, 0.12, 0.036, 0.04)
    case 'heal':
      return notes([523, 659, 784, 1047], 0.052, 0.24, event.amount ? 0.055 : 0.025)
    case 'status':
      if (statuses[event.status].kind === 'buff') {
        sound('sine', 390, 1175, 0.23, 0.038)
        return notes([587, 880, 1175], 0.041)
      }
      sound('sawtooth', 440, 98, 0.21, 0.023)
      return notes([523, 370, 262], 0.045)
    case 'resist':
      sound('noise', 2900, 4600, 0.12, 0.075)
      return notes([1175, 1760], 0.03, 0.23)
    case 'blocked':
      sound('square', 196, 124, 0.1, 0.035)
      return sound('square', 196, 124, 0.11, 0.035, 0.09)
    case 'note':
      return notes([523, 784], 0.04, 0.12, 0.024)
    case 'form':
      sound('noise', 3900, 140, 0.56, 0.11)
      sound('sawtooth', 140, 35, 0.54, 0.051)
      sound('triangle', 110, 880, 0.4, 0.059, 0.27)
      return sound('sine', 150, 38, 0.34, 0.1, 0.8)
  }
}

/** What the menus answer with. Silent until the player has turned the sound on. */
export function playTap(kind: 'pick' | 'go' | 'back' | 'lift' | 'drop' | 'cross') {
  if (!context || !noise || !output) return
  const { sound, notes } = cue(context, output, noise, 1)
  switch (kind) {
    case 'pick':
      sound('noise', 5200, 2800, 0.035, 0.05)
      return sound('triangle', 1175, 1568, 0.06, 0.03)
    case 'go':
      sound('noise', 2400, 160, 0.3, 0.11)
      sound('sine', 185, 52, 0.32, 0.1)
      return notes([392, 587, 784], 0.045, 0.26, 0.045)
    case 'back':
      sound('noise', 2200, 700, 0.07, 0.05)
      return sound('triangle', 740, 392, 0.1, 0.035)
    case 'lift':
      return sound('triangle', 440, 740, 0.07, 0.035)
    case 'drop':
      sound('noise', 3000, 800, 0.05, 0.07)
      return sound('sine', 260, 92, 0.12, 0.08)
    case 'cross':
      return sound('noise', 420, 3400, 0.19, 0.05)
  }
}

/** A level gained: a gleam that shoots up, and the ring it leaves behind. */
export function playLevelUp() {
  if (!context || !noise || !output) return
  const { sound } = cue(context, output, noise, 1)
  sound('square', 2093, 2093, 0.045, 0.016)
  sound('sine', 1047, 4186, 0.34, 0.07, 0.05)
  sound('noise', 2400, 9000, 0.3, 0.05, 0.05)
  sound('triangle', 3136, 3136, 0.8, 0.04, 0.16)
  sound('sine', 4186, 4186, 0.95, 0.026, 0.2)
}

export function playEnd(won: boolean, speed = 1) {
  if (!context || !noise || !output) return
  const { sound, notes } = cue(context, output, noise, Math.min(2, speed))
  if (won) {
    sound('noise', 2600, 45, 1, 0.2)
    sound('sine', 130, 28, 0.8, 0.13)
    notes([523, 659, 784, 1047], 0.115, 0.32, 0.07)
    sound('square', 262, 262, 0.39, 0.024)
    sound('triangle', 784, 784, 0.54, 0.047, 0.345)
    sound('triangle', 523, 523, 0.54, 0.054, 0.345)
  } else {
    notes([330, 262, 196], 0.13, 0.36, 0.063)
    sound('triangle', 165, 82, 0.55, 0.05)
  }
}
