import {
  attunements,
  type BattleEvent,
  elementNames,
  type FlipChange,
  FOE,
  type Op,
  opposite,
  sideNames,
  type Team,
  US
} from './engine/model.ts'
import type { FoeTiming, FoeTurn } from './foe-turns.ts'
import type { CardEffects } from './lineup-effects.ts'
import { enemyActText, skillReferences, skillSummary } from './operation-text.ts'
import { durationUnit, isAilment, remainingText, statusText } from './status-text.ts'
import { amountText, opposites, type StatusId, statuses } from './statuses.ts'

export { enemyActText, skillSummary } from './operation-text.ts'
export { remainingText, type StatusValue, statusText } from './status-text.ts'

function durationChange(team: Team, id: StatusId, { from, to }: { from: number; to: number }) {
  return `${from}→${to}${durationUnit(team, id)}`
}

/** The source shows the total duration, while the extender shows what was left. */
function extendedAmount({ team, id, duration }: CardEffects['grants'][number]) {
  if (duration) return durationChange(team, id, duration)
}

/** Remaining time at the moment this skill extends each effect. */
export function extensionDetails(ops: Op[], card?: CardEffects): { id?: StatusId; text: string }[] {
  if (!card) return []
  if (card.extensions?.length) {
    return card.extensions.map((change) => {
      const { id, team } = change
      return { id, text: `${statuses[id].name} 残り${durationChange(team, id, change)}` }
    })
  }
  return ops.some((op) => op.do === 'extend') ? [{ text: 'この順番では延長なし' }] : []
}

// The first encounter with this skill starts with Guard on the enemy.
const flipExample = opposites.find(([buff]) => buff === 'guard') ?? opposites[0]

function flipText(team: Team, changes: FlipChange[]) {
  const target = sideNames[team]
  if (!changes.length) return `${target}の状態は変わらない`
  const pairs = changes.map(
    ({ from, to, n }) => `${statuses[from].name}→${statuses[to].name}（${amountText(to, n)}）`
  )
  return `${target}の${pairs.join('、')}`
}

/** Show each cast at the moment it happens, before the enemy acts and timers tick. */
export function flipDetails(ops: Op[], card?: CardEffects) {
  if (card?.flips) {
    const { flips } = card
    return flips.map(({ team, changes }, index) => ({
      label: flips.length > 1 ? `${index + 1}回目` : 'この順番では',
      text: flipText(team, changes)
    }))
  }
  if (!ops.some((op) => op.do === 'flip')) return []
  if (card) return [{ label: 'この順番では', text: '技が発動しない' }]
  return [{ label: '例', text: flipExample.map((id) => statuses[id].name).join('⇄') }]
}

/** What a skill gave because of an element the battle decided. */
function attuned(ops: Op[], { grants }: CardEffects) {
  return ops.flatMap((op) => {
    if (op.do !== 'attune') return []
    const ids = attunements(op.kind)
    return grants.filter(({ id }) => ids.includes(id))
  })
}

/** Which element of the battle a skill goes by, if any. */
function goesBy(ops: Op[]) {
  for (const op of ops) {
    if (op.do === 'attune') return op.kind === 'blade' ? 'last' : 'weak'
    if (op.do === 'hit' && (op.element === 'last' || op.element === 'weak')) return op.element
  }
}

const follows = (ops: Op[]) => ops.some((op) => op.do === 'if' && op.when.is === 'follows')

/** What 前の味方 leaves out. */
export function followingNote(ops: Op[]) {
  const before = '攻撃しない味方や無属性の攻撃は飛ばして、その前の属性'
  if (goesBy(ops) === 'last') return `${before}を引き継ぐ`
  if (follows(ops)) return `${before}で決まる`
}

/** In the lineup a skill that goes by an element of the battle tells which one that is. */
export function elementDetails(ops: Op[], card?: CardEffects) {
  const label = 'この順番では'
  if (card && follows(ops)) {
    const [last] = card.last ?? []
    return [{ label, text: `前の味方は${last ? `${elementNames[last]}属性` : '属性なし'}` }]
  }
  const by = goesBy(ops)
  if (!card || !by) return []
  const attunes = ops.some((op) => op.do === 'attune')
  const elements = card[by] ?? []
  let text = '無属性の物理攻撃'
  if (attunes) text = by === 'last' ? '属性なし' : '弱点の属性なし'
  if (elements.length) {
    // An attack has room for only one.
    const names = (attunes ? elements : elements.slice(0, 1)).map((id) => elementNames[id])
    // Silence or an immunity can still keep the status away.
    const failed = attunes && !attuned(ops, card).length
    text = `${names.join('・')}属性${failed ? '、追加効果なし' : ''}`
  }
  return [{ label, text }]
}

/** The flow and card labels have no glossary beside the skill. Include the durations here. */
export function skillText(ops: Op[], card?: CardEffects) {
  const skill = skillSummary(ops)
  const labelled = ({ label, text }: { label: string; text: string }) => `${label}　${text}`
  const changes = flipDetails(ops, card).map(labelled)
  if (!card) return changes.length ? `${skill}（${changes[0]}）` : skill
  changes.push(...extensionDetails(ops, card).map(({ text }) => text))

  if (!changes.length) {
    for (const range of card.grants) {
      const amount = extendedAmount(range)
      if (amount) changes.push(`${statuses[range.id].name}は延長で${amount}`)
    }
  }
  changes.unshift(...elementDetails(ops, card).map(labelled))
  return changes.length ? `${skill}。${changes.join('、')}` : skill
}

// Only the party's cards are numbered, so the number needs no side.
export const foeTiming = (at: FoeTiming) => (at === 'final' ? '最終ターン終了時' : `${at}番目の後`)

export function foeSkill({ act, blocked }: FoeTurn) {
  if (blocked) return `${statuses[blocked].name}で行動できない`
  return enemyActText(act.ops)
}

// Silence checks the whole skill. A spell can still deal physical damage.
export function actionName({ name, magic }: { name: string; magic: boolean }) {
  return magic ? `${name}（魔法）` : name
}

/** The statuses a skill mentions, for the glossary under it. */
export function mentioned(ops: Op[]): StatusId[] {
  return [...skillReferences(ops).keys()]
}

export type GlossaryEntry = { id: StatusId; text: string; amount?: string }

/** Only direct grants have a known side and amount. Conditions and skills that consume or
 * double an existing effect use the general description. */
export function skillGlossary(ops: Op[], actor: Team, card?: CardEffects): GlossaryEntry[] {
  if (!card && ops.some((op) => op.do === 'flip')) {
    return flipExample.map((id) => ({ id, text: statusText({ id, team: FOE }, actor) }))
  }
  if (card?.flips) {
    const entries = new Map<StatusId, GlossaryEntry>()
    for (const { team, changes } of card.flips) {
      for (const { to: id } of changes)
        entries.set(id, { id, text: statusText({ id, team }, actor) })
    }
    return [...entries.values()]
  }
  // In the lineup the extender already lists the effects it can reach in this order.
  const listed = card ? ops.filter((op) => op.do !== 'extend') : ops

  const known = card ? attuned(ops, card) : []
  const given = known.map(({ id, team }) => ({ id, text: statusText({ id, team }, actor) }))
  const named = Array.from(skillReferences(listed), ([id, grant]): GlossaryEntry => {
    if (!grant) return { id, text: statuses[id].text }
    const team = grant.to === 'own' ? actor : opposite(actor)
    const text = statusText({ id, team }, actor)
    const range = card?.grants.find((item) => item.id === id && item.team === team)
    const extension = range && extendedAmount(range)
    if (extension) return { id, text, amount: `${extension}（延長）` }
    if (isAilment(id) && statuses[id].decay !== 'stack')
      return { id, text, amount: amountText(id, grant.n) }
    return { id, text }
  })
  return [...given, ...named]
}

/** One line of the battle record. */
export function eventText(event: BattleEvent, formNames: string[]): string {
  switch (event.type) {
    case 'act':
      return event.team === US ? '' : `敵の技「${event.name}」`
    case 'blocked':
      return `${sideNames[event.team]}は${statuses[event.by].name}で行動できない`
    case 'hit': {
      const target = sideNames[event.team]
      if (event.result === 'miss') {
        const [why] = event.terms
        if (why === statuses.evade.name) return `${target}が攻撃を回避`
        if (why === statuses.parry.name || why === statuses.veil.name)
          return `${target}が${why}で攻撃を防いだ`
        return `${why}で${target}への攻撃が外れた`
      }
      const damage = `${target}に${event.amount}ダメージ`
      if (event.terms.length === 1 && event.terms[0] === `威力${event.amount}`) return damage
      return `${damage}（${event.terms.join('、')}）`
    }
    case 'hurt':
      return event.by === 'pay'
        ? `${sideNames[event.team]}のHPを${event.amount}消費`
        : `${statuses[event.by].name}で${sideNames[event.team]}に${event.amount}ダメージ`
    case 'heal':
      return `${sideNames[event.team]}のHPが${event.amount}回復`
    case 'status': {
      const { team, status, n } = event
      const grants = event.stacks?.[team][status]
      if (statuses[status].fuse && grants)
        return `${sideNames[team]}の${statuses[status].name}を重ねた　${remainingText(team, status, n, grants)}`
      return `${sideNames[event.team]}の${statuses[event.status].name}が${amountText(event.status, event.n)}になった`
    }
    case 'resist':
      return `${sideNames[event.team]}は${statuses[event.by].name}で${statuses[event.status].name}を無効化`
    case 'note':
      if (event.flip) return flipText(event.team, event.flip)
      return `${sideNames[event.team]}　${event.text}`
    case 'form':
      return `${formNames[event.form]}が出現`
  }
}

/** Group only consecutive, identical lines. The order of damage and other effects matters. */
export function turnLines(events: BattleEvent[], formNames: string[]) {
  const lines: { text: string; count: number }[] = []
  for (const event of events) {
    const text = eventText(event, formNames)
    if (!text) continue
    const previous = lines.at(-1)
    if (previous?.text === text) previous.count++
    else lines.push({ text, count: 1 })
  }
  return lines
}
