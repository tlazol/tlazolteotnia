import { attacks, FOE, simulate, type TurnLog, US } from '../src/lib/buff-de-buff/engine.ts'
import type { Stage } from '../src/lib/buff-de-buff/stages.ts'
import { type StatusId, statuses, statusIds } from '../src/lib/buff-de-buff/statuses.ts'
import { getUnit } from '../src/lib/buff-de-buff/units.ts'

// Check effects that actually took part in an action. End-of-turn damage such as
// poison has no actor, so read the statuses at the damage event itself.
function evidence(turn: TurnLog, index: number, order: string[], log: TurnLog[]) {
  const { events, effects, after } = turn
  const { before, used, given, form } = effects[US]
  const enemy = events.find((e) => e.type === 'act' && e.team === FOE)
  const block = events.find((e) => e.type === 'blocked' && e.team === FOE)
  const action = enemy ? events.slice(0, events.indexOf(enemy)) : events
  const hits = action.filter((e) => e.type === 'hit' && e.team === FOE && e.amount > 0)
  return {
    id: order[turn.slot],
    form,
    before,
    given,
    us: used[US],
    foe: used[FOE],
    defense: effects[FOE]?.used[US],
    enemyUsed: effects[FOE]?.used[FOE],
    enemy: enemy?.type === 'act' ? enemy.name : undefined,
    blocked: block?.type === 'blocked' ? block.by : undefined,
    hits: hits.length,
    carried: index >= order.length ? log[order.length].effects[US].before[US] : undefined,
    changed: after.form !== form,
    delayed:
      index > 0 && after.form === form && !effects[FOE] && after.wait > log[index - 1].after.wait,
    doubled: (id: StatusId) => given[FOE][id] === 2 * (before[FOE][id] ?? 0),
    hurt: (by: StatusId, during?: StatusId) =>
      events.filter(
        (e) =>
          e.type === 'hurt' &&
          e.team === FOE &&
          e.by === by &&
          e.amount > 0 &&
          (!during || e.statuses[FOE][during])
      ).length
  }
}

type Step = (turn: ReturnType<typeof evidence>) => boolean | number | undefined
const doubles = ({ might, arcana, psyche }: ReturnType<typeof evidence>['us']) =>
  might || arcana || psyche
// Multiple steps must occur in order, on distinct turns of the same winning battle.
const lessons: Record<string, [string, Step, ...Step[]]> = {
  '1-1': ['攻撃力アップと脆弱を重ねる', (t) => t.us.might && t.foe.vulnerable && t.hits],
  '1-2': ['剣士の連続攻撃にためるを使う', (t) => t.id === 'swordsman' && t.us.charge && t.hits > 1],
  '1-3': ['こん棒を障壁で防ぐ', (t) => t.defense?.barrier],
  '1-4': [
    '力と鎧くだきを攻撃力アップで倍にする',
    (t) => t.us.strength && t.foe.sunder && t.us.might && t.hits > 1
  ],
  '1-5': [
    '毒を倍にして脆弱を重ねる',
    (t) => t.doubled('poison'),
    (t) => t.hurt('poison', 'vulnerable')
  ],
  '1-6': [
    '守備アップで耐えてからためるで攻める',
    (t) => t.defense?.guard,
    (t) => t.us.charge && t.hits
  ],
  '1-7': [
    '突進を受け流してから先陣武者で攻める',
    (t) => t.defense?.parry,
    (t) => t.id === 'vanguard' && t.hits
  ],
  '1-8': ['拍子とコンボを連続攻撃に乗せる', (t) => t.us.cadence && t.us.combo && t.hits > 1],
  '1-9': ['破砕で鎧くだきを積み上げる', (t) => t.foe.fracture && t.foe.sunder && t.hits > 1],

  '2-1': ['眠った敵に強い一撃を当てる', (t) => t.foe.sleep && t.us.charge && t.hits === 1],
  '2-2': ['魔法付与で攻撃力と魔力を両方使う', (t) => t.us.magicblade && t.us.might && t.us.arcana],
  '2-3': ['必中で回避を無視する', (t) => t.before[FOE].evade && t.us.truesight && t.hits],
  '2-4': ['脆弱の間に爆弾を爆発させる', (t) => t.hurt('bomb', 'vulnerable')],
  '2-5': [
    '号令で増えたバフをまとめて奪う',
    (t) => t.given[US].might && t.given[US].strength && t.given[US].guard
  ],
  '2-6': [
    '複数のデバフで忍者を強くする',
    (t) =>
      t.id === 'ninja' &&
      t.hits &&
      statusIds.filter((id) => t.foe[id] && statuses[id].kind === 'debuff').length > 1
  ],
  '2-7': [
    '呪詛を移して攻撃する',
    (t) => t.given[FOE].vulnerable && t.given[FOE].sunder,
    (t) => t.foe.vulnerable && t.foe.sunder
  ],
  '2-8': [
    '敵を遅らせて死の宣告の後に攻める',
    (t) => t.delayed,
    (t) => t.hurt('doom'),
    (t) => t.hits
  ],
  '2-9': ['精神付与で罪悪感を発動する', (t) => t.us.mindblade && t.foe.guilt],
  '2-10': [
    '感染で毒を増やして厄災を重ねる',
    (t) => t.before[FOE].infection && t.hurt('poison', 'infection'),
    (t) => t.hurt('poison', 'peril')
  ],
  '2-11': ['水ぬれと避雷針を重ねる', (t) => t.foe.wet && t.foe.conductor],
  '2-12': [
    '鱗粉を気絶で止めてためるで攻める',
    (t) => t.blocked === 'stun' && t.enemy === '眠りの鱗粉',
    (t) => t.us.charge && t.hits
  ],

  '3-1': ['攻撃役を1人に絞り強化する', (t) => t.us.charge && t.hits],
  '3-2': ['出血を倍にして連続攻撃する', (t) => t.doubled('bleed'), (t) => t.hurt('bleed') > 1],
  '3-3': [
    'ゾンビで回復をダメージに変えて精神攻撃も強める',
    (t) => t.hurt('undead'),
    (t) => t.foe.undead && t.hits
  ],
  '3-4': [
    '食いしばりの後に背水を使う',
    (t) => t.defense?.endure,
    (t) => t.us.desperation && t.hits
  ],
  '3-5': [
    '時止めで攻撃力アップと狂化を維持する',
    (t) => t.before[US].stop && t.us.might && t.us.berserk,
    (t) => !t.before[US].stop && t.us.might && t.us.berserk
  ],
  '3-6': [
    '奪った反射で光線を跳ね返す',
    (t) => t.id === 'thief' && t.given[US].reflect,
    (t) => t.enemy === '光線' && t.defense?.reflect
  ],
  '3-7': ['ためるを2周目に持ち越す', (t) => t.carried?.charge && t.us.charge && t.hits],
  '3-8': [
    'ダメージが2倍になるバフを次の首に持ち越す',
    (t) => t.changed && doubles(t.us),
    (t) => doubles(t.us) && t.hits
  ],
  '3-9': ['回避中の敵に残響で連続攻撃する', (t) => t.before[FOE].evade && t.us.echo && t.hits > 1],
  '3-10': ['祟りの時間を進める', (t) => t.foe.blight && t.hurt('blight')],
  '3-11': [
    '盾の舞で障壁を増やし重戦士で攻める',
    (t) => t.us.bolster && t.given[US].barrier && t.hits > 1,
    (t) => t.id === 'shieldbreaker' && t.us.barrier && t.hits
  ],
  '3-12': [
    '霜割れの間に連続攻撃で鎧くだきを増やす',
    (t) => t.foe.shatter && t.hits > 1 && t.given[FOE].sunder
  ],

  '4-1': [
    '死の宣告の後に強化した連撃を放つ',
    (t) => t.hurt('doom'),
    (t) => t.us.charge && t.us.multi && t.hits > 1
  ],
  '4-2': [
    '解除の後にバフを重ね直す',
    (t) => !t.blocked && (t.enemy === '夜風' || t.enemy === '夜のとばり'),
    (t) => t.us.might && t.us.charge && t.hits
  ],
  '4-3': [
    '力を蓄え勅令を止めて2周目に使う',
    (t) => t.enemy === '勅令' && !!t.blocked,
    (t) => t.carried?.strength && t.us.strength && t.hits
  ],
  '4-4': [
    '最初の竜に霜割れ、次の竜に避雷針を使う',
    (t) => t.form === 0 && t.foe.shatter && t.hits > 1 && t.given[FOE].sunder,
    (t) => t.form === 1 && t.foe.conductor
  ],
  '4-5': ['厄災で反撃を強める', (t) => t.hurt('counter', 'peril') > 1],
  '4-6': ['地雷と魔法の罠を一緒に起動する', (t) => t.hurt('mine') && t.hurt('trap')],
  '4-7': [
    '矢の雨を混乱でしのいで雷を落とす',
    (t) => t.enemy === '矢の雨' && t.enemyUsed?.confuse,
    (t) => t.foe.wet && t.foe.conductor
  ],
  '4-8': [
    '雪辱と背水を重ねて連続攻撃する',
    (t) => t.us.vendetta && t.us.desperation && t.us.curse && t.hits > 1
  ],
  '4-9': [
    '煮沸を止めて脆弱と厄災で毒を使い切る',
    (t) => t.enemy === '煮沸' && t.blocked === 'silence',
    (t) => t.id === 'gasman' && t.foe.poison && t.foe.vulnerable && t.foe.peril
  ],
  '4-10': [
    '石化が解けてから力で連続攻撃する',
    (t) => t.before[FOE].petrify,
    (t) => !t.before[FOE].petrify && t.us.strength && t.hits > 1
  ],
  '4-11': [
    '祝福された回復をゾンビで逆転する',
    (t) => t.enemy === '蘇生' && t.enemyUsed?.grace && t.enemyUsed.undead && t.hurt('undead')
  ],
  '4-12': [
    '星巡りのバフを奪い大志に使う',
    (t) => t.given[US].will && t.given[US].strength && t.given[US].might,
    (t) => t.us.ambition && t.us.will && t.hits
  ],
  '4-13': ['水ぬれと避雷針を重ねて弱点を突く', (t) => t.foe.wet && t.foe.conductor],
  '4-14': [
    '時止めで水ぬれを延ばし2周目に隕石を強める',
    (t) => t.before[FOE].stop && t.given[FOE].wet,
    (t) => !!t.carried && t.id === 'comet' && t.us.arcana && t.foe.wet && t.hits
  ],
  '4-15': [
    '加護を消費し祓魔師で罪悪感と動揺を移す',
    (t) => t.foe.immunity,
    (t) => t.id === 'exorcist' && t.given[FOE].guilt && t.given[FOE].shaken,
    (t) => t.foe.guilt && t.foe.shaken
  ],
  '4-16': [
    '回避と食いしばりと加護を奪う',
    (t) => t.given[US].evade && t.given[US].endure && t.given[US].immunity
  ],
  '5-1': [
    '最初の10人で5形態を攻略する',
    (t) => t.form === 0 && t.us.strength && t.hits > 1,
    (t) => t.form === 1 && t.given[US].reflect,
    (t) => t.form === 2 && t.enemy === '霧散' && t.blocked === 'silence',
    (t) => t.form === 3 && t.foe.guilt && t.hits,
    (t) => t.form === 4 && t.us.charge && t.us.strength && t.hits > 1
  ]
}

// A faster win can skip the lesson entirely. Keep separate witnesses only for
// hints that the solver's best lines miss. A shorter party changes the round length.
const examples: Record<string, string> = {
  '1-7': 'fencer priest wizard vanguard swordsman warrior',
  '3-8': 'monk stormcaller priest runeblade mentor paladin',
  '3-11': 'architect fencer mason juggler priest twins shieldbreaker',
  '4-1': 'reaper mentor strategist twins sage hydromancer wizard railgunner',
  '4-2': 'contrarian swordsman bomber engraver twins fortuneteller mentor priest berserker',
  '4-3': 'bannerman twins priest mentor wizard juggler phoenix petrifier',
  '4-4': 'glazier juggler dancer mentor skater tinker glacialist',
  '4-6': 'sapper warder trapper magnetist coroner wizard thundersmith juggler',
  '4-8': 'bandmaster potter outlaw gravekeeper fairy gladiator brawler',
  '4-9': 'desertguide ratcatcher poisoner librarian torturer coroner wizard gasman',
  '4-13': 'tinker scout bellringer yogi hydromancer sage beastmaster comet',
  '4-14': 'thief sage hydromancer comet librarian yogi beastmaster painter tinker clockmaker',
  '4-15': 'yogi scribe potter stargazer herald exorcist blackknight',
  '5-1': 'avenger strategist drummer juggler thief yogi judge bishop monk librarian'
}

export function checkLesson(
  stage: Stage,
  solution: string[]
): { goal: string; met: boolean; order?: string[] } {
  const lesson = lessons[stage.id]
  if (!lesson) return { goal: '学習目標が未設定', met: false }
  const [goal, ...steps] = lesson
  for (const order of [solution, examples[stage.id]?.split(' ')]) {
    if (
      !order?.length ||
      order.length > stage.pick ||
      new Set(order).size !== order.length ||
      !order.every((id) => stage.pool.includes(id))
    )
      continue
    if (stage.pick === stage.pool.length && order.length !== stage.pick) continue
    if (stage.id === '5-1' && !stage.first.every((id) => order.includes(id))) continue
    const units = order.map(getUnit)
    if (stage.id === '3-1' && units.filter((unit) => attacks(unit.ops)).length !== 1) continue
    const { won, log } = simulate(stage.battle, units, true)
    if (!won) continue
    let step = 0
    for (const [index, turn] of log.entries()) {
      if (steps[step](evidence(turn, index, order, log))) step++
      if (step === steps.length) return { goal, met: true, order }
    }
  }
  return { goal, met: false }
}
