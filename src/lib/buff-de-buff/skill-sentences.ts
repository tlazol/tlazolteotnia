import {
  type Condition,
  FOE,
  type Nature,
  natureNames,
  type Op,
  type Scale,
  type Team,
  US
} from './engine/model.ts'
import { allyBuffTiming, type Grant, voices } from './status-text.ts'
import { type StatusId, statuses } from './statuses.ts'

// What a skill does in full sentences, for wherever there is time to read: the details, the lists and
// the flow. `operation-text.ts` says the same in as few words as a caption has room for.

/** What a piece of a sentence is about, for its colour. */
export type Tone = 'number' | 'status' | Nature
export type Piece = { text: string; tone?: Tone }
type Part = string | number | Piece | readonly Piece[]

/** A sentence, or a part of one, with everything that has a colour of its own left in pieces. */
function say(words: TemplateStringsArray, ...parts: Part[]): Piece[] {
  const pieces = words.flatMap((text, i) => {
    const part = parts[i] ?? ''
    if (typeof part === 'object') return [{ text }, ...('text' in part ? [part] : part)]
    return [{ text: `${text}${part}` }]
  })
  return pieces.filter(({ text }) => text)
}
const number = (n: number | string, unit = ''): Piece => ({ text: `${n}${unit}`, tone: 'number' })
const named = (id: StatusId): Piece => ({ text: statuses[id].name, tone: 'status' })
/** `statuses.ts` tells its numbers in plain text. */
const withNumbers = (text: string) =>
  text
    .split(/(\d+(?:\.\d+)?倍?)/)
    .map((part, i) => (i % 2 ? number(part) : { text: part }))
    .filter((piece) => piece.text)
const listed = (items: readonly Piece[][], mark: string) =>
  items.flatMap((item, i) => (i ? [{ text: mark }, ...item] : item))

// ---- Attacks ------------------------------------------------------------------
type Hit = Extract<Op, { do: 'hit' }>
type Branch = Extract<Op, { do: 'if' }>

/** Natures that only the battle decides. `last` passes over allies who did not attack, which
 * `followingNote` tells. */
const openNatures = { last: '前の味方と同じ種類', weak: '弱点の種類' }

/** What counts for the amount, and how much one of it adds. */
function basis({ by }: Scale, actor: Team): Piece[] {
  const { own, foe } = voices[actor]
  switch (by) {
    case 'foeDebuffs':
      return say`${foe}のデバフ1種類につき`
    case 'ownBuffs':
      return say`${own}のバフ1種類につき`
    case 'lost':
      return say`${own}のHPが最大値から10減るごとに`
    case 'turn':
      return say`現在のターン数1につき`
    case 'left':
      return say`この後のターン数1につき`
    case 'combo':
      return say`${named('combo')}1につき`
    case 'barrier':
      return say`${own}の${named('barrier')}1につき`
    case 'burn':
      return say`${foe}の${named('burn')}1ターンにつき`
    case 'shock':
      return say`${foe}の${named('shock')}1回につき`
    case 'natures':
      return say`これまでに使った攻撃の種類1つにつき`
  }
}

/** The kind of damage, and the colour of its amount. */
function damageKind({ nature = 'physical', blade }: Hit): { kind: Piece[]; tone: Tone } {
  const physical: Piece = { text: natureNames.physical, tone: 'physical' }
  if (nature === 'last' || nature === 'weak') {
    const open = openNatures[nature]
    return { kind: blade ? say`${physical}と${open}を兼ねる` : say`${open}の`, tone: 'number' }
  }
  const kind: Piece = { text: natureNames[nature], tone: nature }
  return { kind: blade ? say`${physical}・${kind}` : [kind], tone: nature }
}

/** `when` and `more` tell what the amount becomes under some condition. */
function damage(op: Hit, actor: Team, when?: Piece[], more?: number): Piece[] {
  const { kind, tone } = damageKind(op)
  const coloured = (text: string): Piece => ({ text, tone })
  const { power, scale } = op
  if (scale)
    return say`${kind}${coloured(`ダメージ (${power}`)}＋${basis(scale, actor)}${coloured(`${scale.add})`)}`
  if (when) return say`${kind}${coloured(`ダメージ (${power}`)}、${when}${coloured(`${more})`)}`
  return say`${kind}${coloured(`ダメージ (${power})`)}`
}

const traits = ({ pierce, sure }: Hit) => [
  ...(pierce ? [named('pierce')] : []),
  ...(sure ? [named('truesight')] : [])
]
function ending(op: Hit) {
  const list = traits(op).map((trait) => [trait])
  return list.length ? say`を与えます（${listed(list, '・')}）。` : say`を与えます。`
}
const blows = (times = 1) =>
  times > 1 ? say`${number(times, '回')}攻撃して攻撃する度に` : say`攻撃して`

const hitText = (op: Hit, actor: Team) =>
  say`${voices[actor].foe}を${blows(op.times)}${damage(op, actor)}${ending(op)}`

/** Attacks that differ in nothing but their nature. */
function natureSequence(ops: readonly Op[], actor: Team) {
  const [first] = ops
  if (first?.do !== 'hit' || ops.length < 2) return
  const { power, times = 1 } = first
  const names: Piece[][] = []
  for (const op of ops) {
    if (op.do !== 'hit' || op.blade || op.scale || op.pierce || op.sure) return
    if (op.power !== power || (op.times ?? 1) !== times) return
    const { kind, tone } = damageKind(op)
    if (tone === 'number') return
    names.push(times > 1 ? say`${kind}${number(times, '回')}` : kind)
  }
  return say`${voices[actor].foe}を${number(ops.length * times, '回')}攻撃して${listed(names, '、')}の順に${number(`ダメージ (${power})`)}を与えます。`
}

// ---- Buffs and debuffs ----------------------------------------------------------
const spans = { periodic: '次のターンから', immediate: 'このターンと次の' }
const spanOf = ({ to, status }: Grant, actor: Team) => {
  const timing = actor === US && to === 'own' ? allyBuffTiming(status) : undefined
  return timing === 'periodic' || timing === 'immediate' ? spans[timing] : undefined
}
const lasting = (id: StatusId) => (statuses[id].permanent ? '（永続）' : '')

/** What boosts the attacks of whoever comes next. */
function nextText({ status: id, n }: Grant) {
  const { text } = statuses[id]
  const next = say`次の${number(n, '人')}`
  if (id === 'might' || id === 'arcana' || id === 'psyche')
    return say`${next}は${withNumbers(text)}になります。`
  if (id === 'magicblade' || id === 'mindblade')
    return say`${next}が使う${text.replace(/なる$/, 'なります')}。`
  if (id === 'truesight' || id === 'pierce') return say`${next}の攻撃に${named(id)}を付けます。`
  return say`${next}に${named(id)}を付与します。`
}

/** Grants with the same key share a sentence. Whatever has none needs one of its own. */
function grantKey(grant: Grant, actor: Team) {
  const { to, status: id, n } = grant
  const { kind, decay, permanent, fuse } = statuses[id]
  if (fuse || (actor === US && to === 'own' && id === 'charge' && n === 1)) return
  if (permanent || (decay === 'stack' && kind === 'buff')) return `${to} ${kind} ${!!permanent}`
  if (kind === 'debuff') return `${to} ailment`
  const span = spanOf(grant, actor)
  if (span) return `${to} ${span} ${n}`
  if (actor === US && to === 'own' && allyBuffTiming(id) === 'nextAllies') return
  return `${to} buff`
}

const units = { turn: 'ターン', use: '回分', stack: '' }

function grantsText(grants: readonly Grant[], actor: Team): Piece[] {
  const [first] = grants
  const { to, status: id, n } = first
  const { kind, decay, permanent, fuse, text } = statuses[id]
  const who = voices[actor][to]
  if (id === 'bomb')
    return say`${number(n, 'ターン')}後に爆発する${named(id)}を${who}に仕掛けます。`
  // The turns of a fuse are a wait, not how long it helps.
  if (fuse) return say`${number(n, 'ターン')}後に発動する${named(id)}を${who}に付与します。`

  const amounts = (label = '') =>
    listed(
      grants.map(
        ({ status, n: amount }) =>
          say`${named(status)}${label}を${number(amount, units[statuses[status].decay])}`
      ),
      '、'
    )
  // Immunity can block just the first debuff, so their order matters.
  const give = kind === 'debuff' && grants.length > 1 ? 'の順に付与します' : '付与します'
  // 鎧くだき alone could pass for a power that its bearer gains.
  if (permanent && kind === 'debuff')
    return say`${who}に${amounts('のデバフ')}${give}${lasting(id)}。`
  if (decay === 'stack' && kind === 'buff')
    return say`${who}の${amounts()}増やします${lasting(id)}。`

  const span = spanOf(first, actor)
  if (span) {
    const names = listed(
      grants.map(({ status }) => [named(status)]),
      'と'
    )
    return say`${span}${number(n, 'ターン')}の間、${who}に${names}を付与します。`
  }
  if (!grantKey(first, actor))
    return id === 'charge' ? say`${withNumbers(text)}になります。` : nextText(first)
  return say`${who}に${amounts()}${give}。`
}

// ---- Everything else -------------------------------------------------------------
function conditionText(when: Condition, actor: Team): Piece[] {
  if (when.is === 'follows') return say`前の味方も${natureNames[when.nature]}攻撃なら`
  const who = voices[actor][when.on]
  if (when.is === 'hpAtMost') return say`${who}のHPが${number(when.percent, '%')}以下なら`
  if (when.is === 'hpFull') return say`${who}のHPが最大なら`
  const names = when.any.map((id) => [named(id)])
  return say`${who}に${listed(names, 'か')}があれば`
}

/** Where both branches do the same, only the amount depends on the condition. */
function greaterText(yes: Op, no: Op, when: Piece[], actor: Team) {
  const { own, foe } = voices[actor]
  if (yes.do === 'heal' && no.do === 'heal')
    return say`${own}のHPを${number(no.n)}、${when}${number(yes.n)}回復します。`
  if (yes.do !== 'hit' || no.do !== 'hit' || yes.scale || no.scale) return
  const same = ({ nature = 'physical', blade, pierce, sure }: Hit) =>
    [nature, !!blade, !!pierce, !!sure].join()
  if (same(yes) !== same(no)) return
  const { power, times = 1 } = yes
  if (times === (no.times ?? 1))
    return say`${foe}を${blows(times)}${damage(no, actor, when, power)}${ending(no)}`
  // A sentence of its own has to say that it replaces the one before.
  const instead = times > 1 ? blows(times) : say`${number(1, '回')}攻撃して`
  return say`${hitText(no, actor)}${when}、代わりに${instead}${damage(yes, actor)}${ending(yes)}`
}

function branchText({ when: condition, then, else: otherwise }: Branch, actor: Team): Piece[] {
  const when = conditionText(condition, actor)
  const greater =
    then.length === 1 && otherwise.length === 1 && greaterText(then[0], otherwise[0], when, actor)
  if (greater) return greater
  // Every sentence says that it depends on the condition.
  const yes = listed(sentences(then, actor), 'その場合は、')
  const no = listed(sentences(otherwise, actor), 'それ以外は、')
  return say`${when}、${yes}${no.length ? say`それ以外は、${no}` : ''}`
}

function opText(op: Exclude<Op, Grant>, actor: Team): Piece[] {
  const voice = voices[actor]
  const { own, foe } = voice
  switch (op.do) {
    case 'hit':
      return hitText(op, actor)
    case 'attune':
      return say`${foe}が次に受ける、弱点の種類の攻撃${number(op.n, '発')}のダメージが${number(3, '倍')}になります。`
    case 'heal':
      return say`${own}のHPを${number(op.n)}回復します。`
    case 'pay':
      return say`${own}のHPを${number(op.n)}消費します（最低1は残る）。`
    case 'cleanse':
      return say`${own}のデバフをすべて解除します。`
    case 'dispel':
      return say`${foe}のバフをすべて解除します。`
    case 'steal':
      return say`${foe}のバフをすべて奪います。`
    case 'pass':
      return say`${own}のデバフをすべて${foe}に移します。`
    case 'flip':
      return say`${foe}のバフをデバフに、デバフをバフに変えます。`
    case 'swap':
      return say`${foe}と${own}のバフ・デバフをすべて入れ替えます。`
    case 'extend':
      return say`${voice[op.to]}の${op.to === 'own' ? 'バフ' : 'デバフ'}を${number(op.n, 'ターン')}延長します。`
    case 'double': {
      const names = op.statuses.map((id) => [named(id)])
      const each = names.length > 1 ? 'それぞれ' : ''
      return say`${voice[op.to]}の${listed(names, '、')}を${number(2, '倍')}にします（増加量は${each}最大${number(op.most)}）。`
    }
    case 'burst':
      return say`${foe}の${named(op.status)}をすべて消費し、1つにつき${number(op.power, 'ダメージ')}を与えます。`
    case 'forward':
      return say`${foe}のバフ・デバフの時間を${number(op.n, 'ターン')}進め、その間の効果を発動させます。`
    case 'delay':
      return say`${foe}の次の行動を${number(op.n, 'ターン')}遅らせます。`
    case 'finish':
      return say`バフやデバフに関係なく、${foe}のHPを${number(0)}にします。`
    case 'mimic':
      return say`直前の味方の技を使います。`
    case 'if':
      return branchText(op, actor)
  }
}

function sentences(ops: readonly Op[], actor: Team): Piece[][] {
  const sequence = natureSequence(ops, actor)
  if (sequence) return [sequence]
  const list: Piece[][] = []
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    if (op.do !== 'give') {
      list.push(opText(op, actor))
      continue
    }
    const key = grantKey(op, actor)
    const grants = [op]
    for (let next = ops[i + 1]; key && next?.do === 'give'; next = ops[i + 1]) {
      if (grantKey(next, actor) !== key) break
      grants.push(next)
      i++
    }
    list.push(grantsText(grants, actor))
  }
  return list
}

export const allySentences = (ops: readonly Op[]) => sentences(ops, US).flat()
export const enemySentences = (ops: readonly Op[]) => sentences(ops, FOE).flat()
export const plain = (pieces: readonly Piece[]) => pieces.map(({ text }) => text).join('')
