import {
  type ActionEffects,
  FOE,
  type StatusAmounts,
  type Team,
  type TurnLog,
  US
} from './engine.ts'
import { type StatusId, statuses, statusIds } from './statuses.ts'

type Status = { team: Team; id: StatusId }
export type Mark = Status & { n: number; used: boolean }
type EffectRange = Status & { through: number; targets: number[] }
export type CardEffects = {
  index: number
  marks: Mark[]
  detailMarks: Mark[]
  usedFoeDebuffs: Mark[]
  grants: EffectRange[]
}

// Enemy buffs are available in the details, without repeating them along the line.
const inLineup = (team: Team, id: StatusId) => team === US || statuses[id].kind === 'debuff'

// Reserve one-shot boosts such as charge for their consumer. A debuff or
// defence can be triggered by the other side, so show it while it's held.
export function onlyOnUse(team: Team, id: StatusId) {
  const { kind, family, decay } = statuses[id]
  return team === US && kind === 'buff' && decay === 'use' && family !== '守り'
}

// Two positions per turn, even when the enemy doesn't act. This keeps the range
// independent of row breaks, round tabs and empty slots in the editor.
export const position = (at: number, actor: Team) => 2 * (at - 1) + actor

type Pending = { range: EffectRange; ahead: number; left: number }

export function lineupEffects(log: readonly TurnLog[]) {
  const cards: CardEffects[] = []
  let ongoing: Pending[] = []

  function add(
    at: number,
    actor: Team,
    action: ActionEffects,
    after: [StatusAmounts, StatusAmounts],
    nextForm: number
  ) {
    const index = position(at, actor)
    const { before, used, given } = action
    const marks: Mark[] = []
    const usedFoeDebuffs: Mark[] = []
    const grants: EffectRange[] = []

    ongoing = ongoing.filter((pending) => {
      const { range } = pending
      const { team, id } = range
      const n = before[team][id]
      if (!n) return false
      // Enemy debuffs stay in range between enemy moves, even after the last one.
      // Party effects still count allies only.
      if (team === US && actor === FOE) return true
      if (onlyOnUse(team, id)) {
        if (!used[team][id]) return true
        // Repeated grants (e.g. a mimicked charge) are spent oldest first.
        const spent = n - (after[team][id] ?? 0)
        pending.ahead -= spent
        pending.left -= spent
        if (pending.ahead >= 0) return true
      }

      range.through = index
      if (used[team][id]) range.targets.push(index)
      return pending.left > 0
    })
    // A hit can defeat one form and the next operation can debuff its successor.
    // Finish the old form's ranges before adding the new grants.
    if (nextForm !== action.form) ongoing = ongoing.filter(({ range }) => range.team === US)

    for (const id of statusIds) {
      const n = used[actor][id] ?? before[actor][id]
      if (n && (used[actor][id] || (id !== 'combo' && !onlyOnUse(actor, id))))
        marks.push({ team: actor, id, n, used: !!used[actor][id] })

      const applied = used[FOE][id]
      if (actor === US && applied && statuses[id].kind === 'debuff')
        usedFoeDebuffs.push({ team: FOE, id, n: applied, used: true })

      for (const team of [US, FOE] as const) {
        const left = given[team][id]
        if (!left || !inLineup(team, id)) continue
        const range: EffectRange = { team, id, through: index, targets: [] }
        if (team === actor && used[team][id] && !before[team][id]) range.targets.push(index)
        grants.push(range)
        ongoing.push({ range, ahead: before[team][id] ?? 0, left })
      }
    }

    // Keep effects which actually apply visible first on narrow cards.
    marks.sort((a, b) => Number(b.used) - Number(a.used))
    cards[index] = {
      index,
      marks: marks.filter(({ team, id }) => inLineup(team, id)),
      detailMarks: marks,
      usedFoeDebuffs,
      grants
    }
  }

  for (const [i, { effects, after }] of log.entries()) {
    const enemy = effects[FOE]
    add(i + 1, US, effects[US], enemy?.before ?? after.statuses, enemy?.form ?? after.form)
    if (enemy) add(i + 1, FOE, enemy, after.statuses, after.form)
  }
  return cards
}
