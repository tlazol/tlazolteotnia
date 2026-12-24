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
  readonly amounts = new Int16Array(statusCount)
  readonly fresh = new Set<number>()
  // Only a few timers are running at once. Keep the end-of-turn scan independent
  // of the size of the glossary, even over millions of solver runs.
  readonly timers: number[] = []

  reset(initial?: StatusAmounts) {
    this.amounts.fill(0)
    this.fresh.clear()
    this.timers.length = 0
    for (const id in initial) {
      const i = I[id as StatusId]
      this.amounts[i] = initial[id as StatusId] ?? 0
      if (timed[i]) this.timers.push(i)
    }
  }

  set(i: number, n: number) {
    const value = Math.min(MAX_AMOUNT, Math.max(0, n))
    // A cleared timer may have been started again before the end of this turn.
    if (timed[i] && value && !this.amounts[i] && !this.timers.includes(i)) this.timers.push(i)
    this.amounts[i] = value
    return value
  }

  tick() {
    let kept = 0
    for (const i of this.timers) {
      if (this.amounts[i] && !this.fresh.has(i)) this.amounts[i]--
      if (this.amounts[i]) this.timers[kept++] = i
    }
    this.timers.length = kept
    this.fresh.clear()
  }

  snapshot(): StatusAmounts {
    const found: StatusAmounts = {}
    for (let i = 0; i < statusCount; i++) if (this.amounts[i]) found[statusIds[i]] = this.amounts[i]
    return found
  }
}
