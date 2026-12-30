import {
  type ActionEffects,
  attunements,
  FOE,
  type Fuse,
  type Op,
  position,
  type Snapshot,
  type StatusAmounts,
  type Team,
  type TurnLog,
  US
} from './engine.ts'
import { hasFinalStrike } from './foe-turns.ts'
import type { StatusValue } from './status-text.ts'
import { type StatusId, statuses, statusIndex } from './statuses.ts'

export { position } from './engine.ts'

type Status = { team: Team; id: StatusId }
export type Mark = StatusValue & { used: boolean }
type Duration = { from: number; to: number }
type EffectRange = Status & {
  through: number
  targets: number[]
  /** Duration on the granting card, including later extensions even beyond the last card. */
  duration?: Duration
  /** Poison and bleeding lose points as they deal damage. Show only what was added. */
  extraStacks?: number
}
/** Whose card a status came from. One status can have several sources. */
export type Source = Status & { from: number; used: boolean }
export type CardEffects = {
  index: number
  marks: Mark[]
  usedFoeStatuses: Mark[]
  /** Where the statuses held or used here came from, in the order they were given. */
  sources: Source[]
  grants: EffectRange[]
  extensions?: ActionEffects['extensions']
  flips?: ActionEffects['flips']
}

// Enemy buffs get no line. They stay under their holder, and Details and Flow also show their use.
const isEnemyBuff = (team: Team, id: StatusId) => team === FOE && statuses[id].kind === 'buff'

/** The statuses a skill itself gives or doubles. One that follows the element used last may give any
 * of five. An action can also raise others, by extending, copying or stealing whatever is there, and
 * those say nothing about who is acting. */
export function ownStatuses(ops: Op[]): StatusId[] {
  return ops.flatMap((op) => {
    if (op.do === 'give') return op.status
    if (op.do === 'attune') return attunements(op.kind)
    if (op.do === 'double') return op.statuses
    if (op.do === 'if') return [...ownStatuses(op.then), ...ownStatuses(op.else)]
    return []
  })
}

// Only allies reserve combo and one-shot boosts for the action that uses them.
// The enemy shows everything it holds, including buffs stolen from the party.
export function onlyOnUse(team: Team, id: StatusId) {
  if (team === FOE) return false
  const { kind, family, decay } = statuses[id]
  return id === 'combo' || (kind === 'buff' && decay === 'use' && family !== '守り')
}

/** The turns left on every fuse of this kind behind the soonest one. */
export function laterFuses(id: StatusId, fuses: readonly Fuse[] = []): Pick<StatusValue, 'later'> {
  const later = fuses.filter((fuse) => fuse.id === id).slice(1)
  return later.length ? { later: later.map(({ n }) => n) } : {}
}

// A charge waits behind earlier grants. A timed status shares one clock
// across its sources. Fuses and ordinary grants only need their visible range.
type Active = {
  from: number
  range: EffectRange
  charges?: { ahead: number; left: number }
  timer?: Duration
}

function startRange(range: EffectRange, active: Active[], action: ActionEffects): Active {
  const { team, id } = range
  const from = range.through
  const before = action.before[team][id] ?? 0
  const given = action.given[team][id] ?? 0
  if (onlyOnUse(team, id)) return { from, range, charges: { ahead: before, left: given } }
  if (statuses[id].decay !== 'turn' || statuses[id].fuse) return { from, range }

  // Reapplying a timed status lengthens the original duration as well.
  // Only an explicit extension makes the two displayed totals differ.
  const sources = active.filter((source) => source.range.team === team && source.range.id === id)
  const timer = sources[0]?.timer ?? { from: before, to: before }
  const added = given - before
  timer.to += added
  if (!action.extensions?.some((item) => item.team === team && item.id === id)) timer.from += added
  if (timer.from !== timer.to) {
    range.duration = timer
    for (const source of sources) source.range.duration = timer
  }
  return { from, range, timer }
}

type Step = {
  index: number
  actor: Team
  action: ActionEffects
  after: Pick<Snapshot, 'statuses' | 'form'>
}

/** A turn can have three cards. Each ends where the next one starts, except
 * for status ticks between the regular enemy move and the final strike. */
function* actionSteps(log: readonly TurnLog[]): Generator<Step> {
  for (const [i, { effects, after }] of log.entries()) {
    const enemy = effects[FOE]
    yield {
      index: position(i + 1, US),
      actor: US,
      action: effects[US],
      after: enemy ? { statuses: enemy.before, form: enemy.form } : after
    }
    if (enemy) yield { index: position(i + 1, FOE), actor: FOE, action: enemy, after }
  }

  // The final strike shows the surviving statuses but ignores them all.
  const last = log.at(-1)
  if (!last || !hasFinalStrike(last)) return
  const { form, statuses, fuses } = last.after
  yield {
    index: position(log.length, 'final'),
    actor: FOE,
    action: { form, before: statuses, fuses, given: [{}, {}], used: [{}, {}] },
    after: last.after
  }
}

/** Advance an existing range before adding any grants from this action. */
function trace({ from, range, charges }: Active, { index, actor, action, after }: Step) {
  const { team, id } = range
  const n = action.before[team][id]
  if (!n) return false
  // Another of the same kind can still be burning after this one has gone off.
  if (statuses[id].fuse && !action.fuses?.[team].some((fuse) => fuse.id === id && fuse.by === from))
    return false
  // Enemy debuffs span the intervening allies. Party effects count only allies.
  if (team === US && actor === FOE) return true

  if (action.extensions && statuses[id].decay === 'stack') {
    const change = action.extensions.find((item) => item.team === team && item.id === id)
    if (change) range.extraStacks = (range.extraStacks ?? 0) + change.to - change.from
  }

  const used = action.used[team][id]
  if (charges) {
    if (!used) return true
    const spent = n - (after.statuses[team][id] ?? 0)
    charges.ahead -= spent
    charges.left -= spent
    if (charges.ahead >= 0) return true
  }
  range.through = index
  if (used) range.targets.push(index)
  // A hit can defeat a form and the next operation can debuff its successor.
  if (team === FOE && after.form !== action.form) return false
  return !charges || charges.left > 0
}

// Effects on one action are sparse. Visit just the recorded ids in glossary
// order so that ties keep the same order as the HUD.
function involvedStatuses(...groups: StatusAmounts[]) {
  const ids = new Set<StatusId>()
  for (const group of groups) {
    for (const id of Object.keys(group)) ids.add(id as StatusId)
  }
  return [...ids].sort((a, b) => statusIndex[a] - statusIndex[b])
}

function cardEffects(
  index: number,
  actor: Team,
  { before, fuses, used, given, extensions, flips }: ActionEffects
): Omit<CardEffects, 'sources'> {
  const marks: Mark[] = []
  const usedFoeStatuses: Mark[] = []
  const grants: EffectRange[] = []

  for (const id of involvedStatuses(before[actor], ...used, ...given)) {
    const n = used[actor][id] ?? before[actor][id]
    if (n && (used[actor][id] || !onlyOnUse(actor, id)))
      marks.push({
        team: actor,
        id,
        n,
        ...laterFuses(id, fuses?.[actor]),
        used: !!used[actor][id]
      })

    const applied = used[FOE][id]
    if (actor === US && applied)
      usedFoeStatuses.push({
        team: FOE,
        id,
        n: applied,
        ...laterFuses(id, fuses?.[FOE]),
        used: true
      })

    for (const team of [US, FOE] as const) {
      if (!given[team][id] || isEnemyBuff(team, id)) continue
      const immediate = team === actor && used[team][id] && !before[team][id]
      grants.push({ team, id, through: index, targets: immediate ? [index] : [] })
    }
  }
  // Keep effects which actually apply visible first on narrow cards.
  marks.sort((a, b) => Number(b.used) - Number(a.used))
  return { index, marks, usedFoeStatuses, grants, extensions, flips }
}

export function lineupEffects(log: readonly TurnLog[]) {
  const cards: CardEffects[] = []
  let active: Active[] = []
  for (const step of actionSteps(log)) {
    const { index, actor, action } = step
    const before = active
    active = before.filter((source) => trace(source, step))
    const sources = before.flatMap(({ from, range: { team, id, through } }): Source[] => {
      const used = !!action.used[team][id]
      return through === index && (team === actor || used) ? [{ team, id, from, used }] : []
    })
    const card = { ...cardEffects(index, actor, action), sources }
    cards[index] = card
    for (const grant of card.grants) active.push(startRange(grant, active, step.action))
  }
  return cards
}
