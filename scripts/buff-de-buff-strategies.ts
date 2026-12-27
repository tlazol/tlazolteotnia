import { simulate, type TurnLog } from '../src/lib/buff-de-buff/engine.ts'
import { reorder } from '../src/lib/buff-de-buff/lineup.ts'
import type { Stage } from '../src/lib/buff-de-buff/stages.ts'
import { permutations, score, skills } from './buff-de-buff-lab.ts'

/** A swap and an insertion can lead to the same order. Count the result once. */
export function firstMoves({ battle, first }: Stage) {
  const start = score(battle, skills(first))
  const seen = new Set([first.join(' ')])
  let better = 0
  for (let from = 0; from < first.length; from++) {
    for (let index = 0; index < first.length; index++) {
      for (const kind of ['swap', 'before', 'after'] as const) {
        const order = reorder(first, from, { index, kind })
        const key = order.join(' ')
        if (seen.has(key)) continue
        seen.add(key)
        if (score(battle, skills(order)) > start) better++
      }
    }
  }
  return { better, total: seen.size - 1 }
}

// A proxy for different tactics. Ignore order and unplayed allies. Distinguish
// the two sides and include damage over time, which is outside action effects.
function effectsUsed(log: TurnLog[]) {
  const effects = new Set<string>()
  for (const turn of log) {
    for (const action of turn.effects) {
      action?.used.forEach((amounts, team) => {
        for (const id of Object.keys(amounts)) effects.add(`${team}:${id}`)
      })
    }
    for (const e of turn.events) {
      if (e.type === 'hit' && e.amount)
        effects.add(`${e.team}:hit:${e.physical}:${e.element ?? ''}:${e.result}`)
      if ((e.type === 'hurt' && e.amount) || e.type === 'blocked') effects.add(`${e.team}:${e.by}`)
    }
  }
  return [...effects].sort().join(' ')
}

/** Exhaust small rosters, including short parties. On large stages report only
 * what the search actually found, never a purported minimum or total. */
export function winningStrategies(stage: Stage, examples: string[][]) {
  const { battle, first, pool, pick } = stage
  const variants = new Set<string>()
  let recruits = Infinity
  function observe(order: string[]) {
    const party = skills(order)
    if (!simulate(battle, party).won) return
    recruits = Math.min(recruits, order.filter((id) => !first.includes(id)).length)
    variants.add(effectsUsed(simulate(battle, party, true).log))
  }
  let fullOrders = 1
  for (let i = 0; i < pick; i++) fullOrders *= pool.length - i
  // Also try just the opening members up to 8! even with a large bench.
  const exact = fullOrders <= 200_000
  if (exact || pick <= 8) {
    const available = exact ? pool : first
    for (let size = pick === pool.length ? pick : 1; size <= pick; size++)
      permutations(available, observe, size)
  }
  if (!exact) for (const order of examples) observe(order)
  return { exact, recruits, variants: variants.size }
}
