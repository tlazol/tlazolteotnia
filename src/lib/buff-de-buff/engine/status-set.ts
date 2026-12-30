import { statusIndex as I, type StatusId, statusCount, statuses, statusIds } from '../statuses.ts'
import type { StatusAmounts } from './model.ts'

const MAX_AMOUNT = 9999
const timed = statusIds.map((id) => statuses[id].decay === 'turn')
export const isDebuff = statusIds.map((id) => statuses[id].kind === 'debuff')
export const isFuse = statusIds.map((id) => !!statuses[id].fuse)
const indices = statusIds.map((id) => I[id])
const FUSES = indices.filter((i) => isFuse[i])
export const BUFFS = indices.filter((i) => !isDebuff[i])
export const DEBUFFS = indices.filter((i) => isDebuff[i])

/** Values, first-turn flags and timers always travel together, even during a swap. */
export class StatusSet {
  private readonly amounts = new Int16Array(statusCount)
  private readonly fresh = new Set<number>()
  // Only a few timers are running at once. Keep the end-of-turn scan independent
  // of the size of the glossary, even over millions of solver runs.
  private readonly timers: number[] = []
  // How many grants each fuse holds. It counts only while the fuse burns, so nothing has to reset it.
  private readonly grants = new Int16Array(statusCount).fill(1)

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

  /** Join the fuse that already burns, if any. The sooner of the two clocks counts, so nothing ever
   * puts it off. */
  join(i: number, turns: number, grants: number) {
    const left = this.amounts[i]
    this.grants[i] = left ? this.grants[i] + grants : grants
    if (!left || turns < left) {
      this.fresh.add(i)
      this.set(i, turns)
    }
    return this.amounts[i]
  }

  grantsOf(i: number) {
    return this.amounts[i] ? this.grants[i] : 0
  }

  /** Flipping a status inside out keeps what was stacked on it. */
  tradeGrants(a: number, b: number) {
    const n = this.grants[a]
    this.grants[a] = this.grants[b]
    this.grants[b] = n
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

  get stacked() {
    return FUSES.some((i) => this.grantsOf(i) > 1)
  }

  stacks(): StatusAmounts {
    const found: StatusAmounts = {}
    for (const i of FUSES) if (this.grantsOf(i) > 1) found[statusIds[i]] = this.grants[i]
    return found
  }

  snapshot(): StatusAmounts {
    const found: StatusAmounts = {}
    for (let i = 0; i < statusCount; i++) if (this.amounts[i]) found[statusIds[i]] = this.amounts[i]
    return found
  }
}
