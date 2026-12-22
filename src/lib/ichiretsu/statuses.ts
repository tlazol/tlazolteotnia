// Every status is one number on one side of the field, and that number means one of
// three things: how many more turns it lasts, how many times it can still be used, or
// how strong it is. The same table serves the party and the enemy.
export type Decay = 'turn' | 'use' | 'stack'
export type StatusKind = 'buff' | 'debuff'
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
  arcana: s('魔力アップ', '魔', 'buff', 'turn', '攻撃', '属性つき攻撃のダメージが2倍'),
  strength: s('力', '力', 'buff', 'stack', '攻撃', '攻撃1発ごとの元の威力に、数字のぶん足す'),
  charge: s('ためる', '溜', 'buff', 'use', '攻撃', '次の攻撃のダメージが3倍'),
  crit: s('会心', '会', 'buff', 'use', '攻撃', '次の攻撃のダメージが2倍。守りと障壁を無視'),
  multi: s('連撃', '連', 'buff', 'use', '攻撃', '次の攻撃の発数が2倍'),
  pierce: s('貫通', '貫', 'buff', 'turn', '攻撃', '守備・結界・障壁を無視して攻撃'),
  truesight: s('必中', '必', 'buff', 'turn', '攻撃', '回避と暗闇を無視して攻撃'),
  desperation: s('背水', '背', 'buff', 'turn', '攻撃', 'HPが半分以下なら与えるダメージが2倍'),
  momentum: s('高揚', '昂', 'buff', 'turn', '攻撃', '毎手、力が1ふえる'),
  drain: s('吸血', '吸', 'buff', 'turn', '攻撃', '攻撃で与えたダメージの半分だけHPを回復'),
  toxic: s('毒の刃', '刃', 'buff', 'turn', '攻撃', '攻撃が1発当たるたび、相手の毒を2ふやす'),
  combo: s('コンボ', '続', 'buff', 'stack', '攻撃', '攻撃するたび1ふえる。攻撃以外の行動で消える'),
  // ---- Buffs: elements
  fireblade: s('炎付与', '炎', 'buff', 'turn', '属性', '物理攻撃に炎がつく（物理でも炎でもある）'),
  iceblade: s('氷付与', '氷', 'buff', 'turn', '属性', '物理攻撃に氷がつく（物理でも氷でもある）'),
  boltblade: s('雷付与', '雷', 'buff', 'turn', '属性', '物理攻撃に雷がつく（物理でも雷でもある）'),
  // ---- Buffs: defence
  guard: s('守備アップ', '守', 'buff', 'turn', '守り', '受ける物理ダメージが半分'),
  ward: s('結界', '結', 'buff', 'turn', '守り', '受ける属性ダメージが半分'),
  barrier: s('障壁', '盾', 'buff', 'stack', '守り', '攻撃のダメージを、数字のぶん肩代わりする'),
  evade: s('回避', '避', 'buff', 'use', '守り', '攻撃を1発よける'),
  reflect: s('反射', '鏡', 'buff', 'use', '守り', '属性つき攻撃を1発はね返す'),
  thorns: s('とげ', '棘', 'buff', 'stack', '守り', '物理攻撃を1発受けるたび、数字のぶんやり返す'),
  cap: s('金剛', '金', 'buff', 'turn', '守り', `攻撃1発で受けるダメージが${HIT_CAP}まで`),
  endure: s('食いしばり', '耐', 'buff', 'use', '守り', '力尽きるダメージを受けてもHP1で残る'),
  regen: s('再生', '癒', 'buff', 'turn', '守り', '毎手、HPを4回復'),
  immunity: s('加護', '加', 'buff', 'use', '守り', '弱体を1回ふせぐ'),
  rage: s('激怒', '怒', 'buff', 'turn', '守り', '攻撃を1発受けるたび、力が2ふえる'),
  link: s('道連れ', '縁', 'buff', 'turn', '守り', '自分が受けたダメージを相手にも与える'),
  // ---- Buffs: actions
  haste: s('加速', '速', 'buff', 'use', '行動', '次の行動を2回くり返す'),
  // ---- Both sides of the coin
  berserk: s('狂化', '狂', 'buff', 'turn', '攻撃', '与えるダメージも、攻撃で受けるダメージも2倍'),
  stop: s(
    '時止め',
    '止',
    'buff',
    'turn',
    '行動',
    '他の状態が減らず、発動もしない。敵なら行動までの手数も進まない'
  ),
  // ---- Debuffs: attack and defence
  weak: s('脱力', '脱', 'debuff', 'turn', '攻撃', '攻撃で与えるダメージが半分'),
  blind: s('暗闇', '暗', 'debuff', 'turn', '攻撃', '物理攻撃がすべて外れる'),
  vulnerable: s('脆弱', '脆', 'debuff', 'turn', '守り', '受けるダメージが2倍。毒や爆弾にも効く'),
  sunder: s(
    '鎧くだき',
    '砕',
    'debuff',
    'stack',
    '守り',
    '受ける攻撃1発ごとの元の威力に、数字のぶん足す'
  ),
  expose: s('弱点露出', '弱', 'debuff', 'turn', '属性', '受ける属性ダメージが2倍'),
  wet: s('水ぬれ', '水', 'debuff', 'turn', '属性', '受ける雷が2倍、炎が半分'),
  oil: s('油まみれ', '油', 'debuff', 'use', '属性', '次に受ける炎攻撃が3倍'),
  mini: s(
    '小人',
    '小',
    'debuff',
    'turn',
    '攻撃',
    '与える物理ダメージが4分の1、受ける物理ダメージが2倍'
  ),
  // ---- Debuffs: over time
  poison: s('毒', '毒', 'debuff', 'stack', '継続', '毎手、数字のぶんダメージ。そのあと1へる'),
  venom: s('猛毒', '猛', 'debuff', 'stack', '継続', '毎手、数字のぶんダメージ。そのあと1ふえる'),
  burn: s(
    'やけど',
    '焼',
    'debuff',
    'turn',
    '継続',
    `毎手${BURN_DAMAGE}ダメージ。与える物理ダメージが半分`
  ),
  bleed: s(
    '出血',
    '血',
    'debuff',
    'stack',
    '継続',
    '攻撃を1発受けるたび、数字のぶん追加ダメージ。そのあと1へる'
  ),
  shock: s(
    '感電',
    '電',
    'debuff',
    'use',
    '継続',
    `攻撃を1発受けるたび、${SHOCK_DAMAGE}追加ダメージ`
  ),
  leech: s(
    '寄生',
    '寄',
    'debuff',
    'turn',
    '継続',
    `毎手${LEECH_DAMAGE}ダメージ。相手がそのぶん回復`
  ),
  plague: s('疫病', '疫', 'debuff', 'turn', '継続', '毎手、かかっている弱体の種類×3ダメージ'),
  bomb: s('爆弾', '爆', 'debuff', 'turn', '仕掛け', `数字が0になると${BOMB_DAMAGE}ダメージ`),
  doom: s(
    '死の宣告',
    '死',
    'debuff',
    'turn',
    '仕掛け',
    '数字が0になると、味方なら全滅、敵なら残りHPが半分'
  ),
  noheal: s('禁癒', '禁', 'debuff', 'turn', '継続', 'HPを回復できない'),
  undead: s('ゾンビ', '屍', 'debuff', 'turn', '継続', '回復がダメージになる。聖の攻撃が2倍きく'),
  // ---- Debuffs: actions
  stun: s('気絶', '気', 'debuff', 'use', '行動', '次の行動が飛ぶ'),
  freeze: s(
    '凍結',
    '凍',
    'debuff',
    'use',
    '行動',
    '次の行動が飛ぶ。物理攻撃を受けると2倍のダメージで砕ける'
  ),
  sleep: s(
    '眠り',
    '眠',
    'debuff',
    'turn',
    '行動',
    '行動できない。攻撃を受けると2倍のダメージで目を覚ます'
  ),
  paralyze: s('まひ', '痺', 'debuff', 'turn', '行動', '行動できない'),
  petrify: s('石化', '石', 'debuff', 'turn', '行動', '行動できない。攻撃で受けるダメージが半分'),
  confuse: s('混乱', '乱', 'debuff', 'use', '行動', '次の攻撃が自分に当たる'),
  charm: s('魅了', '魅', 'debuff', 'use', '行動', '次の行動の効果が、敵味方あべこべになる'),
  silence: s('沈黙', '黙', 'debuff', 'turn', '行動', '魔法の行動が不発になる'),
  frog: s(
    'カエル',
    '蛙',
    'debuff',
    'use',
    '行動',
    `次の行動が${FROG_DAMAGE}ダメージの体当たりになる`
  ),
  fear: s('恐怖', '恐', 'debuff', 'turn', '行動', '強化を受けられない')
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
  statuses[id].decay === 'turn' ? `${n}手` : statuses[id].decay === 'use' ? `${n}回` : `${n}`
