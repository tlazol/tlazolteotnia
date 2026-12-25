import { type ActionEffects, FOE, type Op, type Team, type TurnLog, US } from './engine.ts'
import { hasFinalStrike } from './lineup.ts'
import { type StatusId, statuses, statusIds } from './statuses.ts'

type Status = { team: Team; id: StatusId }
export type Mark = Status & { n: number; used: boolean }
type EffectRange = Status & { through: number; targets: number[] }
export type CardEffects = {
  index: number
  marks: Mark[]
  usedFoeDebuffs: Mark[]
  grants: EffectRange[]
}

// Enemy buffs belong under their holder, outside grant flags and range lines.
export const isEnemyBuff = (team: Team, id: StatusId) =>
  team === FOE && statuses[id].kind === 'buff'

/** The statuses a skill itself gives or doubles. An action can also raise others, by extending,
 * copying or stealing whatever is there, and those say nothing about who is acting. */
export function ownStatuses(ops: Op[]): StatusId[] {
  return ops.flatMap((op) => {
    if (op.do === 'give') return op.status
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

// Reserve two positions per turn, plus one after the last scheduled enemy move.
export const position = (at: number, slot: Team | 'final') =>
  slot === 'final' ? 2 * at : 2 * (at - 1) + slot

type Pending = { range: EffectRange; ahead: number; left: number }

/** Follow one grant to the current card. For charges, ahead counts the older
 * charges in front of this grant and left includes those older charges. */
function trace(
  pending: Pending,
  index: number,
  actor: Team,
  { before, used }: ActionEffects,
  after: ActionEffects['before']
) {
  const { range } = pending
  const { team, id } = range
  const n = before[team][id]
  if (!n) return false
  // Enemy debuffs span the intervening allies. Party effects count only allies.
  if (team === US && actor === FOE) return true

  if (onlyOnUse(team, id)) {
    if (!used[team][id]) return true
    const spent = n - (after[team][id] ?? 0)
    pending.ahead -= spent
    pending.left -= spent
    if (pending.ahead >= 0) return true
  }
  range.through = index
  if (used[team][id]) range.targets.push(index)
  return pending.left > 0
}

function cardEffects(
  index: number,
  actor: Team,
  { before, used, given }: ActionEffects
): CardEffects {
  const marks: Mark[] = []
  const usedFoeDebuffs: Mark[] = []
  const grants: EffectRange[] = []

  for (const id of statusIds) {
    const n = used[actor][id] ?? before[actor][id]
    if (n && (used[actor][id] || !onlyOnUse(actor, id)))
      marks.push({ team: actor, id, n, used: !!used[actor][id] })

    const applied = used[FOE][id]
    if (actor === US && applied && statuses[id].kind === 'debuff')
      usedFoeDebuffs.push({ team: FOE, id, n: applied, used: true })

    for (const team of [US, FOE] as const) {
      if (!given[team][id] || isEnemyBuff(team, id)) continue
      const immediate = team === actor && used[team][id] && !before[team][id]
      grants.push({ team, id, through: index, targets: immediate ? [index] : [] })
    }
  }
  // Keep effects which actually apply visible first on narrow cards.
  marks.sort((a, b) => Number(b.used) - Number(a.used))
  return { index, marks, usedFoeDebuffs, grants }
}

export function lineupEffects(log: readonly TurnLog[]) {
  const cards: CardEffects[] = []
  let ongoing: Pending[] = []

  function add(
    at: number,
    slot: Team | 'final',
    action: ActionEffects,
    after: ActionEffects['before'],
    nextForm: number
  ) {
    const index = position(at, slot)
    const actor = slot === 'final' ? FOE : slot
    const card = cardEffects(index, actor, action)
    cards[index] = card

    // A hit can defeat one form and the next operation can debuff its successor.
    // End old ranges at this card before opening the new form's ranges.
    const next: Pending[] = []
    for (const pending of ongoing) {
      if (!trace(pending, index, actor, action, after)) continue
      if (pending.range.team === US || nextForm === action.form) next.push(pending)
    }
    for (const range of card.grants) {
      const { team, id } = range
      const ahead = action.before[team][id] ?? 0
      const left = action.given[team][id] ?? 0
      next.push({ range, ahead, left })
    }
    ongoing = next
  }

  for (const [i, { effects, after }] of log.entries()) {
    const enemy = effects[FOE]
    add(i + 1, US, effects[US], enemy?.before ?? after.statuses, enemy?.form ?? after.form)
    if (enemy) add(i + 1, FOE, enemy, after.statuses, after.form)
  }
  // The strike follows status ticks and ignores both sides' effects. Show
  // what the enemy still carries without counting the strike as a use.
  const last = log.at(-1)
  if (last && hasFinalStrike(last)) {
    const { form, statuses } = last.after
    add(
      log.length,
      'final',
      { form, before: statuses, given: [{}, {}], used: [{}, {}] },
      statuses,
      form
    )
  }
  return cards
}
