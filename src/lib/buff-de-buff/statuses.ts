// Every status is one number on one side of the field, and that number means one of
// three things: how many more turns it lasts, how many times it can still be used, or
// how strong it is. The same table serves the party and the enemy.
export type Decay = 'turn' | 'use' | 'stack'
export const statusKindNames = { buff: 'バフ', debuff: 'デバフ' } as const
export type StatusKind = keyof typeof statusKindNames
export const statusFamilies = ['攻撃', '守り', '継続', '行動', '仕掛け'] as const
export type StatusFamily = (typeof statusFamilies)[number]

type StatusSpec = {
  name: string
  kind: StatusKind
  decay: Decay
  family: StatusFamily
  /** Whole sentences, told by the side that has it. 相手 is the other side; `statusText` names it when
   * known. */
  text: string
  /** Neither time nor use lowers it, so a skill that grants it says so. */
  permanent?: true
  /** It only does something when its turns run out. More turns would just put that off, so another
   * grant leaves the clock alone and adds to this instead. */
  fuse?: '威力' | '失うHP' | '回復量' | '回数'
}

/** What a status made for one nature of attack is worth to the others. Its own doubles the damage. It
 * has to be worth giving to any party, and clearly more to the right one. */
export const UNSUITED = 1.5
export const BOMB_DAMAGE = 80
export const BURN_DAMAGE = 6
export const LEECH_DAMAGE = 6
export const SHOCK_DAMAGE = 15
export const HIT_CAP = 20
/** Without an end to it, one strong attacker would heal the whole party late in a 出撃. */
export const DRAIN_CAP = 10
export const FROG_DAMAGE = 3
export const MINE_DAMAGE = 30
export const TRAP_DAMAGE = 24
/** The mentor, the wrestler and the healer give the same right away. What comes two turns later has
 * to be more: twice the charges and the stuns, and half as much healing again. */
export const FOCUS_CHARGES = 2
export const CHAIN_STUNS = 2
export const SPRING_HEAL = 36
/** The end of the text of a status that neither time nor use lowers. */
export const LASTING = '解除されるまで続きます。'

/** Each grant on top of the first multiplies what a fuse does. In whole numbers, so that nothing is
 * lost to rounding before the end. */
export const stacked = (amount: number, grants: number) =>
  Math.floor((amount * 12 ** (grants - 1)) / 10 ** (grants - 1))

const table = {
  // ---- Buffs: attack
  might: s(
    '戦神の恩寵',
    'buff',
    'turn',
    '攻撃',
    `攻撃のダメージが${UNSUITED}倍、物理なら2倍になります。`
  ),
  arcana: s(
    '古の叡智',
    'buff',
    'turn',
    '攻撃',
    `攻撃のダメージが${UNSUITED}倍、魔法なら2倍になります。`
  ),
  psyche: s(
    '魂の呼び声',
    'buff',
    'turn',
    '攻撃',
    `攻撃のダメージが${UNSUITED}倍、精神なら2倍になります。`
  ),
  strength: permanent('力', 'buff', '攻撃', '攻撃1発ごとの威力に力の数を足します。'),
  mana: permanent('魔素', 'buff', '攻撃', '魔法攻撃1発ごとの威力に魔素の数を足します。'),
  will: permanent('念', 'buff', '攻撃', '精神攻撃1発ごとの威力に念の数を足します。'),
  magicblade: s('魔法付与', 'buff', 'turn', '攻撃', '物理攻撃が魔法攻撃にもなります。'),
  mindblade: s('精神付与', 'buff', 'turn', '攻撃', '物理攻撃が精神攻撃にもなります。'),
  charge: s(
    'ためる',
    'buff',
    'use',
    '攻撃',
    '次に攻撃するとき、すべての攻撃のダメージが3倍になります。'
  ),
  crit: s(
    '会心',
    'buff',
    'use',
    '攻撃',
    '次に攻撃するとき、すべての攻撃のダメージが2倍になります。守備アップ・結界・平常心・障壁を無視します。'
  ),
  multi: s('連撃', 'buff', 'use', '攻撃', '次の攻撃の発数が2倍になります。'),
  pierce: s('貫通', 'buff', 'turn', '攻撃', '守備アップ・結界・平常心・障壁を無視して攻撃します。'),
  truesight: s('必中', 'buff', 'turn', '攻撃', '回避と暗闇を無視して攻撃します。'),
  desperation: s(
    '背水',
    'buff',
    'turn',
    '攻撃',
    'HPが半分以下なら、攻撃で与えるダメージが2倍になります。'
  ),
  momentum: s('高揚', 'buff', 'turn', '攻撃', '毎ターン、力が1増えます。'),
  drain: s(
    '吸血',
    'buff',
    'turn',
    '攻撃',
    `攻撃1発ごとに、減らした相手のHPの半分だけHPが回復します（1発につき最大${DRAIN_CAP}）。`
  ),
  toxic: s('毒の刃', 'buff', 'turn', '攻撃', '攻撃が1発当たる度に相手の毒が2増えます。'),
  combo: s(
    'コンボ',
    'buff',
    'stack',
    '攻撃',
    '攻撃技を使う度に1増え、攻撃以外の行動で0に戻ります。'
  ),
  // ---- Buffs: defence
  guard: s('守備アップ', 'buff', 'turn', '守り', '受ける物理ダメージが半分になります。'),
  ward: s('結界', 'buff', 'turn', '守り', '受ける魔法ダメージが半分になります。'),
  composure: s('平常心', 'buff', 'turn', '守り', '受ける精神ダメージが半分になります。'),
  barrier: s(
    '障壁',
    'buff',
    'stack',
    '守り',
    '攻撃のダメージを障壁の数まで防ぎます。防いだ分だけ障壁が減ります。'
  ),
  evade: s('回避', 'buff', 'use', '守り', '必中以外の攻撃を1発よけます。'),
  reflect: s('反射', 'buff', 'use', '守り', '魔法攻撃を1発跳ね返します。'),
  thorns: permanent(
    'とげ',
    'buff',
    '守り',
    '物理攻撃を1発受ける度に、相手にとげの数と同じダメージを与えます。'
  ),
  cap: s('金剛', 'buff', 'turn', '守り', `攻撃1発で受けるダメージの上限が${HIT_CAP}になります。`),
  endure: s('食いしばり', 'buff', 'use', '守り', 'HPが0になるとき、1だけ残ります。'),
  regen: s('再生', 'buff', 'turn', '守り', '毎ターン、HPが4回復します。'),
  immunity: s('加護', 'buff', 'use', '守り', 'デバフを1回防ぎます。'),
  rage: s('激怒', 'buff', 'turn', '守り', '攻撃を1発受ける度に力が2増えます。'),
  link: s(
    '道連れ',
    'buff',
    'turn',
    '守り',
    'ダメージで減ったHPの分だけ、相手にもダメージを与えます。'
  ),
  // ---- Buffs: actions
  haste: s('加速', 'buff', 'use', '行動', '次の行動を2回行います。'),
  // ---- Both sides of the coin
  berserk: s(
    '狂化',
    'buff',
    'turn',
    '攻撃',
    '攻撃で与えるダメージと受けるダメージがともに2倍になります。'
  ),
  stop: s(
    '時止め',
    'buff',
    'turn',
    '行動',
    'かかったターンから、他のバフ・デバフの残りターン数が減らず、毎ターンの効果も止まります。敵にかかると次の行動までのカウントも止まります。'
  ),
  // ---- Debuffs: attack and defence
  weak: s('脱力', 'debuff', 'turn', '攻撃', '攻撃で与えるダメージが半分になります。'),
  blind: s('暗闇', 'debuff', 'turn', '攻撃', '物理攻撃がすべて外れます。必中の攻撃は当たります。'),
  vulnerable: s(
    '脆弱',
    'debuff',
    'turn',
    '守り',
    '攻撃や毒、爆弾などで受けるダメージが2倍になります。道連れと死の宣告は対象外です。'
  ),
  sunder: permanent(
    '鎧くだき',
    'debuff',
    '守り',
    '受ける攻撃1発ごとの威力が、鎧くだきの数だけ上がります。'
  ),
  wet: s(
    '水ぬれ',
    'debuff',
    'turn',
    '守り',
    `攻撃で受けるダメージが${UNSUITED}倍、魔法なら2倍になります。`
  ),
  shaken: s(
    '動揺',
    'debuff',
    'turn',
    '守り',
    `攻撃で受けるダメージが${UNSUITED}倍、精神なら2倍になります。`
  ),
  mini: s(
    '小人',
    'debuff',
    'turn',
    '攻撃',
    '物理攻撃で与えるダメージが4分の1、物理攻撃で受けるダメージが2倍になります。'
  ),
  // ---- Debuffs: over time
  poison: s(
    '毒',
    'debuff',
    'stack',
    '継続',
    '毎ターン、毒の数のダメージを受け、毒の数が1減ります。'
  ),
  venom: s(
    '猛毒',
    'debuff',
    'stack',
    '継続',
    '毎ターン、猛毒の数のダメージを受け、猛毒の数が1増えます。'
  ),
  burn: s(
    'やけど',
    'debuff',
    'turn',
    '継続',
    `毎ターン、${BURN_DAMAGE}ダメージを受けます。物理攻撃で与えるダメージも半分になります。`
  ),
  bleed: s(
    '出血',
    'debuff',
    'stack',
    '継続',
    '攻撃を1発受ける度に、出血の数のダメージも受け、出血の数が1減ります。'
  ),
  shock: s(
    '感電',
    'debuff',
    'use',
    '継続',
    `攻撃を1発受ける度に、${SHOCK_DAMAGE}ダメージも受け、残り回数が1減ります。`
  ),
  leech: s(
    '寄生',
    'debuff',
    'turn',
    '継続',
    `毎ターン、${LEECH_DAMAGE}ダメージを受け、相手のHPが${LEECH_DAMAGE}回復します。`
  ),
  plague: s(
    '疫病',
    'debuff',
    'turn',
    '継続',
    '毎ターン、かかっているデバフ1種類につき3ダメージを受けます。疫病も1種類に数えます。'
  ),
  bomb: fuse(
    '爆弾',
    'debuff',
    '威力',
    `残りターン数が0になると、${BOMB_DAMAGE}ダメージを受けます。`
  ),
  doom: fuse(
    '死の宣告',
    'debuff',
    '失うHP',
    '残りターン数が0になると、敵は残りHPの半分を、味方はHPをすべて失います。'
  ),
  noheal: s('禁癒', 'debuff', 'turn', '継続', 'HPが回復しません。'),
  undead: s(
    'ゾンビ',
    'debuff',
    'turn',
    '継続',
    'HPが回復する代わりに、同じ量のダメージを受けます。精神攻撃で受けるダメージは2倍になります。'
  ),
  // ---- Debuffs: actions
  stun: s('気絶', 'debuff', 'use', '行動', '次の行動ができません。'),
  freeze: s(
    '凍結',
    'debuff',
    'use',
    '行動',
    '次の行動ができません。その前に物理攻撃を受けると、その1発のダメージが2倍になり、残り回数が1減ります。'
  ),
  sleep: s(
    '眠り',
    'debuff',
    'turn',
    '行動',
    '行動できません。攻撃を受けると、その1発のダメージが2倍になり、目を覚まします。'
  ),
  paralyze: s('まひ', 'debuff', 'turn', '行動', '行動できません。'),
  petrify: s(
    '石化',
    'debuff',
    'turn',
    '行動',
    '行動できません。攻撃で受けるダメージは半分になります。'
  ),
  confuse: s('混乱', 'debuff', 'use', '行動', '次の攻撃で自分自身を攻撃します。'),
  charm: s(
    '魅了',
    'debuff',
    'use',
    '行動',
    '次の技を相手のために使います。攻撃やデバフは自分自身に、回復やバフは相手にかかります。'
  ),
  silence: s('沈黙', 'debuff', 'turn', '行動', '呪文を使えません。'),
  frog: s(
    'カエル',
    'debuff',
    'use',
    '行動',
    `次の行動が、${FROG_DAMAGE}ダメージ（物理）の体当たりに変わります。`
  ),
  fear: s(
    '恐怖',
    'debuff',
    'turn',
    '行動',
    'バフを受けられません。すでにかかっているバフは残ります。'
  ),

  // ---- Order, hit count and HP
  vigor: s('万全', 'buff', 'turn', '攻撃', 'HPが最大なら、攻撃で与えるダメージが2倍になります。'),
  hunt: s(
    '追い打ち',
    'buff',
    'turn',
    '攻撃',
    '攻撃対象のHPが半分以下なら、与えるダメージが2倍になります。'
  ),
  opening: s('先制', 'buff', 'turn', '攻撃', '攻撃対象のHPが最大なら、威力が12上がります。'),
  cadence: s('拍子', 'buff', 'turn', '攻撃', 'コンボ1につき、攻撃1発ごとの威力が3上がります。'),
  ambition: s(
    '大志',
    'buff',
    'turn',
    '攻撃',
    'かかっているバフ1種類につき、攻撃1発ごとの威力が2上がります。'
  ),
  vendetta: s(
    '雪辱',
    'buff',
    'turn',
    '攻撃',
    'かかっているデバフ1種類につき、攻撃1発ごとの威力が4上がります。'
  ),
  precision: s('一意専心', 'buff', 'turn', '攻撃', '1発だけ放つ攻撃の威力が10上がります。'),
  barrage: s('乱れ撃ち', 'buff', 'turn', '攻撃', '2発以上放つ攻撃は1発ごとの威力が2上がります。'),
  echo: s(
    '残響',
    'buff',
    'use',
    '攻撃',
    '次の攻撃の発数が1増えます。連撃があれば2倍にした後で足します。'
  ),
  resonance: s(
    '共鳴',
    'buff',
    'turn',
    '攻撃',
    '前の味方と同じ種類の攻撃なら、ダメージが2倍になります。'
  ),
  prism: s(
    '七変化',
    'buff',
    'turn',
    '攻撃',
    '前の味方と違う種類の攻撃なら、ダメージが2倍になります。'
  ),
  // ---- Reactions and defences
  shred: s('削り刃', 'buff', 'turn', '攻撃', '攻撃が1発当たる度に相手の鎧くだきが1増えます。'),
  serration: s('のこぎり刃', 'buff', 'turn', '攻撃', '攻撃が1発当たる度に相手の出血が2増えます。'),
  bolster: s('盾の舞', 'buff', 'turn', '守り', '攻撃が1発当たる度に障壁が3増えます。'),
  fervor: s('熱気', 'buff', 'turn', '攻撃', '攻撃が1発当たる度に力が1増えます。'),
  armor: permanent(
    '装甲',
    'buff',
    '守り',
    '攻撃1発で受けるダメージから装甲の数を引きます。貫通にも有効です。'
  ),
  parry: s('受け流し', 'buff', 'use', '守り', '物理攻撃を1発防ぎます。必中にも有効です。'),
  veil: s('魔除け', 'buff', 'use', '守り', '魔法攻撃を1発防ぎます。必中にも有効です。'),
  shelter: s(
    '厄除け',
    'buff',
    'turn',
    '守り',
    '毒や爆弾などで受けるダメージが半分になります。道連れと死の宣告は対象外です。'
  ),
  counter: permanent(
    '反撃',
    'buff',
    '守り',
    '相手の攻撃を1発受ける度に、相手に反撃の数と同じダメージを与えます。'
  ),
  grace: s('祝福', 'buff', 'turn', '守り', 'HPの回復量が2倍になります。'),
  mending: s('癒やしの刃', 'buff', 'turn', '守り', '攻撃が1発当たる度にHPが3回復します。'),
  rampart: s('城壁', 'buff', 'turn', '守り', '毎ターン、障壁が5増えます。'),
  antidote: s(
    '解毒',
    'buff',
    'turn',
    '守り',
    'かかったターンから毎ターン、ダメージを受ける前に毒と猛毒を解除します。'
  ),
  focus: fuse(
    '集中',
    'buff',
    '回数',
    `残りターン数が0になると、「ためる」を${FOCUS_CHARGES}回分得ます。`,
    FOCUS_CHARGES
  ),
  spring: fuse(
    '命の泉',
    'buff',
    '回復量',
    `残りターン数が0になると、HPが${SPRING_HEAL}回復します。`
  ),
  // ---- Weak points and traps
  brittle: s(
    'ひび割れ',
    'debuff',
    'use',
    '守り',
    '次に受ける物理攻撃1発のダメージが3倍になります。'
  ),
  conductor: s(
    '避雷針',
    'debuff',
    'use',
    '守り',
    '次に受ける魔法攻撃1発のダメージが3倍になります。'
  ),
  guilt: s('罪悪感', 'debuff', 'use', '守り', '次に受ける精神攻撃1発のダメージが3倍になります。'),
  fracture: s('破砕', 'debuff', 'turn', '守り', '攻撃を1発受ける度に、鎧くだきが2増えます。'),
  mark: s('照準', 'debuff', 'use', '守り', '次に受ける攻撃1発の威力が10上がります。'),
  mine: s(
    '地雷',
    'debuff',
    'use',
    '仕掛け',
    `物理攻撃を1発受ける度に、${MINE_DAMAGE}ダメージも受け、残り回数が1減ります。`
  ),
  trap: s(
    '魔法の罠',
    'debuff',
    'use',
    '仕掛け',
    `魔法攻撃を1発受ける度に、${TRAP_DAMAGE}ダメージも受け、残り回数が1減ります。`
  ),
  kindling: s(
    '引火',
    'debuff',
    'turn',
    '仕掛け',
    '魔法攻撃を1発受ける度に、やけどが2ターン増えます。'
  ),
  shatter: s(
    '霜割れ',
    'debuff',
    'turn',
    '仕掛け',
    '物理攻撃を1発受ける度に、鎧くだきが5増えます。'
  ),
  static: s('帯電', 'debuff', 'turn', '仕掛け', '魔法攻撃を1発受ける度に、感電が1回増えます。'),
  // ---- Attack and action penalties
  attrition: permanent('消耗', 'debuff', '攻撃', '攻撃1発ごとの威力が、消耗の数だけ下がります。'),
  haze: s('かすみ', 'debuff', 'turn', '攻撃', '魔法攻撃で与えるダメージが半分になります。'),
  backfire: s(
    '反動',
    'debuff',
    'turn',
    '攻撃',
    '攻撃の直前に8ダメージを受けます。複数発の攻撃でも1回だけです。'
  ),
  disarm: s(
    '武器封じ',
    'debuff',
    'use',
    '行動',
    '次の物理攻撃がすべて外れます。必中の攻撃も外れます。'
  ),
  seal: s(
    '心封じ',
    'debuff',
    'use',
    '行動',
    '次の精神攻撃がすべて外れます。必中の攻撃も外れます。'
  ),
  curse: s('呪縛', 'debuff', 'turn', '行動', 'バフを受ける度に、6ダメージを受けます。'),
  insomnia: s('不眠', 'debuff', 'turn', '行動', '行動の直前に8ダメージを受けます。'),
  countdown: fuse(
    '時限の鎖',
    'debuff',
    '回数',
    `残りターン数が0になると気絶し、次の${CHAIN_STUNS}回の行動ができません。`,
    CHAIN_STUNS
  ),
  // ---- Over time
  rust: s('さび', 'debuff', 'turn', '継続', '毎ターン、障壁が5減ります。'),
  rot: s('腐食', 'debuff', 'turn', '継続', '毎ターン、鎧くだきが2増えます。'),
  infection: s(
    '感染',
    'debuff',
    'turn',
    '継続',
    '毎ターン、毒ダメージを受ける直前に毒の数が2倍になります（増加量は最大10）。'
  ),
  blight: s(
    '祟り',
    'debuff',
    'turn',
    '継続',
    '毎ターン、かかっているバフ1種類につき4ダメージを受けます。'
  ),
  chill: s(
    '悪寒',
    'debuff',
    'turn',
    '継続',
    '毎ターン、悪寒の残りターン数の3倍のダメージを受けます。'
  ),
  debt: s(
    '血の契約',
    'debuff',
    'stack',
    '継続',
    '毎ターン、血の契約の数のダメージを受けます。HPが回復すると解除されます。'
  ),
  peril: s(
    '厄災',
    'debuff',
    'turn',
    '継続',
    '毒や爆弾など、攻撃以外で受けるダメージが2倍になります。道連れと死の宣告は対象外です。'
  ),
  thirst: s('渇き', 'debuff', 'turn', '継続', 'HPの回復量が半分になります。'),
  mire: s('泥沼', 'debuff', 'turn', '継続', '毎ターン、力が2減ります。')
}

function s(
  name: string,
  kind: StatusKind,
  decay: Decay,
  family: StatusFamily,
  text: string
): StatusSpec {
  return { name, kind, decay, family, text }
}

function permanent(name: string, kind: StatusKind, family: StatusFamily, text: string): StatusSpec {
  return { ...s(name, kind, 'stack', family, `${text}${LASTING}`), permanent: true }
}

export function fuseText(text: string, grows: NonNullable<StatusSpec['fuse']>, uses = 1) {
  const more = grows === '回数' ? `${uses}回分増えます` : `${grows}が1.2倍になります`
  return `${text}重ねると残りターン数はそのままで、${more}。延長はできません。`
}

function fuse(
  name: string,
  kind: StatusKind,
  grows: NonNullable<StatusSpec['fuse']>,
  text: string,
  uses?: number
): StatusSpec {
  return { ...s(name, kind, 'turn', '仕掛け', fuseText(text, grows, uses)), fuse: grows }
}

export type StatusId = keyof typeof table
export const statuses: Record<StatusId, StatusSpec> = table
export const statusIds = Object.keys(table) as StatusId[]
export const statusCount = statusIds.length
export const statusIndex = Object.fromEntries(statusIds.map((id, i) => [id, i])) as Record<
  StatusId,
  number
>

/** Only what lasts for some turns can last longer. */
export const extendableDebuffs = statusIds.filter(
  (id) => statuses[id].kind === 'debuff' && statuses[id].decay === 'turn' && !statuses[id].fuse
)

/** What each status turns into when it is flipped inside out. */
export const opposites: readonly (readonly [StatusId, StatusId])[] = [
  ['might', 'weak'],
  ['guard', 'vulnerable'],
  ['ward', 'wet'],
  ['composure', 'shaken'],
  ['arcana', 'silence'],
  ['psyche', 'seal'],
  ['strength', 'sunder'],
  ['regen', 'leech'],
  ['thorns', 'bleed'],
  ['truesight', 'blind'],
  ['haste', 'stun'],
  ['evade', 'shock'],
  ['immunity', 'freeze'],
  ['rage', 'fear'],
  ['armor', 'attrition'],
  ['rampart', 'rust'],
  ['fervor', 'fracture'],
  ['grace', 'thirst'],
  ['shelter', 'peril'],
  ['antidote', 'infection'],
  ['focus', 'countdown'],
  ['parry', 'disarm'],
  ['veil', 'conductor']
]

export const amountText = (id: StatusId, n: number) =>
  statuses[id].decay === 'turn' ? `${n}ターン` : statuses[id].decay === 'use' ? `${n}回` : `${n}`

/** How much stronger a fuse has become: `×1.2` for its power, `×2` for what it does twice. */
export const stackText = (id: StatusId, grants: number) =>
  `×${statuses[id].fuse === '回数' ? grants : Number((1.2 ** (grants - 1)).toFixed(2))}`
