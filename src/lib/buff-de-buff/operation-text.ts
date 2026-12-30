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

function scaleText(scale: Scale, actor: Team, multiple: boolean) {
  const { own, foe } = voices[actor]
  const basis: Record<Scale['by'], string> = {
    foeDebuffs: `${foe}のデバフ1種類につき`,
    ownBuffs: `${own}のバフ1種類につき`,
    lost: `${own}のHPが最大値から10減るごとに`,
    turn: '現在のターン数1につき',
    left: 'この後のターン数1につき',
    combo: 'コンボ1につき',
    barrier: `${own}の障壁1につき`,
    burn: `${foe}のやけど1ターンにつき`,
    shock: `${foe}の感電1回につき`,
    elements: 'これまでに使った属性1種類につき'
  }
  return `${basis[scale.by]}${multiple ? '1回あたり' : ''}＋${scale.add}ダメージ`
}

function hitAmount({ power, times = 1 }: Hit) {
  return `${power}ダメージ${times > 1 ? `×${times}回` : ''}`
}

function hitKind(op: Hit) {
  return [
    !op.element || op.blade ? '物理' : '',
    op.element === 'last' ? '最後に使った属性' : op.element ? elementNames[op.element] : '',
    op.pierce ? statuses.pierce.name : '',
    op.sure ? statuses.truesight.name : ''
  ]
    .filter(Boolean)
    .join('・')
}

function hitText(op: Hit, actor: Team) {
  const scale = op.scale ? `、${scaleText(op.scale, actor, (op.times ?? 1) > 1)}` : ''
  return `${hitAmount(op)}（${hitKind(op)}）${scale}`
}

export function conditionText(when: Condition, actor: Team) {
  const who = voices[actor][when.on]
  if (when.is === 'hpAtMost') return `${who}のHPが${when.percent}%以下なら`
  if (when.is === 'hpFull') return `${who}のHPが最大なら`
  return `${who}に${when.any.map((id) => statuses[id].name).join('か')}があれば`
}

// Only list elements alone when doing so preserves every hit and modifier.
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
    yes.do === 'hit' &&
    no.do === 'hit' &&
    !yes.scale &&
    !no.scale &&
    hitKind(yes) === hitKind(no)
  ) {
    return `${hitText(no, actor)}、${when}${hitAmount(yes)}`
  }
  return `${when}、${opsText(op.then, actor, '、')}${
    op.else.length ? `。それ以外は${opsText(op.else, actor, '、')}` : ''
  }`
}

/** The element is known only in the lineup, so the skill tells what its status will do. */
function attuneText({ kind, n }: Extract<Op, { do: 'attune' }>, actor: Team) {
  const { own, foe } = voices[actor]
  switch (kind) {
    case 'blade':
      return `次の${n}人が使う無属性の物理攻撃に、最後に使った属性を追加`
    case 'power':
      return `${own}が最後に使った属性の攻撃は、1発ごとの威力が${n}上がる（永続）`
    case 'weakness':
      return `${foe}が次に受ける、最後に使った属性の攻撃${n}発のダメージが3倍になる`
  }
}

function opText(op: Op, actor: Team): string {
  const voice = voices[actor]
  switch (op.do) {
    case 'hit':
      return hitText(op, actor)
    case 'give':
      return grantText(op, actor)
    case 'attune':
      return attuneText(op, actor)
    case 'heal':
      return `${voice.own}のHPを${op.n}回復`
    case 'pay':
      return `${voice.own}のHPを${op.n}消費（最低1は残る）`
    case 'cleanse':
      return `${voice.own}のデバフをすべて解除`
    case 'dispel':
      return `${voice.foe}のバフをすべて解除`
    case 'steal':
      return `${voice.foe}のバフをすべて奪う`
    case 'pass':
      return `${voice.own}のデバフをすべて${voice.foe}に移す`
    case 'flip':
      return `${voice.foe}のバフをデバフに、デバフをバフに変える`
    case 'swap':
      return `${voice.foe}と${voice.own}のバフ・デバフをすべて入れ替える`
    case 'extend': {
      if (op.to === 'own') return `${voice.own}のバフを${op.n}ターン延長`
      const names = extendableStacks.map((id) => statuses[id].name).join('と')
      return `${voice.foe}のデバフを${op.n}ターン延長。すでにかかっている${names}の数も${op.n}ずつ増やす`
    }
    case 'double':
      return `${voice[op.to]}の${op.statuses.map((id) => statuses[id].name).join('、')}を2倍にする（増加量は${op.statuses.length > 1 ? 'それぞれ' : ''}最大${op.most}）`
    case 'burst':
      return `${voice.foe}の${statuses[op.status].name}をすべて消費し、1つにつき${op.power}ダメージ`
    case 'forward':
      return `${voice.foe}のバフ・デバフの時間を${op.n}ターン進め、その間の効果を発動`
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

/** One sentence for each operation. 「、」 joins what belongs to the same one, so that nobody takes
 * a bonus or a condition for something separate, or the next operation for a part of it. */
function opsText(ops: readonly Op[], actor: Team, separator = '。'): string {
  const [first, second] = ops
  if (first?.do === 'hit' && first.element && second) {
    const sequence = elementalSequence(ops, first.power)
    if (sequence) return sequence
  }
  const texts: string[] = []
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    const next = ops[i + 1]
    const pair = op.do === 'give' && next?.do === 'give' && pairedGrants(op, next, actor)
    texts.push(pair || opText(op, actor))
    if (pair) i++
  }
  return texts.join(separator)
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
