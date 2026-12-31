import {
  type Condition,
  elementNames,
  FOE,
  type Op,
  type Scale,
  type Team,
  US
} from './engine/model.ts'
import { type Grant, grantText, pairedGrants, voices } from './status-text.ts'
import { extendableStacks, type StatusId, statuses } from './statuses.ts'

type Hit = Extract<Op, { do: 'hit' }>
type Branch = Extract<Op, { do: 'if' }>

/** `last` in words that need no rule to read. It passes over allies who used no element, which only
 * the details tell. Whoever misses that expects less than the skill does. */
const lastElement = '前の味方と同じ属性'
const followsLast = (op?: Op) => op?.do === 'hit' && op.element === 'last'

function scaleText(scale: Scale, actor: Team, multiple: boolean) {
  const { own, foe } = voices[actor]
  const basis: Record<Scale['by'], string> = {
    foeDebuffs: `${foe}のデバフ1種類につき`,
    ownBuffs: `${own}のバフ1種類につき`,
    lost: `${own}のHPが最大値から10減るごとに`,
    turn: '1ターン目から毎ターン',
    left: 'この後の1ターンにつき',
    combo: 'コンボ1につき',
    barrier: `${own}の障壁1につき`,
    burn: `${foe}のやけど1ターンにつき`,
    shock: `${foe}の感電1回につき`,
    elements: 'これまでに使った属性1種類につき'
  }
  return `${basis[scale.by]}${multiple ? '、1回あたり' : ''}＋${scale.add}ダメージ`
}

function hitText(op: Hit, actor: Team) {
  const times = op.times ?? 1
  const count = times > 1 ? `×${times}回` : ''
  const last = op.element === 'last'
  const properties = [
    !last && (!op.element || op.blade) ? '物理' : '',
    op.element && op.element !== 'last' ? elementNames[op.element] : '',
    op.pierce ? statuses.pierce.name : '',
    op.sure ? statuses.truesight.name : ''
  ].filter(Boolean)
  const opening = last ? `${lastElement}${op.blade ? 'の物理攻撃' : ''}で` : ''
  const listed = properties.length ? `（${properties.join('・')}）` : ''
  const scale = op.scale ? `。${scaleText(op.scale, actor, times > 1)}` : ''
  return `${opening}${op.power}ダメージ${count}${listed}${scale}`
}

export function conditionText(when: Condition, actor: Team) {
  const who = voices[actor][when.on]
  if (when.is === 'hpAtMost') return `${who}のHPが${when.percent}%以下なら`
  if (when.is === 'hpFull') return `${who}のHPが最大なら`
  const names = when.any.map((id) => statuses[id].name)
  return `${who}が${names.join('、')}${names.length > 1 ? 'のいずれか' : ''}なら`
}

// Only combine attacks when doing so preserves every hit and modifier.
function simpleHit(op: Op): op is Hit {
  return op.do === 'hit' && !op.times && !op.blade && !op.sure && !op.pierce && !op.scale
}

function branchText(op: Branch, actor: Team): string {
  const when = conditionText(op.when, actor)
  const [yes] = op.then
  const [no] = op.else
  if (
    op.then.length === 1 &&
    op.else.length === 1 &&
    simpleHit(yes) &&
    simpleHit(no) &&
    yes.element === no.element
  ) {
    return `${hitText(no, actor)}。${when}${yes.power}ダメージ`
  }
  return `${when}、${opsText(op.then, actor)}${
    op.else.length ? `。それ以外は${opsText(op.else, actor)}` : ''
  }`
}

/** The element is known only in the lineup, so the skill tells what its status will do.
 * An attack just before it has already named the element. */
function attuneText({ kind, n }: Extract<Op, { do: 'attune' }>, actor: Team, previous?: Op) {
  const { own, foe } = voices[actor]
  const element = followsLast(previous) ? 'その属性' : lastElement
  switch (kind) {
    case 'blade':
      return `次の${n}人が使う無属性の物理攻撃に、${element}を追加する`
    case 'power':
      return `${own}の${element}の攻撃は、1発ごとの威力が${n}上がる（永続）`
    case 'weakness':
      return `${foe}が次に受ける${element}の攻撃は、${n}発のダメージが3倍になる`
  }
}

function opText(op: Op, actor: Team, previous?: Op): string {
  const voice = voices[actor]
  switch (op.do) {
    case 'hit':
      return hitText(op, actor)
    case 'give':
      return grantText(op, actor)
    case 'attune':
      return attuneText(op, actor, previous)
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
    case 'if':
      return branchText(op, actor)
  }
}

function elementalSequence(ops: readonly Op[], power: number) {
  const elements = []
  for (const op of ops) {
    if (!simpleHit(op) || !op.element || op.element === 'last' || op.power !== power) return
    elements.push(elementNames[op.element])
  }
  return `各${power}ダメージ（${elements.join('→')}）`
}

function opsText(ops: readonly Op[], actor: Team): string {
  const [first, second] = ops
  if (first?.do === 'hit' && first.element && second) {
    const sequence = elementalSequence(ops, first.power)
    if (sequence) return sequence
  }
  if (first?.do === 'give' && second?.do === 'give') {
    const pair = pairedGrants(first, second, actor)
    if (pair) return [pair, ...ops.slice(2).map((op) => opText(op, actor))].join('。')
  }
  return ops.map((op, i) => opText(op, actor, ops[i - 1])).join('。')
}

export const skillSummary = (ops: readonly Op[]) => opsText(ops, US)
export const enemyActText = (ops: readonly Op[]) => opsText(ops, FOE)

/** Preserve mention order. A direct grant, even a later one, supplies the amount and
 * recipient. A status in a conditional branch may never be granted. */
export function skillReferences(ops: readonly Op[]) {
  const references = new Map<StatusId, Grant | undefined>()

  function mention(id: StatusId, grant?: Grant) {
    if (!references.get(id)) references.set(id, grant)
  }

  function visit(list: readonly Op[], conditional: boolean) {
    for (const op of list) {
      switch (op.do) {
        case 'give':
          mention(op.status, conditional ? undefined : op)
          break
        case 'burst':
          mention(op.status)
          break
        case 'double':
          for (const id of op.statuses) mention(id)
          break
        case 'extend':
          if (op.to === 'foe') for (const id of extendableStacks) mention(id)
          break
        case 'hit':
          if (op.pierce) mention('pierce')
          if (op.sure) mention('truesight')
          if (op.scale && op.scale.by in statuses) mention(op.scale.by as StatusId)
          break
        case 'if':
          if (op.when.is === 'has') for (const id of op.when.any) mention(id)
          visit(op.then, true)
          visit(op.else, true)
          break
        case 'attune':
        case 'heal':
        case 'pay':
        case 'cleanse':
        case 'dispel':
        case 'steal':
        case 'pass':
        case 'flip':
        case 'swap':
        case 'forward':
        case 'delay':
        case 'finish':
        case 'mimic':
          break
        default:
          op satisfies never
      }
    }
  }

  visit(ops, false)
  return references
}
