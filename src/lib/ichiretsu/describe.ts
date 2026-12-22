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

const scaleText: Record<Scale['by'], string> = {
  foeDebuffs: '相手の弱体1種ごとに',
  ownBuffs: '自分側の強化1種ごとに',
  lost: '減ったHP10ごとに',
  turn: '経過した1手ごとに',
  left: '残りの1手ごとに',
  combo: 'コンボ1ごとに',
  barrier: '障壁1ごとに'
}

// Everything is told from the player's side, whoever is acting.
type Voice = { own: string; foe: string }
const ally: Voice = { own: '味方', foe: '敵' }
const enemy: Voice = { own: '敵自身', foe: '味方' }

function conditionText(when: Condition, voice: Voice) {
  const who = voice[when.on]
  if (when.is === 'hpAtMost') return `${who}のHPが${when.percent}%以下なら`
  if (when.is === 'hpFull') return `${who}のHPが満タンなら`
  return `${who}が${when.any.map((id) => statuses[id].name).join('・')}なら`
}

function opText(op: Op, voice: Voice): string {
  const side = (to: Target) => voice[to]
  switch (op.do) {
    case 'hit': {
      const kind = op.element ? `${op.blade ? '物理＋' : ''}${elementNames[op.element]}` : '物理'
      const extras = [
        op.pierce ? '貫通' : '',
        op.sure ? '必中' : '',
        op.scale ? `${scaleText[op.scale.by]}＋${op.scale.add}` : ''
      ].filter(Boolean)
      return `${kind}${op.power}${op.times && op.times > 1 ? `×${op.times}発` : ''}${
        extras.length ? `（${extras.join('、')}）` : ''
      }`
    }
    case 'give':
      return `${side(op.to)}に${statuses[op.status].name} ${amountText(op.status, op.n)}`
    case 'heal':
      return `HPを${op.n}回復`
    case 'pay':
      return `${voice.own}のHPを${op.n}けずる`
    case 'cleanse':
      return `${voice.own}の弱体をすべて消す`
    case 'dispel':
      return `${voice.foe}の強化をすべて消す`
    case 'steal':
      return `${voice.foe}の強化をすべて奪う`
    case 'pass':
      return `${voice.own}の弱体をすべて${voice.foe}に移す`
    case 'flip':
      return `${voice.foe}の強化と弱体をひっくり返す`
    case 'swap':
      return '敵と味方の状態をまるごと入れ替える'
    case 'extend':
      return `手数で続く${side(op.to)}の${op.to === 'own' ? '強化' : '弱体'}を＋${op.n}手`
    case 'double':
      return `${side(op.to)}の${op.statuses.map((id) => statuses[id].name).join('・')}を2倍（＋${op.most}まで）`
    case 'burst':
      return `${voice.foe}の${statuses[op.status].name}をすべて使い、1につき${op.power}ダメージ`
    case 'forward':
      return `${voice.foe}の状態の時間を${op.n}手すすめる`
    case 'delay':
      return `${voice.foe}の次の行動を${op.n}手おくらせる`
    case 'mimic':
      return '直前の味方と同じことをする'
    case 'if':
      return `${conditionText(op.when, voice)}${opsText(op.then, voice)}${
        op.else.length ? `、ちがえば${opsText(op.else, voice)}` : ''
      }`
  }
}

const opsText = (ops: Op[], voice: Voice) => ops.map((op) => opText(op, voice)).join('、')

export const skillText = (ops: Op[]) => opsText(ops, ally)
export const enemyActText = (ops: Op[]) => opsText(ops, enemy)

/** The statuses a skill mentions, for the glossary under it. */
export function mentioned(ops: Op[]): StatusId[] {
  const found = new Set<StatusId>()
  const visit = (list: Op[]) => {
    for (const op of list) {
      if (op.do === 'give' || op.do === 'burst') found.add(op.status)
      if (op.do === 'double') for (const id of op.statuses) found.add(id)
      if (op.do === 'hit' && op.scale?.by === 'combo') found.add('combo')
      if (op.do === 'hit' && op.scale?.by === 'barrier') found.add('barrier')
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
      return event.team === 0 ? '' : `敵の行動：${event.name}`
    case 'blocked':
      return `${sides[event.team]}は${statuses[event.by].name}で行動できない`
    case 'hit':
      return event.result === 'miss'
        ? `${sides[event.team]}への攻撃は${event.terms[0]}で外れた`
        : `${sides[event.team]}に${event.amount}（${event.terms.join(' ')}）`
    case 'hurt':
      return `${sides[event.team]}に${event.amount}（${event.by === 'pay' ? '代償' : statuses[event.by].name}）`
    case 'heal':
      return `${sides[event.team]}のHPが${event.amount}回復`
    case 'status':
      return `${sides[event.team]}の${statuses[event.status].name}が${amountText(event.status, event.n)}に`
    case 'resist':
      return `${sides[event.team]}は${statuses[event.by].name}で${statuses[event.status].name}を受けない`
    case 'note':
      return `${sides[event.team]}：${event.text}`
    case 'form':
      return `${formNames[event.form]}があらわれた`
  }
}
