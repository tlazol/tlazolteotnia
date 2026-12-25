import {
  type BattleEvent,
  type Condition,
  elementNames,
  type FlipChange,
  FOE,
  type Op,
  type Scale,
  sideNames,
  type Team,
  US
} from './engine.ts'
import type { FoeTiming, FoeTurn } from './lineup.ts'
import type { CardEffects } from './lineup-effects.ts'
import { amountText, extendableStacks, opposites, type StatusId, statuses } from './statuses.ts'

// Skill text is generated from the same data the engine runs, so it cannot drift from
// what a skill really does.

// A skill is told by whoever uses it: on an enemy's page, 敵 would read as the enemy's own foe.
// The party shares its HP and statuses, so an ally says 味方 where an enemy says 自分.
// `giver` is the user as seen from a debuff it inflicts. There 自分 would mean the victim.
type Voice = { own: string; foe: string; giver: string }
const ally: Voice = { own: '味方', foe: '敵', giver: '味方' }
const enemy: Voice = { own: '自分', foe: '相手', giver: '技の使い手' }

function scaleText(scale: Scale, { own, foe }: Voice, multiple: boolean) {
  const basis = {
    foeDebuffs: `${foe}のデバフ1種類につき`,
    ownBuffs: `${own}のバフ1種類につき`,
    lost: `${own}のHPが最大値から10減るごとに`,
    turn: '1ターン目から毎ターン',
    left: 'この後の1ターンにつき',
    combo: 'コンボ1につき',
    barrier: `${own}の障壁1につき`
  }
  return `${basis[scale.by]}${multiple ? '、1回あたり' : ''}＋${scale.add}ダメージ`
}

// Only count people when it helps to see whose attacks get the boost.
// A new defence already works against a counterattack this turn, while periodic
// effects first trigger at the end of the next turn.
function allyBuffTiming(id: StatusId) {
  const { kind, decay, family } = statuses[id]
  if (kind !== 'buff' || decay !== 'turn' || family === '仕掛け') return
  if (id === 'rampart' || id === 'regen' || id === 'momentum') return 'periodic'
  if (family === '守り' || id === 'stop' || id === 'berserk') return 'immediate'
  return 'nextAllies'
}

function durationUnit(team: Team, id: StatusId) {
  return team === US && allyBuffTiming(id) === 'nextAllies' ? '人分' : 'ターン'
}

export function remainingText(team: Team, id: StatusId, n: number) {
  if (statuses[id].decay !== 'turn') return amountText(id, n)
  return `残り${n}${durationUnit(team, id)}`
}

function isAilment(id: StatusId) {
  const { kind, family } = statuses[id]
  return (
    kind === 'debuff' && (family === '継続' || family === '行動' || id === 'blind' || id === 'mini')
  )
}

function grantText(recipient: string, id: StatusId, n: number) {
  const status = statuses[id]
  if (isAilment(id)) return `${recipient}に${status.name}${n}を付与`
  if (status.decay === 'stack') {
    if (status.kind === 'debuff') return `${recipient}に${status.name}${n}のデバフを付与`
    return `${recipient}の${status.name}を${n}増やす`
  }
  if (id === 'bomb') return `${n}ターン後に爆発する爆弾を${recipient}に仕掛ける`
  if (recipient === '味方') {
    if (id === 'charge' && n === 1) return `${status.text}になる`
    const timing = allyBuffTiming(id)
    if (timing === 'periodic' || timing === 'immediate') {
      const duration =
        timing === 'periodic' ? `次のターンから${n}ターン` : `このターンと次の${n}ターン`
      return `味方全体に「${status.name}」をかける（${duration}）`
    }
    if (timing === 'nextAllies') {
      const next = `次の${n}人`
      if (id === 'might' || id === 'arcana') return `${next}は${status.text}になる`
      if (status.family === '属性') return `${next}が使う${status.text}する`
      if (id === 'truesight' || id === 'pierce') return `${next}の攻撃に「${status.name}」を付ける`
      return `${next}に「${status.name}」をかける`
    }
  }
  if (status.decay === 'use') return `${recipient}に「${status.name}」を${n}回分付与する`
  return `${recipient}に${n}ターンの「${status.name}」をかける`
}

function conditionText(when: Condition, voice: Voice) {
  const who = voice[when.on]
  if (when.is === 'hpAtMost') return `${who}のHPが${when.percent}%以下なら`
  if (when.is === 'hpFull') return `${who}のHPが最大なら`
  const names = when.any.map((id) => statuses[id].name)
  return `${who}が${names.join('、')}${names.length > 1 ? 'のいずれか' : ''}なら`
}

// Only combine attacks when doing so preserves every hit and modifier.
function simpleHit(op: Op): op is Extract<Op, { do: 'hit' }> {
  return op.do === 'hit' && !op.times && !op.blade && !op.sure && !op.pierce && !op.scale
}

function opText(op: Op, voice: Voice): string {
  switch (op.do) {
    case 'hit': {
      const times = op.times ?? 1
      const count = times > 1 ? `×${times}回` : ''
      const properties = [
        !op.element || op.blade ? '物理' : '',
        op.element ? elementNames[op.element] : '',
        op.pierce ? '貫通' : '',
        op.sure ? '必中' : ''
      ].filter(Boolean)
      const scale = op.scale ? `。${scaleText(op.scale, voice, times > 1)}` : ''
      return `${op.power}ダメージ${count}（${properties.join('・')}）${scale}`
    }
    case 'give':
      return grantText(voice[op.to], op.status, op.n)
    case 'heal':
      return `${voice.own}のHPを${op.n}回復する`
    case 'pay':
      return `${voice.own}のHPを${op.n}消費する（最低1は残る）`
    case 'cleanse':
      return `${voice.own}のデバフをすべて解除する`
    case 'dispel':
      return `${voice.foe}のバフをすべて解除する`
    case 'steal':
      return `${voice.foe}のバフをすべて奪う`
    case 'pass':
      return `${voice.own}のデバフをすべて${voice.foe}に移す`
    case 'flip':
      return `${voice.foe}のバフをデバフに、デバフをバフに変える`
    case 'swap':
      return `${voice.foe}と${voice.own}のバフ・デバフをすべて入れ替える`
    case 'extend': {
      if (op.to === 'own') return `${voice.own}のバフを${op.n}ターン延長する`
      const names = extendableStacks.map((id) => statuses[id].name).join('と')
      return `${voice.foe}のデバフを${op.n}ターン延長する。すでにかかっている${names}の数も${op.n}ずつ増やす`
    }
    case 'double':
      return `${voice[op.to]}の${op.statuses.map((id) => statuses[id].name).join('、')}を2倍にする（増加量は${op.statuses.length > 1 ? 'それぞれ' : ''}最大${op.most}）`
    case 'burst':
      return `${voice.foe}の${statuses[op.status].name}をすべて消費し、1つにつき${op.power}ダメージを与える`
    case 'forward':
      return `${voice.foe}のバフ・デバフの効果を、すぐに${op.n}ターン分発動させる`
    case 'delay':
      return `${voice.foe}の次の行動を${op.n}ターン遅らせる`
    case 'finish':
      return `バフやデバフに関係なく、${voice.foe}のHPを0にする`
    case 'mimic':
      return '直前の味方の技を使う'
    case 'if': {
      const when = conditionText(op.when, voice)
      const [yes] = op.then
      const [no] = op.else
      if (
        op.then.length === 1 &&
        op.else.length === 1 &&
        simpleHit(yes) &&
        simpleHit(no) &&
        yes.element === no.element
      ) {
        return `${opText(no, voice)}。${when}${yes.power}ダメージ`
      }
      return `${when}、${opsText(op.then, voice)}${
        op.else.length ? `。それ以外は${opsText(op.else, voice)}` : ''
      }`
    }
  }
}

function elementalSequence(ops: Op[]) {
  const elements = []
  const first = ops[0]
  if (first.do !== 'hit') return
  for (const op of ops) {
    if (!simpleHit(op) || !op.element || op.power !== first.power) return
    elements.push(elementNames[op.element])
  }
  return `各${first.power}ダメージ（${elements.join('→')}）`
}

// Immunity can block just the first effect, so keep the order explicit.
function pairedGrants(first: Op, second: Op, voice: Voice) {
  if (
    first.do !== 'give' ||
    second.do !== 'give' ||
    first.to !== second.to ||
    first.status === second.status
  )
    return
  const a = statuses[first.status]
  const b = statuses[second.status]
  const to = voice[first.to]
  const firstAilment = isAilment(first.status)
  if (firstAilment !== isAilment(second.status)) return
  if (firstAilment) return `${to}に${a.name}${first.n}と${b.name}${second.n}を順に付与`
  if (a.kind !== b.kind || a.decay !== b.decay) return
  if (a.decay === 'stack' && a.kind === 'debuff') {
    return `${to}に${a.name}${first.n}と${b.name}${second.n}のデバフを順に付与`
  }
  if (first.n !== second.n) return
  if (a.decay === 'stack') {
    return `${to}の${a.name}と${b.name}を順に${first.n}ずつ増やす`
  }
  if (a.decay === 'turn' && a.kind === 'debuff') {
    return `${to}に「${a.name}」と「${b.name}」を順にかける（各${first.n}ターン）`
  }
}

function opsText(ops: Op[], voice: Voice): string {
  if (ops.length > 1) {
    const sequence = elementalSequence(ops)
    if (sequence) return sequence
    const pair = pairedGrants(ops[0], ops[1], voice)
    if (pair) return [pair, ...ops.slice(2).map((op) => opText(op, voice))].join('。')
  }
  return ops.map((op) => opText(op, voice)).join('。')
}

export const enemyActText = (ops: Op[]) => opsText(ops, enemy)

function durationChange(team: Team, id: StatusId, { from, to }: { from: number; to: number }) {
  return `${from}→${to}${durationUnit(team, id)}`
}

function extraStackText(id: StatusId, n: number) {
  return `+${n}${id === 'bleed' ? '発分' : 'ターン分'}`
}

/** Remaining time or count at the moment this skill extends each effect. */
export function extensionDetails(ops: Op[], card?: CardEffects): { id?: StatusId; text: string }[] {
  if (!card) return []
  if (card.extensions?.length) {
    return card.extensions.map((change) => {
      const { id, team, from, to } = change
      const amount =
        statuses[id].decay === 'stack' ? `${from}→${to}` : `残り${durationChange(team, id, change)}`
      return { id, text: `${statuses[id].name} ${amount}` }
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

export const skillSummary = (ops: Op[]) => opsText(ops, ally)

/** The flow and card labels have no glossary beside the skill. Include the durations here. */
export function skillText(ops: Op[], card?: CardEffects) {
  const skill = skillSummary(ops)
  const changes = flipDetails(ops, card).map(({ label, text }) => `${label}　${text}`)
  if (!card) return changes.length ? `${skill}（${changes[0]}）` : skill
  changes.push(...extensionDetails(ops, card).map(({ text }) => text))
  if (changes.length) return `${skill}。${changes.join('、')}`
  for (const { team, id, duration, extraStacks } of card.grants) {
    if (extraStacks) changes.push(`${statuses[id].name}は延長で${extraStackText(id, extraStacks)}`)
    if (duration) changes.push(`${statuses[id].name}は延長で${durationChange(team, id, duration)}`)
  }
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
  const found = new Set<StatusId>()
  const visit = (list: Op[]) => {
    for (const op of list) {
      if (op.do === 'give' || op.do === 'burst') found.add(op.status)
      if (op.do === 'double') for (const id of op.statuses) found.add(id)
      if (op.do === 'extend' && op.to === 'foe') for (const id of extendableStacks) found.add(id)
      if (op.do === 'hit') {
        if (op.pierce) found.add('pierce')
        if (op.sure) found.add('truesight')
        if (op.scale?.by === 'combo' || op.scale?.by === 'barrier') found.add(op.scale.by)
      }
      if (op.do === 'if') {
        if (op.when.is === 'has') for (const id of op.when.any) found.add(id)
        visit(op.then)
        visit(op.else)
      }
    }
  }
  visit(ops)
  return [...found]
}

export type StatusValue = { id: StatusId; team: Team; n: number }

// These work differently on each side. The codex covers both, but a known side needs only its own.
const textBySide: Partial<Record<StatusId, Record<Team, string>>> = {
  doom: {
    [US]: '残りターン数が0になると、HPをすべて失う',
    [FOE]: '残りターン数が0になると、残りHPの半分を失う'
  },
  stop: {
    [US]: 'かかったターンから、他のバフ・デバフの残りターン数が減らず、毎ターンの効果も止まる',
    [FOE]:
      'かかったターンから、他のバフ・デバフの残りターン数が減らず、毎ターンの効果と次の行動までのカウントも止まる'
  }
}

/** The amount already appears beside the name or in the skill, so the text only explains it.
 * The unnamed subject is always the side that has the status. The other side is named as in
 * the skills of `actor`: the player's own words, except on an enemy's page. */
export function statusText({ id, team }: Omit<StatusValue, 'n'>, actor: Team = US) {
  const voice = actor === US ? ally : enemy
  const text = textBySide[id]?.[team] ?? statuses[id].text
  return text.replaceAll('相手', team === actor ? voice.foe : voice.giver)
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
  return mentioned(listed).map((id) => {
    const grant = ops.find((op) => op.do === 'give' && op.status === id)
    if (grant?.do !== 'give') return { id, text: statuses[id].text }
    const team = grant.to === 'own' ? actor : actor === US ? FOE : US
    const text = statusText({ id, team }, actor)
    const range = card?.grants.find((item) => item.id === id && item.team === team)
    if (range?.extraStacks)
      return { id, text, amount: `${extraStackText(id, range.extraStacks)}（延長）` }
    if (range?.duration)
      return { id, text, amount: `${durationChange(team, id, range.duration)}（延長）` }
    if (isAilment(id) && statuses[id].decay !== 'stack')
      return { id, text, amount: amountText(id, grant.n) }
    return { id, text }
  })
}

/** One line of the battle record. */
export function eventText(event: BattleEvent, formNames: string[]): string {
  switch (event.type) {
    case 'act':
      return event.team === 0 ? '' : `敵の技「${event.name}」`
    case 'blocked':
      return `${sideNames[event.team]}は${statuses[event.by].name}で行動できない`
    case 'hit': {
      const target = sideNames[event.team]
      if (event.result === 'miss') {
        const [why] = event.terms
        if (why === '回避') return `${target}が攻撃を回避`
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
    case 'status':
      return `${sideNames[event.team]}の${statuses[event.status].name}が${amountText(event.status, event.n)}になった`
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
