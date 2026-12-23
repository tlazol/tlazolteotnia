import {
  type BattleEvent,
  type Condition,
  elementNames,
  type Op,
  type Scale,
  type Target
} from './engine.ts'
import { amountText, type StatusId, statuses } from './statuses.ts'

// Skill text is generated from the same data the engine runs, so it cannot drift from
// what a skill really does.

// Everything is told from the player's side, whoever is acting.
type Voice = { own: string; foe: string }
const ally: Voice = { own: '味方', foe: '敵' }
const enemy: Voice = { own: '敵', foe: '味方' }

function scaleText(scale: Scale, { own, foe }: Voice) {
  const basis = {
    foeDebuffs: `${foe}の弱体1種につき`,
    ownBuffs: `${own}の強化1種につき`,
    lost: `${own}が失ったHP10につき`,
    turn: '1手目から毎手',
    left: 'この後の1手につき',
    combo: 'コンボ1につき',
    barrier: `${own}の障壁1につき`
  }
  return `${basis[scale.by]}＋${scale.add}`
}

function conditionText(when: Condition, voice: Voice) {
  const who = voice[when.on]
  if (when.is === 'hpAtMost') return `${who}のHPが${when.percent}%以下なら`
  if (when.is === 'hpFull') return `${who}のHPが最大なら`
  const names = when.any.map((id) => statuses[id].name)
  return `${who}が${names.join('・')}${names.length > 1 ? 'のどれか' : ''}なら`
}

function opText(op: Op, voice: Voice): string {
  const side = (to: Target) => voice[to]
  switch (op.do) {
    case 'hit': {
      const kind = op.element ? `${op.blade ? '物理＋' : ''}${elementNames[op.element]}` : '物理'
      const extras = [
        op.pierce ? '貫通' : '',
        op.sure ? '必中' : '',
        op.scale ? scaleText(op.scale, voice) : ''
      ].filter(Boolean)
      return `${kind} ${op.power}${op.times && op.times > 1 ? `×${op.times}発` : ''}${
        extras.length ? `（${extras.join('、')}）` : ''
      }`
    }
    case 'give': {
      const status = statuses[op.status]
      return status.decay === 'stack'
        ? `${side(op.to)}の${status.name}＋${op.n}`
        : `${side(op.to)}に${status.name} ${amountText(op.status, op.n)}`
    }
    case 'heal':
      return `${voice.own}のHPを${op.n}回復`
    case 'pay':
      return `${voice.own}のHPを${op.n}消費（下限1）`
    case 'cleanse':
      return `${voice.own}の弱体をすべて解除`
    case 'dispel':
      return `${voice.foe}の強化をすべて解除`
    case 'steal':
      return `${voice.foe}の強化をすべて奪う`
    case 'pass':
      return `${voice.own}の弱体をすべて${voice.foe}に移す`
    case 'flip':
      return `${voice.foe}の強化と弱体を対になるもの同士で入れ替える`
    case 'swap':
      return '敵と味方の状態をすべて入れ替える'
    case 'extend':
      return `${side(op.to)}の${op.to === 'own' ? '強化' : '弱体'}の残り手数を${op.n}手延長`
    case 'double':
      return `${side(op.to)}の${op.statuses.map((id) => statuses[id].name).join('・')}を2倍（${op.statuses.length > 1 ? '各' : ''}＋${op.most}まで）`
    case 'burst':
      return `${voice.foe}の${statuses[op.status].name}を全消費（1につき${op.power}ダメージ）`
    case 'forward':
      return `${voice.foe}の状態だけを${op.n}手進める`
    case 'delay':
      return `${voice.foe}の次の行動を${op.n}手遅らせる`
    case 'mimic':
      return '直前の味方の技を使う'
    case 'if':
      return `${conditionText(op.when, voice)}${opsText(op.then, voice)}${
        op.else.length ? `、それ以外は${opsText(op.else, voice)}` : ''
      }`
  }
}

const opsText = (ops: Op[], voice: Voice) => ops.map((op) => opText(op, voice)).join(' → ')

export const skillText = (ops: Op[]) => opsText(ops, ally)
export const enemyActText = (ops: Op[]) => opsText(ops, enemy)

/** The statuses a skill mentions, for the glossary under it. */
export function mentioned(ops: Op[]): StatusId[] {
  const found = new Set<StatusId>()
  const visit = (list: Op[]) => {
    for (const op of list) {
      if (op.do === 'give' || op.do === 'burst') found.add(op.status)
      if (op.do === 'double') for (const id of op.statuses) found.add(id)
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

const sides = ['味方', '敵']
/** One line of the battle record. */
export function eventText(event: BattleEvent, formNames: string[]): string {
  switch (event.type) {
    case 'act':
      return event.team === 0 ? '' : `敵の技「${event.name}」`
    case 'blocked':
      return `${sides[event.team]}は${statuses[event.by].name}で行動できない`
    case 'hit': {
      const target = sides[event.team]
      if (event.result === 'miss')
        return event.terms[0] === '回避'
          ? `${target}が攻撃を回避`
          : `暗闇で${target}への攻撃が外れた`
      const damage = `${target}に${event.amount}ダメージ`
      if (event.terms.length === 1 && event.terms[0] === `威力${event.amount}`) return damage
      return `${damage}（${event.terms.join('、')}）`
    }
    case 'hurt':
      return event.by === 'pay'
        ? `${sides[event.team]}のHPを${event.amount}消費`
        : `${statuses[event.by].name}で${sides[event.team]}に${event.amount}ダメージ`
    case 'heal':
      return `${sides[event.team]}のHPが${event.amount}回復`
    case 'status':
      return `${sides[event.team]}の${statuses[event.status].name}が${amountText(event.status, event.n)}になった`
    case 'resist':
      return `${sides[event.team]}は${statuses[event.by].name}で${statuses[event.status].name}を無効化`
    case 'note':
      return `${sides[event.team]}　${event.text}`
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
