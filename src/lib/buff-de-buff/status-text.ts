import { FOE, type Nature, natureNames, type Op, type Team, US } from './engine/model.ts'
import { amountText, fuseText, type StatusId, stackText, statuses, UNSUITED } from './statuses.ts'

// A skill is told by whoever uses it: on an enemy's page, 敵 would read as the enemy's own foe.
// The party shares its HP and statuses, so an ally says 味方 where an enemy says 自分.
// `giver` is the user as seen from a debuff it inflicts. There 自分 would mean the victim.
export const voices = {
  [US]: { own: '味方', foe: '敵', giver: '味方' },
  [FOE]: { own: '自分', foe: '相手', giver: '技の使い手' }
} as const

/** `grants` tells how many a fuse holds, if more than one. */
export type StatusValue = { id: StatusId; team: Team; n: number; grants?: number }

// These work differently on each side. The codex covers both, but a known side needs only its own.
const textBySide: Partial<Record<StatusId, Partial<Record<Team, string>>>> = {
  doom: {
    [US]: '残りターン数が0になると、HPをすべて失います。重ねても延長しても残りターン数は変わりません。',
    [FOE]: fuseText('残りターン数が0になると、残りHPの半分を失います。', '失うHP')
  },
  stop: {
    [US]: 'かかったターンから、他のバフ・デバフの残りターン数が減らず、毎ターンの効果も止まります。',
    [FOE]:
      'かかったターンから、他のバフ・デバフの残りターン数が減らず、毎ターンの効果と次の行動までのカウントも止まります。'
  },
  // An enemy that steals these has no allies to follow.
  resonance: { [FOE]: '前の攻撃と同じ種類の攻撃なら、ダメージが2倍になります。' },
  prism: { [FOE]: '前の攻撃と違う種類の攻撃なら、ダメージが2倍になります。' }
}

/** The amount already appears beside the name or in the skill, so the text only explains it.
 * The unnamed subject is always the side that has the status. The other side is named as in
 * the skills of `actor`: the player's own words, except on an enemy's page. */
export function statusText({ id, team }: Omit<StatusValue, 'n'>, actor: Team = US) {
  const voice = voices[actor]
  const text = textBySide[id]?.[team] ?? statuses[id].text
  return text.replaceAll('相手', team === actor ? voice.foe : voice.giver)
}

// Only count people when it helps to see whose attacks get the boost.
// A new defence already works against a counterattack this turn, while periodic
// effects first trigger at the end of the next turn.
export function allyBuffTiming(id: StatusId) {
  const { kind, decay, family } = statuses[id]
  if (kind !== 'buff' || decay !== 'turn' || family === '仕掛け') return
  if (id === 'rampart' || id === 'regen' || id === 'momentum') return 'periodic'
  if (family === '守り' || id === 'stop' || id === 'berserk') return 'immediate'
  return 'nextAllies'
}

export function durationUnit(team: Team, id: StatusId) {
  return team === US && allyBuffTiming(id) === 'nextAllies' ? '人分' : 'ターン'
}

export function remainingText(team: Team, id: StatusId, n: number, grants = 1) {
  const { decay, fuse } = statuses[id]
  if (decay !== 'turn') return amountText(id, n)
  const more = fuse && grants > 1 ? `（${fuse}${stackText(id, grants)}）` : ''
  return `残り${n}${durationUnit(team, id)}${more}`
}

export function isAilment(id: StatusId) {
  const { kind, family } = statuses[id]
  return (
    kind === 'debuff' && (family === '継続' || family === '行動' || id === 'blind' || id === 'mini')
  )
}

const lasting = (id: StatusId) => (statuses[id].permanent ? '（永続）' : '')
const spans = {
  periodic: (n: number) => `次のターンから${n}ターン`,
  immediate: (n: number) => `このターンと次の${n}ターン`
}

export type Grant = Extract<Op, { do: 'give' }>

/** Boosts that a skill tells by what they do, not by name: what doubles the damage of one nature, and
 * what turns a weapon to it. */
export const suited: Partial<Record<StatusId, Nature>> = {
  might: 'physical',
  arcana: 'magic',
  psyche: 'mind'
}
export const blades: Partial<Record<StatusId, Nature>> = { magicblade: 'magic', mindblade: 'mind' }
export const toldByEffect = ({ to, status: id, n }: Grant) =>
  to === 'own' && (id in suited || id in blades || (id === 'charge' && n === 1))

function allyGrant(id: StatusId, n: number) {
  const status = statuses[id]
  if (id === 'charge' && n === 1) return '次の攻撃のダメージが3倍になる'
  const timing = allyBuffTiming(id)
  if (timing === 'periodic' || timing === 'immediate')
    return `味方に「${status.name}」をかける（${spans[timing](n)}）`
  if (timing === 'nextAllies') {
    const next = `次の${n}人`
    const nature = suited[id]
    if (nature) return `${next}は攻撃のダメージが${UNSUITED}倍、${natureNames[nature]}なら2倍になる`
    const blade = blades[id]
    if (blade) return `${next}が使う物理攻撃が${natureNames[blade]}攻撃にもなる`
    if (id === 'truesight' || id === 'pierce') return `${next}の攻撃に「${status.name}」を付ける`
    return `${next}に「${status.name}」をかける`
  }
}

export function grantText({ to, status: id, n }: Grant, actor: Team) {
  const recipient = voices[actor][to]
  const status = statuses[id]
  if (isAilment(id)) return `${recipient}に${status.name}${n}を付与`
  if (status.decay === 'stack') {
    // 鎧くだき alone could pass for a power that its bearer gains.
    if (status.kind === 'debuff')
      return `${recipient}に${status.name}${n}のデバフを付与${lasting(id)}`
    return `${recipient}の${status.name}を${n}増やす${lasting(id)}`
  }
  if (id === 'bomb') return `${n}ターン後に爆発する爆弾を${recipient}に仕掛ける`
  // The turns of a fuse are a wait, not how long it helps.
  if (status.fuse) return `${n}ターン後に発動する「${status.name}」を${recipient}にかける`

  if (actor === US && to === 'own') {
    const special = allyGrant(id, n)
    if (special) return special
  }
  if (status.decay === 'use') return `${recipient}に「${status.name}」を${n}回分付与`
  return `${recipient}に${n}ターンの「${status.name}」をかける`
}

// Immunity can block just the first debuff, so keep their order explicit.
export function pairedGrants(first: Grant, second: Grant, actor: Team) {
  if (first.to !== second.to || first.status === second.status) return
  const a = statuses[first.status]
  const b = statuses[second.status]
  const to = voices[actor][first.to]
  const firstAilment = isAilment(first.status)
  if (firstAilment !== isAilment(second.status)) return
  if (firstAilment) return `${to}に${a.name}${first.n}と${b.name}${second.n}を順に付与`
  if (a.kind !== b.kind || a.decay !== b.decay || a.permanent !== b.permanent) return
  if (a.decay === 'stack' && a.kind === 'debuff') {
    return `${to}に${a.name}${first.n}と${b.name}${second.n}のデバフを順に付与${lasting(first.status)}`
  }
  if (a.decay === 'stack') {
    const amounts =
      first.n === second.n
        ? `${a.name}と${b.name}を${first.n}ずつ`
        : `${a.name}を${first.n}、${b.name}を${second.n}`
    return `${to}の${amounts}増やす${lasting(first.status)}`
  }
  if (a.decay !== 'turn' || first.n !== second.n || a.fuse || b.fuse) return
  if (a.kind === 'debuff')
    return `${to}に「${a.name}」と「${b.name}」を順にかける（各${first.n}ターン）`
  const timing = actor === US && first.to === 'own' && allyBuffTiming(first.status)
  if (timing && timing in spans && timing === allyBuffTiming(second.status)) {
    const span = spans[timing as keyof typeof spans](first.n)
    return `${to}に「${a.name}」と「${b.name}」をかける（各${span}）`
  }
}
