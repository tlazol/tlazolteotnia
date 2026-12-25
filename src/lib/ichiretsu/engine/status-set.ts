import { statusIndex as I, type StatusId, statusCount, statuses, statusIds } from '../statuses.ts'
import type { StatusAmounts } from './model.ts'

const MAX_AMOUNT = 9999
const timed = statusIds.map((id) => statuses[id].decay === 'turn')
export const isDebuff = statusIds.map((id) => statuses[id].kind === 'debuff')
const indices = statusIds.map((id) => I[id])
export const BUFFS = indices.filter((i) => !isDebuff[i])
export const DEBUFFS = indices.filter((i) => isDebuff[i])

/** Values, first-turn flags and timers always travel together, even during a swap. */
export class StatusSet {
  private readonly amounts = new Int16Array(statusCount)
  private readonly fresh = new Set<number>()
  // Only a few timers are running at once. Keep the end-of-turn scan independent
  // of the size of the glossary, even over millions of solver runs.
  private readonly timers: number[] = []

  constructor(initial?: StatusAmounts) {
    for (const id in initial) {
      const i = I[id as StatusId]
      this.amounts[i] = initial[id as StatusId] ?? 0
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
    return this.amounts[i] > 0 && !this.fresh.has(i)
  }

  // Stop freezes other timers immediately. The turn that granted it still
  // ends first-turn protection for everything granted alongside it.
  tickStop() {
    if (this.fresh.has(I.stop)) this.fresh.clear()
    else this.amounts[I.stop]--
  }

  tick() {
    let kept = 0
    for (const i of this.timers) {
      if (this.ready(i)) this.amounts[i]--
      if (this.amounts[i]) this.timers[kept++] = i
    }
    this.timers.length = kept
    if (this.fresh.size) this.fresh.clear()
  }

  snapshot(): StatusAmounts {
    const found: StatusAmounts = {}
    for (let i = 0; i < statusCount; i++) if (this.amounts[i]) found[statusIds[i]] = this.amounts[i]
    return found
  }
}
