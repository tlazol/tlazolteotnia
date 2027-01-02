import type { Op } from './engine/model.ts'
import { statuses } from './statuses.ts'
import type { Role, Unit } from './units.ts'

// On a 出撃 a flash of insight makes someone better at what they do, until the run ends. Nobody learns
// anything else: with the same skill, only better, whatever a player knows about someone stays true.
// How much better depends on what kind of skill it is, and each kind is worth about as much.

const MARK = '+'
/** Who they are from then on. Orders and records tell them apart by this alone. */
export const grownId = (id: string) => rootOf(id) + MARK
/** Who they were before, or still are. */
export const rootOf = (id: string) => (id.endsWith(MARK) ? id.slice(0, -MARK.length) : id)
export const isGrown = (id: string) => id.endsWith(MARK)
/** Some of them have just had a flash of insight. */
export const inspire = (line: readonly string[], ids: readonly string[]) =>
  line.map((id) => (ids.includes(id) ? grownId(id) : id))

/** How much harder someone strikes who also stops paying for it, and how much longer a combo gets. */
const HARDER = 1.5
const LONGER = 1.5

const haste: Op = { do: 'give', to: 'own', status: 'haste', n: 1 }
/** What those who do not strike bring besides. A longer effect would be worth next to nothing: few
 * last too short as it is. With this, it matters who comes after them. */
const besides: Partial<Record<Role, Op>> = {
  boost: haste,
  trick: haste,
  venom: haste,
  guard: { do: 'give', to: 'own', status: 'barrier', n: 10 }
}

/** What a skill costs the party. */
const isPrice = (op: Op) =>
  op.do === 'pay' || (op.do === 'give' && op.to === 'own' && statuses[op.status].kind === 'debuff')

/** One sentence for what the skill already brings, rather than two. */
function add(ops: Op[], extra: Op): Op[] {
  if (extra.do !== 'give') return [...ops, extra]
  const same = ops.find(
    (op) => op.do === 'give' && op.to === extra.to && op.status === extra.status
  )
  if (same?.do !== 'give') return [...ops, extra]
  return ops.map((op) => (op === same ? { ...same, n: same.n + extra.n } : op))
}

function grownOps({ role, ops }: Unit): Op[] {
  const extra = besides[role]
  if (extra) return add(ops, extra)
  // The price is gone.
  if (ops.some(isPrice))
    return ops
      .filter((op) => !isPrice(op))
      .map((op) => (op.do === 'hit' ? { ...op, power: Math.round(op.power * HARDER) } : op))
  return ops.flatMap((op) => {
    // They no longer have to wait for their chance. Where it only ever added to an attack, that
    // attack gets better as well, or those who already had their chance would gain nothing.
    if (op.do === 'if') return op.then
    if (op.do === 'hit') return { ...op, times: op.times ? Math.round(op.times * LONGER) : 2 }
    return op.do === 'burst' ? { ...op, power: op.power * 2 } : op
  })
}

export const grow = (unit: Unit): Unit => ({
  ...unit,
  id: grownId(unit.id),
  ops: grownOps(unit)
})
