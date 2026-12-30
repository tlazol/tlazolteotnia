import { statusIndex as I, type StatusId, statusCount, statuses, statusIds } from '../statuses.ts'
import type { Fuse, StatusAmounts } from './model.ts'

const MAX_AMOUNT = 9999
export const isFuse = statusIds.map((id) => !!statuses[id].fuse)
const timed = statusIds.map((id, i) => statuses[id].decay === 'turn' && !isFuse[i])
export const isDebuff = statusIds.map((id) => statuses[id].kind === 'debuff')
const indices = statusIds.map((id) => I[id])
export const BUFFS = indices.filter((i) => !isDebuff[i])
export const DEBUFFS = indices.filter((i) => isDebuff[i])

type Burning = { i: number; left: number; fresh: boolean; by?: number }
const isDue = ({ left, fresh }: Burning) => left === 1 && !fresh

/** Values, first-turn flags and timers always travel together, even during a swap. */
export class StatusSet {
  private readonly amounts = new Int16Array(statusCount)
  private readonly fresh = new Set<number>()
  // Only a few timers are running at once. Keep the end-of-turn scan independent
  // of the size of the glossary, even over millions of solver runs.
  private readonly timers: number[] = []
  // One entry per grant, the soonest of its kind first. `amounts` repeats that soonest one,
  // so whoever only asks whether a status is there never has to look here.
  private fuses: Burning[] = []

  constructor(initial?: StatusAmounts) {
    for (const id in initial) {
      const i = I[id as StatusId]
      const n = initial[id as StatusId] ?? 0
      if (isFuse[i]) this.light(i, n, undefined, false)
      else this.amounts[i] = n
      if (timed[i]) this.timers.push(i)
    }
  }

  get runningTimers(): readonly number[] {
    return this.timers
  }

  // These operations only inspect or move values. BattleState records which
  // ones actually contributed to an action, including the charge just spent.
  get(i: number) {
    return this.amounts[i]
  }

  remove(i: number) {
    const n = this.amounts[i]
    this.amounts[i] = 0
    return n
  }

  reduce(i: number, amount = 1) {
    this.amounts[i] = Math.max(0, this.amounts[i] - amount)
  }

  clear(indices: readonly number[]) {
    for (const i of indices) this.amounts[i] = 0
    if (this.burning) this.fuses = this.fuses.filter(({ i }) => this.amounts[i])
  }

  get burning() {
    return this.fuses.length > 0
  }

  /** Start one more clock beside those of the same kind. A new one skips its first tick. */
  light(i: number, left: number, by?: number, fresh = true) {
    const later = this.fuses.findIndex((fuse) => fuse.i === i && fuse.left > left)
    this.fuses.splice(later < 0 ? this.fuses.length : later, 0, { i, left, fresh, by })
    this.showSoonest(i)
  }

  /** The turns left on each of this kind. */
  clocks(i: number) {
    return this.fuses.filter((fuse) => fuse.i === i).map(({ left }) => left)
  }

  /** How many of this kind go off at the end of this turn. */
  due(i: number) {
    let n = 0
    for (const fuse of this.fuses) if (fuse.i === i && isDue(fuse)) n++
    return n
  }

  burnOut(i: number) {
    const at = this.fuses.findIndex((fuse) => fuse.i === i && isDue(fuse))
    if (at >= 0) this.fuses.splice(at, 1)
    this.showSoonest(i)
  }

  /** Everything there is of a status, as one amount per grant. */
  take(i: number) {
    if (!isFuse[i]) {
      const n = this.remove(i)
      return n ? [n] : []
    }
    const clocks = this.clocks(i)
    this.clear([i])
    return clocks
  }

  /** Turn all of one kind into the other. */
  trade(a: number, b: number, by?: number) {
    for (const fuse of this.fuses) {
      if (fuse.i !== a && fuse.i !== b) continue
      fuse.i = fuse.i === a ? b : a
      fuse.fresh = false
      fuse.by = by
    }
    this.showSoonest(a)
    this.showSoonest(b)
  }

  /** Whoever moves a whole set to the other side is where its fuses come from now. */
  claim(by?: number) {
    for (const fuse of this.fuses) fuse.by = by
  }

  private showSoonest(i: number) {
    this.amounts[i] = this.fuses.find((fuse) => fuse.i === i)?.left ?? 0
  }

  // Growth after a venom tick isn't a new grant and has no grant cap.
  growVenom() {
    this.amounts[I.venom]++
  }

  set(i: number, n: number) {
    const value = Math.min(MAX_AMOUNT, Math.max(0, n))
    // A cleared timer may have been started again before the end of this turn.
    if (timed[i] && value && !this.amounts[i] && !this.timers.includes(i)) this.timers.push(i)
    this.amounts[i] = value
    return value
  }

  // Extending a running effect doesn't restart its first turn.
  protectFirstTurn(i: number) {
    if (!this.amounts[i]) this.fresh.add(i)
  }

  ready(i: number) {
    if (!this.amounts[i]) return false
    if (isFuse[i]) return this.fuses.some((fuse) => fuse.i === i && !fuse.fresh)
    return !this.fresh.has(i)
  }

  // Stop freezes other timers immediately. The turn that granted it still
  // ends first-turn protection for everything granted alongside it.
  tickStop() {
    if (this.fresh.has(I.stop)) {
      this.fresh.clear()
      for (const fuse of this.fuses) fuse.fresh = false
    } else this.amounts[I.stop]--
  }

  tick() {
    let kept = 0
    for (const i of this.timers) {
      if (this.ready(i)) this.amounts[i]--
      if (this.amounts[i]) this.timers[kept++] = i
    }
    this.timers.length = kept
    if (this.fresh.size) this.fresh.clear()

    if (!this.burning) return
    for (const fuse of this.fuses) {
      if (fuse.fresh) fuse.fresh = false
      else fuse.left--
    }
    for (const { i } of this.fuses) this.showSoonest(i)
  }

  fuseSnapshot(): Fuse[] {
    return this.fuses.map(({ i, left, by }) => ({ id: statusIds[i], n: left, by }))
  }

  snapshot(): StatusAmounts {
    const found: StatusAmounts = {}
    for (let i = 0; i < statusCount; i++) if (this.amounts[i]) found[statusIds[i]] = this.amounts[i]
    return found
  }
}
