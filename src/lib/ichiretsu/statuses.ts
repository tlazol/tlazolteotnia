// Every status is one number on one side of the field, and that number means one of
// three things: how many more turns it lasts, how many times it can still be used, or
// how strong it is. The same table serves the party and the enemy.
export type Decay = 'turn' | 'use' | 'stack'
export const statusKindNames = { buff: 'バフ', debuff: 'デバフ' } as const
export type StatusKind = keyof typeof statusKindNames
export type StatusFamily = '攻撃' | '守り' | '継続' | '行動' | '属性' | '仕掛け'

type StatusSpec = {
  name: string
  /** One character for the badge. */
  mark: string
  kind: StatusKind
  decay: Decay
  family: StatusFamily
  text: string
}

export const BOMB_DAMAGE = 80
export const BURN_DAMAGE = 6
export const LEECH_DAMAGE = 6
export const SHOCK_DAMAGE = 15
export const HIT_CAP = 20
export const FROG_DAMAGE = 3

const table = {
  // ---- Buffs: attack
  might: s('攻撃力アップ', '攻', 'buff', 'turn', '攻撃', '物理攻撃のダメージが2倍'),
  arcana: s('魔力アップ', '魔', 'buff', 'turn', '攻撃', '属性攻撃のダメージが2倍'),
  strength: s('力', '力', 'buff', 'stack', '攻撃', '攻撃1発ごとの威力に力の値を足す'),
  charge: s('ためる', '溜', 'buff', 'use', '攻撃', '次の攻撃のダメージが3倍'),
  crit: s(
    '会心',
    '会',
    'buff',
    'use',
    '攻撃',
    '次の攻撃のダメージが2倍。守備アップ・結界・障壁を無視'
  ),
  multi: s('連撃', '連', 'buff', 'use', '攻撃', '次の攻撃の発数が2倍'),
  pierce: s('貫通', '貫', 'buff', 'turn', '攻撃', '守備アップ・結界・障壁を無視して攻撃'),
  truesight: s('必中', '必', 'buff', 'turn', '攻撃', '回避と暗闇を無視して攻撃'),
  desperation: s('背水', '背', 'buff', 'turn', '攻撃', 'HPが半分以下なら攻撃で与えるダメージが2倍'),
  momentum: s('高揚', '昂', 'buff', 'turn', '攻撃', '毎ターン、力が1増える'),
  drain: s('吸血', '吸', 'buff', 'turn', '攻撃', '攻撃1発ごとに、与えたダメージの半分だけHPを回復'),
  toxic: s('毒の刃', '刃', 'buff', 'turn', '攻撃', '攻撃が1発当たるたびに相手の毒が2増える'),
  combo: s(
    'コンボ',
    '続',
    'buff',
    'stack',
    '攻撃',
    '攻撃技を使うたびに1増え、攻撃以外の行動で0に戻る'
  ),
  // ---- Buffs: elements
  fireblade: s('炎付与', '炎', 'buff', 'turn', '属性', '無属性の物理攻撃に炎属性を追加'),
  iceblade: s('氷付与', '氷', 'buff', 'turn', '属性', '無属性の物理攻撃に氷属性を追加'),
  boltblade: s('雷付与', '雷', 'buff', 'turn', '属性', '無属性の物理攻撃に雷属性を追加'),
  // ---- Buffs: defence
  guard: s('守備アップ', '守', 'buff', 'turn', '守り', '受ける物理ダメージが半分'),
  ward: s('結界', '結', 'buff', 'turn', '守り', '受ける属性ダメージが半分'),
  barrier: s(
    '障壁',
    '盾',
    'buff',
    'stack',
    '守り',
    '攻撃のダメージを障壁の強さまで防ぐ。防いだ分だけ障壁が減る'
  ),
  evade: s('回避', '避', 'buff', 'use', '守り', '必中以外の攻撃を1発よける'),
  reflect: s('反射', '鏡', 'buff', 'use', '守り', '属性攻撃を1発跳ね返す'),
  thorns: s(
    'とげ',
    '棘',
    'buff',
    'stack',
    '守り',
    '物理攻撃を1発受けるたび、相手にとげの強さと同じダメージ'
  ),
  cap: s('金剛', '金', 'buff', 'turn', '守り', `攻撃1発で受けるダメージの上限は${HIT_CAP}`),
  endure: s('食いしばり', '耐', 'buff', 'use', '守り', 'HPが0になるとき、1だけ残る'),
  regen: s('再生', '癒', 'buff', 'turn', '守り', '毎ターン、HPを4回復'),
  immunity: s('加護', '加', 'buff', 'use', '守り', 'デバフを1回防ぐ'),
  rage: s('激怒', '怒', 'buff', 'turn', '守り', '攻撃を1発受けるたびに力が2増える'),
  link: s('道連れ', '縁', 'buff', 'turn', '守り', '受けたダメージを相手にも与える'),
  // ---- Buffs: actions
  haste: s('加速', '速', 'buff', 'use', '行動', '次の行動を2回行う'),
  // ---- Both sides of the coin
  berserk: s(
    '狂化',
    '狂',
    'buff',
    'turn',
    '攻撃',
    '攻撃で与えるダメージと受けるダメージがともに2倍'
  ),
  stop: s(
    '時止め',
    '止',
    'buff',
    'turn',
    '行動',
    '他のバフ・デバフの残りターン数が減らず、毎ターンの効果も止まる。敵にかかると次の行動までのカウントも止まる'
  ),
  // ---- Debuffs: attack and defence
  weak: s('脱力', '脱', 'debuff', 'turn', '攻撃', '攻撃で与えるダメージが半分'),
  blind: s('暗闇', '暗', 'debuff', 'turn', '攻撃', '必中以外の物理攻撃が外れる'),
  vulnerable: s('脆弱', '脆', 'debuff', 'turn', '守り', '攻撃や毒、爆弾などで受けるダメージが2倍'),
  sunder: s(
    '鎧くだき',
    '砕',
    'debuff',
    'stack',
    '守り',
    '受ける攻撃1発ごとの威力に鎧くだきの値を足す'
  ),
  expose: s('弱点露出', '弱', 'debuff', 'turn', '属性', '受ける属性ダメージが2倍'),
  wet: s('水ぬれ', '水', 'debuff', 'turn', '属性', '受ける雷ダメージが2倍、炎ダメージが半分'),
  oil: s('油まみれ', '油', 'debuff', 'use', '属性', '次に受ける炎攻撃1発のダメージが3倍'),
  mini: s(
    '小人',
    '小',
    'debuff',
    'turn',
    '攻撃',
    '与える物理ダメージが4分の1、受ける物理ダメージが2倍'
  ),
  // ---- Debuffs: over time
  poison: s(
    '毒',
    '毒',
    'debuff',
    'stack',
    '継続',
    '毎ターン、毒の強さと同じダメージを受け、強さが1減る'
  ),
  venom: s(
    '猛毒',
    '猛',
    'debuff',
    'stack',
    '継続',
    '毎ターン、猛毒の強さと同じダメージを受け、強さが1増える'
  ),
  burn: s(
    'やけど',
    '焼',
    'debuff',
    'turn',
    '継続',
    `毎ターン${BURN_DAMAGE}ダメージを受ける。与える物理ダメージが半分`
  ),
  bleed: s(
    '出血',
    '血',
    'debuff',
    'stack',
    '継続',
    '攻撃を1発受けるたびに、出血の強さと同じ追加ダメージを受け、強さが1減る'
  ),
  shock: s(
    '感電',
    '電',
    'debuff',
    'use',
    '継続',
    `攻撃を1発受けるたびに${SHOCK_DAMAGE}の追加ダメージ`
  ),
  leech: s(
    '寄生',
    '寄',
    'debuff',
    'turn',
    '継続',
    `毎ターン${LEECH_DAMAGE}ダメージを受け、相手のHPが${LEECH_DAMAGE}回復`
  ),
  plague: s(
    '疫病',
    '疫',
    'debuff',
    'turn',
    '継続',
    '毎ターン、受けているデバフ1種類につき3ダメージ'
  ),
  bomb: s(
    '爆弾',
    '爆',
    'debuff',
    'turn',
    '仕掛け',
    `残りターン数が0になると${BOMB_DAMAGE}ダメージ`
  ),
  doom: s(
    '死の宣告',
    '死',
    'debuff',
    'turn',
    '仕掛け',
    '残りターン数が0になると、味方はHPをすべて失い、敵は残りHPの半分を失う'
  ),
  noheal: s('禁癒', '禁', 'debuff', 'turn', '継続', 'HPを回復できない'),
  undead: s(
    'ゾンビ',
    '屍',
    'debuff',
    'turn',
    '継続',
    '回復がダメージに変わる。受ける聖ダメージが2倍'
  ),
  // ---- Debuffs: actions
  stun: s('気絶', '気', 'debuff', 'use', '行動', '次の行動を失う'),
  freeze: s(
    '凍結',
    '凍',
    'debuff',
    'use',
    '行動',
    '次の行動を失う。先に物理攻撃を受けると、その1発のダメージが2倍になり凍結が1回減る'
  ),
  sleep: s(
    '眠り',
    '眠',
    'debuff',
    'turn',
    '行動',
    '行動できない。攻撃を受けるとその1発のダメージが2倍になり、目を覚ます'
  ),
  paralyze: s('まひ', '痺', 'debuff', 'turn', '行動', '行動できない'),
  petrify: s('石化', '石', 'debuff', 'turn', '行動', '行動できない。攻撃で受けるダメージが半分'),
  confuse: s('混乱', '乱', 'debuff', 'use', '行動', '次の攻撃の対象が自分になる'),
  charm: s('魅了', '魅', 'debuff', 'use', '行動', '次の行動を相手の技として実行する'),
  silence: s('沈黙', '黙', 'debuff', 'turn', '行動', '魔法を使えない'),
  frog: s(
    'カエル',
    '蛙',
    'debuff',
    'use',
    '行動',
    `次の行動が体当たり（物理 ${FROG_DAMAGE}）になる`
  ),
  fear: s('恐怖', '恐', 'debuff', 'turn', '行動', 'バフを受けられない')
}

function s(
  name: string,
  mark: string,
  kind: StatusKind,
  decay: Decay,
  family: StatusFamily,
  text: string
): StatusSpec {
  return { name, mark, kind, decay, family, text }
}

export type StatusId = keyof typeof table
export const statuses: Record<StatusId, StatusSpec> = table
export const statusIds = Object.keys(table) as StatusId[]
export const statusCount = statusIds.length
export const statusIndex = Object.fromEntries(statusIds.map((id, i) => [id, i])) as Record<
  StatusId,
  number
>

/** What each status turns into when it is flipped inside out. */
export const opposites: readonly (readonly [StatusId, StatusId])[] = [
  ['might', 'weak'],
  ['guard', 'vulnerable'],
  ['ward', 'expose'],
  ['arcana', 'silence'],
  ['strength', 'sunder'],
  ['regen', 'leech'],
  ['thorns', 'bleed'],
  ['truesight', 'blind'],
  ['haste', 'stun'],
  ['evade', 'shock'],
  ['immunity', 'freeze'],
  ['rage', 'fear']
]

export const amountText = (id: StatusId, n: number) =>
  statuses[id].decay === 'turn' ? `${n}ターン` : statuses[id].decay === 'use' ? `${n}回` : `${n}`
