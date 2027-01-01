import { type EnemyForm, FOE, type Op, type Team, US } from './engine.ts'
import { type CardEffects, ownStatuses } from './lineup-effects.ts'
import { type StatusId, type StatusKind, statuses, statusKindNames, UNSUITED } from './statuses.ts'
import type { Unit } from './units.ts'

/** Who put a status there: an ally by their skill, or the enemy by its move. */
export type Giver = Unit | EnemyForm
export type Helper = {
  giver: Giver
  kind: StatusKind
  given: StatusId[]
  /** Every status from here would raise an action, but not this one. */
  idle: boolean
}

/** A buff which only counts when an action uses it. The others protect the party or
 * work with time, so the battle never records an ally using them. */
function awaitsUse(id: StatusId) {
  const { kind, family } = statuses[id]
  if (kind !== 'buff' || id === 'momentum') return false
  return family === '攻撃' || id === 'haste'
}

/** Everyone whose status is on whoever acts, those who help this action first.
 * A debuff belongs to the enemy who has it, not to the ally who profits from it. */
export function helpersOf(
  { sources }: CardEffects,
  actor: Team,
  giverAt: (index: number) => Giver
): Helper[] {
  const helpers: (Helper & { used: boolean })[] = []
  for (const { team, id, from, used } of sources) {
    if (team !== actor) continue
    const giver = giverAt(from)
    const { kind } = statuses[id]
    let helper = helpers.find((item) => item.giver === giver && item.kind === kind)
    if (!helper) {
      helper = { giver, kind, given: [], idle: true, used: false }
      helpers.push(helper)
    }
    if (!helper.given.includes(id)) helper.given.push(id)
    helper.used ||= used
    helper.idle &&= !used && team === US && awaitsUse(id)
  }
  const rank = ({ used, idle }: (typeof helpers)[number]) => (used ? 0 : idle ? 2 : 1)
  return helpers
    .sort((a, b) => rank(a) - rank(b))
    .map(({ giver, kind, given, idle }) => ({ giver, kind, given, idle }))
}

const stops = (id: StatusId) => {
  const { kind, family } = statuses[id]
  return kind === 'debuff' && family === '行動'
}

const attacks = (ops: Op[]): boolean =>
  ops.some(
    (op) =>
      op.do === 'hit' ||
      op.do === 'burst' ||
      (op.do === 'if' && (attacks(op.then) || attacks(op.else)))
  )

function names(people: readonly string[]) {
  const [first, second, ...rest] = people
  if (!second) return first
  return rest.length ? `${first}と${second}、ほか${rest.length}人` : `${first}と${second}`
}

function effectNames(ids: readonly StatusId[]) {
  if (ids.length < 3) return ids.map((id) => `「${statuses[id].name}」`).join('')
  return `${statusKindNames[statuses[ids[0]].kind]}${ids.length}つ`
}

/** One line in pieces. The strong ones are read first. */
export type MoveNote = { text: string; strong?: true }[]
const strong = (text: string) => ({ text, strong: true }) as const

/** What to tell about the ally just moved: who gets the effects of the skill, or for
 * someone who only attacks, who helps the attack. */
export function moveNote(
  { id: self, ops }: Unit,
  { grants, sources, marks }: CardEffects,
  party: readonly Unit[]
): MoveNote | undefined {
  // Stopped by a status, so the place in the order says nothing about the skill.
  if (marks.some(({ id, used }) => used && stops(id))) return

  const attacker = attacks(ops)
  const allyAt = (index: number) => party[(index / 2) % party.length]
  const lands = new Map<string, StatusId[]>()
  const wasted: StatusId[] = []
  const lesser = new Set<StatusId>()
  for (const { team, id, targets, lesser: unsuited = [] } of grants) {
    // The price of a skill is no help to anyone.
    if (team === US && statuses[id].kind === 'debuff') continue
    // Hits under someone else's buff can add more statuses. They are not what the skill is for.
    if (attacker && !ownStatuses(ops).includes(id) && !ops.some((op) => op.do === 'steal')) continue
    let to = team === FOE ? '敵' : '味方'
    if (team === US && awaitsUse(id)) {
      if (!targets.length) {
        wasted.push(id)
        continue
      }
      // Name whom it was made for. The others matter only when there is no one else.
      const suited = targets.filter((index) => !unsuited.includes(index))
      if (!suited.length) lesser.add(id)
      const users = new Set((suited.length ? suited : targets).map(allyAt))
      const others = Array.from(users).filter((user) => user.id !== self)
      to = others.length ? names(others.map(({ name }) => name)) : '自分'
    }
    lands.set(to, [...(lands.get(to) ?? []), id])
  }
  if (lands.size)
    return Array.from(lands).flatMap(([to, ids], i) => [
      strong(to),
      {
        text: `に${effectNames(ids)}${ids.every((id) => lesser.has(id)) ? `（${UNSUITED}倍）` : ''}${i < lands.size - 1 ? '、' : '！'}`
      }
    ])

  const helpers = new Set<string>()
  for (const { team, id, from, used } of attacker ? sources : []) {
    // Even positions belong to the party.
    if (!used || from % 2 || statuses[id].kind !== (team === FOE ? 'debuff' : 'buff')) continue
    if (allyAt(from).id !== self) helpers.add(allyAt(from).name)
  }
  if (helpers.size) return [strong(names([...helpers])), { text: 'のおかげで強くなる！' }]
  if (wasted.length)
    return [{ text: `${effectNames(wasted)}を` }, strong('誰も使わない'), { text: '…' }]
  if (attacker) return [strong('誰の助けも'), { text: '受けていない…' }]
}
