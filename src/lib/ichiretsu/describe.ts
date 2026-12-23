import {
  type BattleEvent,
  type Condition,
  elementNames,
  type Op,
  type Scale,
  type Team,
  US
} from './engine.ts'
import { amountText, type StatusId, statuses, statusKindNames } from './statuses.ts'

// Skill text is generated from the same data the engine runs, so it cannot drift from
// what a skill really does.

// Everything is told from the player's side, whoever is acting.
type Voice = { own: string; foe: string }
const ally: Voice = { own: '味方', foe: '敵' }
const enemy: Voice = { own: '敵', foe: '味方' }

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
  return `${basis[scale.by]}、${multiple ? '1発の' : ''}威力が${scale.add}上がる`
}

// On a card the remaining count includes the current ally. A skill description
// looks forward from the ally who grants the effect.
export function remainingText(team: Team, id: StatusId, n: number) {
  const status = statuses[id]
  if (status.decay !== 'turn') return amountText(id, n)
  return team === US && status.kind === 'buff' && status.family !== '仕掛け'
    ? `残り${n}人分`
    : `残り${n}ターン`
}

function stackText(ids: StatusId[]) {
  const names = ids.map((id) => statuses[id].name).join('、')
  if (ids.length === 1 && ids[0] === 'strength') return names
  if (ids.length === 1 && ids[0] === 'sunder') return `${names}の値`
  return `${names}の強さ`
}

function grantText(recipient: string, id: StatusId, n: number) {
  const status = statuses[id]
  if (status.decay === 'stack') return `${recipient}の${stackText([id])}を${n}上げる`
  if (id === 'bomb') return `${n}ターン後に爆発する爆弾を${recipient}に仕掛ける`
  if (recipient === '味方' && status.kind === 'buff' && status.family !== '仕掛け') {
    if (id === 'charge' && n === 1) return `${status.text}になる`
    if (status.decay === 'turn') {
      const next = `次の${n}人`
      if (id === 'might' || id === 'arcana') return `${next}は${status.text}になる`
      if (status.family === '属性') return `${next}が使う${status.text}する`
      if (id === 'truesight' || id === 'pierce') return `${next}の攻撃に「${status.name}」を付ける`
      // Defences already apply if the enemy strikes right after this skill.
      if (status.family === '守り') return `味方に「${status.name}」をかける（${next}まで）`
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
      const element = op.element ? `${elementNames[op.element]}属性` : ''
      const kind = op.blade || !element ? '物理' : element
      const shots = op.times && op.times > 1 ? `${op.times}発` : ''
      const extras = [
        op.blade ? element : '',
        op.pierce ? '貫通' : '',
        op.sure ? '必中' : ''
      ].filter(Boolean)
      const properties = extras.length ? `（${extras.join('、')}）` : ''
      const scale = op.scale ? `。${scaleText(op.scale, voice, !!shots)}` : ''
      return `${voice.foe}に威力${op.power}の${kind}攻撃を${shots}放つ${properties}${scale}`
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
      return `${voice.foe}のバフとデバフを対になるもの同士で入れ替える`
    case 'swap':
      return '敵と味方のバフ・デバフをすべて入れ替える'
    case 'extend':
      return op.to === 'own'
        ? `${voice.own}のバフを${op.n}${voice === ally ? '人分' : 'ターン'}延長する`
        : `${voice.foe}のデバフを${op.n}ターン延長する`
    case 'double':
      return `${voice[op.to]}の${stackText(op.statuses)}を2倍にする（増加量は${op.statuses.length > 1 ? 'それぞれ' : ''}最大${op.most}）`
    case 'burst':
      return `${voice.foe}の${statuses[op.status].name}をすべて消費し、強さ1につき${op.power}ダメージを与える`
    case 'forward':
      return `${voice.foe}のバフ・デバフだけを${op.n}ターン進める`
    case 'delay':
      return `${voice.foe}の次の行動を${op.n}ターン遅らせる`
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
        !yes.element &&
        !no.element
      ) {
        return `${voice.foe}に物理攻撃を放つ。${when}威力は${yes.power}、それ以外は${no.power}になる`
      }
      return `${when}、${opsText(op.then, voice)}${
        op.else.length ? `。それ以外は${opsText(op.else, voice)}` : ''
      }`
    }
  }
}

function elementalSequence(ops: Op[], voice: Voice) {
  const elements = []
  const first = ops[0]
  if (first.do !== 'hit') return
  for (const op of ops) {
    if (!simpleHit(op) || !op.element || op.power !== first.power) return
    elements.push(elementNames[op.element])
  }
  return `${voice.foe}に${elements.join('、')}の順で、威力${first.power}の属性攻撃を1発ずつ放つ`
}

// Immunity can block just the first effect, so keep the order explicit.
function pairedGrants(first: Op, second: Op, voice: Voice) {
  if (
    first.do !== 'give' ||
    second.do !== 'give' ||
    first.to !== second.to ||
    first.n !== second.n ||
    first.status === second.status
  )
    return
  const a = statuses[first.status]
  const b = statuses[second.status]
  const to = voice[first.to]
  if (a.decay === 'stack' && b.decay === 'stack') {
    return `${to}の${a.name}と${b.name}の強さを順に${first.n}ずつ上げる`
  }
  if (a.decay === 'turn' && b.decay === 'turn' && a.kind === 'debuff' && b.kind === 'debuff') {
    return `${to}に「${a.name}」と「${b.name}」を順にかける（各${first.n}ターン）`
  }
}

function opsText(ops: Op[], voice: Voice): string {
  if (ops.length > 1) {
    const sequence = elementalSequence(ops, voice)
    if (sequence) return sequence
    const pair = pairedGrants(ops[0], ops[1], voice)
    if (pair) return [pair, ...ops.slice(2).map((op) => opText(op, voice))].join('。')
  }
  return ops.map((op) => opText(op, voice)).join('。')
}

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

export function matchesSkill(ops: Op[], query: string) {
  const text = skillText(ops)
  // バフ is also the last two characters of デバフ.
  const searchable =
    query === statusKindNames.buff ? text.replaceAll(statusKindNames.debuff, '') : text
  return (
    searchable.includes(query) ||
    mentioned(ops).some((id) => {
      const { name, kind } = statuses[id]
      return name.includes(query) || statusKindNames[kind] === query
    })
  )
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
