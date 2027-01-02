import {
  type BattleEvent,
  type FlipChange,
  FOE,
  type Nature,
  natureNames,
  natures,
  type Op,
  opposite,
  sideNames,
  type Team,
  US,
  weakSpots
} from './engine/model.ts'
import type { FoeTiming, FoeTurn } from './foe-turns.ts'
import type { CardEffects } from './lineup-effects.ts'
import { enemyActText, skillReferences, skillSummary } from './operation-text.ts'
import { durationUnit, isAilment, remainingText, statusText } from './status-text.ts'
import { amountText, opposites, type StatusId, statuses } from './statuses.ts'

export { enemyActText, skillSummary } from './operation-text.ts'
export { remainingText, type StatusValue, statusText, toldByEffect } from './status-text.ts'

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

const attunes = (ops: Op[]) => ops.some((op) => op.do === 'attune')

/** What a skill gave because of a weakness the battle decided. */
function attuned(ops: Op[], { grants }: CardEffects) {
  const ids: StatusId[] = Object.values(weakSpots)
  return attunes(ops) ? grants.filter(({ id }) => ids.includes(id)) : []
}

/** Which attack takes its nature from the battle, if any. */
const adaptiveHit = (ops: Op[]) =>
  ops.find((op) => op.do === 'hit' && (op.nature === 'last' || op.nature === 'weak')) as
    | (Extract<Op, { do: 'hit' }> & { nature: 'last' | 'weak' })
    | undefined

const follows = (ops: Op[]) => ops.some((op) => op.do === 'if' && op.when.is === 'follows')

/** What 前の味方 leaves out. */
export function followingNote(ops: Op[]) {
  const before = '攻撃しない味方は飛ばして、その前の攻撃の種類'
  if (adaptiveHit(ops)?.nature === 'last') return `${before}を引き継ぎます。`
  if (follows(ops)) return `${before}で決まります。`
}

const namesOf = (list: readonly Nature[]) => list.map((nature) => natureNames[nature]).join('・')

/** In the lineup a skill that goes by a nature of the battle tells which one that is. */
export function natureDetails(ops: Op[], card?: CardEffects) {
  if (!card) return []
  const { last = [], weak = [] } = card
  const say = (text: string) => [{ label: 'この順番では', text }]
  if (follows(ops)) return say(last.length ? `前の味方は${namesOf(last)}攻撃` : '前の攻撃なし')
  if (attunes(ops)) {
    if (!weak.length) return say('敵の弱点なし')
    // Silence or an immunity can still keep the status away.
    return say(`弱点は${namesOf(weak)}${attuned(ops, card).length ? '' : '、追加効果なし'}`)
  }
  const hit = adaptiveHit(ops)
  if (!hit) return []
  const taken = card[hit.nature] ?? []
  const own = natures.filter((nature) =>
    nature === 'physical' && (hit.blade || !taken.length) ? true : taken.includes(nature)
  )
  return say(`${namesOf(own)}攻撃`)
}

/** What the order of the lineup makes of a skill, for places without a glossary beside it.
 * Include the durations here. */
export function orderNotes(ops: Op[], card?: CardEffects) {
  const labelled = ({ label, text }: { label: string; text: string }) => `${label}　${text}`
  const changes = flipDetails(ops, card).map(labelled)
  if (!card) return changes.length ? `（${changes[0]}）` : ''
  changes.push(...extensionDetails(ops, card).map(({ text }) => text))

  if (!changes.length) {
    for (const range of card.grants) {
      const amount = extendedAmount(range)
      if (amount) changes.push(`${statuses[range.id].name}は延長で${amount}`)
    }
  }
  changes.unshift(...natureDetails(ops, card).map(labelled))
  return changes.join('、')
}

/** A skill in as few words as a caption has room for. `SkillText` tells it in full. */
export function skillText(ops: Op[], card?: CardEffects) {
  const notes = orderNotes(ops, card)
  return `${skillSummary(ops)}${card && notes ? '。' : ''}${notes}`
}

// Only the party's cards are numbered, so the number needs no side.
export const foeTiming = (at: FoeTiming) => (at === 'final' ? '最終ターン終了時' : `${at}番目の後`)

export function foeSkill({ act, blocked }: FoeTurn) {
  if (blocked) return `${statuses[blocked].name}で行動できない`
  return enemyActText(act.ops)
}

// Silence checks the whole skill, not the nature of its attack.
export const spelled = ({ spell }: { spell: boolean }) => (spell ? '（呪文）' : '')
export const actionName = (skill: { name: string; spell: boolean }) => skill.name + spelled(skill)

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
    case 'spark':
      return 'ひらめいて技が強化された'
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
