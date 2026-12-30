import {
  type Boon,
  type Element,
  elementStatuses,
  FOE,
  type Op,
  type Place,
  type StatusAmounts,
  type Team,
  US
} from './engine.ts'
import { conditionText } from './operation-text.ts'
import { durationUnit, statusText } from './status-text.ts'
import { amountText, LASTING, type StatusId, statuses } from './statuses.ts'
import { getUnit, type Role, roles } from './units.ts'

// What the party of a 出撃 carries from one battle to the next, one of a kind each. A few are at work
// all the time. Most come back in every round at one place in the line, and are worth as much as
// whoever stands there makes of them: with each of them the best order is another. The others ask for
// something else to make the most of them: a kind of ally, a way on the map, a long or a short battle.

/** Someone a relic is of no use without, or something only allies and other relics can bring about. */
type Need = Element | 'physical' | 'magic' | 'single' | 'multi' | 'heal' | { any: StatusId[] }
/** What a relic can count over a run. */
export type Tally = 'rest' | 'boss' | 'victory' | 'ally' | 'role' | 'vacancy'
export type Relic = {
  id: string
  name: string
  /** Only those much stronger than the others leave one behind. */
  rare?: true
  /** In effect when a battle begins, and until something takes it away. */
  start?: StatusAmounts
  /** In every round, before someone acts. */
  boons?: Boon[]
  /** Only against a boss, or only in the battle after a rest or after someone has joined. */
  only?: 'boss' | 'rest' | 'scout'
  /** All it gives counts once for so many of these. */
  per?: { of: Tally; each?: number }
  needs?: Need
  hp?: number
  /** Added to the share of the most HP that a rest gives back. */
  camp?: number
  /** The share of the most HP given back for a battle won in one round. */
  haste?: number
  /** The share of the most HP given back where someone joins. */
  welcome?: number
  /** How many more relics there are to choose from. */
  choice?: number
  /** The enemies of the next row are known before the party gets there. */
  foresight?: true
}

const FIRST = 0
const LAST = -1
type Terms = Pick<Boon, 'from' | 'until' | 'when'>
const own = (status: StatusId, n: number, at: Place = FIRST, terms: Terms = {}): Boon[] => [
  { at, to: 'own', status, n, ...terms }
]
const foe = (status: StatusId, n: number, at: Place = FIRST, terms: Terms = {}): Boon[] => [
  { at, to: 'foe', status, n, ...terms }
]
const by = (role: Role): Place => ({ role })
const once: Terms = { until: 1 }
const later: Terms = { from: 2 }
const half = (on: 'own' | 'foe'): Terms => ({ when: { is: 'hpAtMost', on, percent: 50 } })
const has = (on: 'own' | 'foe', ...any: StatusId[]): Terms => ({ when: { is: 'has', on, any } })

/** What brings about poison, venom or bleeding. */
const wounds: StatusId[] = ['poison', 'toxic', 'venom', 'bleed', 'serration']

export const relics: Relic[] = [
  // ---- At work all the time
  { id: 'ring', name: '狼殺しの指輪', start: { strength: 3 } },
  { id: 'gate', name: '城門のかけら', start: { armor: 3 } },
  { id: 'nail', name: '空の棺の釘', start: { counter: 12 } },
  { id: 'thorn', name: '千年樹のとげ', start: { thorns: 15 } },
  { id: 'cup', name: '王の銀杯', hp: 50 },
  { id: 'fire', name: '賢者の燭台', needs: 'fire', start: { ember: 10 } },
  { id: 'ice', name: '彗星の尾', needs: 'ice', start: { sleet: 10 } },
  { id: 'bolt', name: '星灯る鹿角', needs: 'bolt', start: { spark: 10 } },
  { id: 'holy', name: '騎士団の旗', needs: 'holy', start: { radiance: 10 } },
  { id: 'dark', name: '処刑人の鞘', needs: 'dark', start: { abyss: 10 } },

  // ---- For one place in the line. Those that multiply a blow stand apart: all of them on the same
  // one would leave nothing to think about but who is to strike it.
  { id: 'boots', name: '伝令の長靴', boons: own('haste', 1) },
  { id: 'bell', name: 'ひびの入った鐘', boons: own('echo', 2) },
  { id: 'twins', name: '双子の短剣', boons: own('multi', 1, 1) },
  { id: 'arrow', name: '狩人の矢羽根', boons: own('crit', 1, 2) },
  { id: 'powder', name: '砲手の火薬入れ', boons: own('charge', 1, 3) },
  { id: 'web', name: '朝の蜘蛛の糸', boons: foe('vulnerable', 1, 4) },
  { id: 'clover', name: '巡礼者のしおり', boons: own('haste', 1, 5) },
  { id: 'curtain', name: '道化の仮面', boons: own('charge', 1, LAST) },
  { id: 'cloak', name: '殿の外套', boons: own('guard', 1, LAST) },

  // ---- For a few in a row
  { id: 'plume', name: '騎士の羽根飾り', needs: 'physical', boons: own('might', 2) },
  { id: 'notes', name: '学者の手記', needs: 'magic', boons: own('arcana', 2) },
  { id: 'glass', name: '王妃の手鏡', needs: 'magic', boons: foe('expose', 2, 3) },
  { id: 'glove', name: '拳闘士の革手袋', boons: own('cadence', 5) },
  { id: 'lens', name: '見張りの遠眼鏡', needs: 'single', boons: own('precision', 4) },
  { id: 'quiver', name: '空の矢筒', needs: 'multi', boons: own('barrage', 5) },
  { id: 'coal', name: '炉の残り火', boons: own('fervor', 2) },
  { id: 'stone', name: '石工の砥石', boons: own('shred', 3) },
  { id: 'saw', name: '木こりののこぎり', boons: own('serration', 4) },
  { id: 'vial', name: '毒見役の小瓶', boons: own('toxic', 4) },
  { id: 'needle', name: '仕立屋の銀の針', boons: own('mending', 2) },
  { id: 'anklet', name: '踊り子の足輪', boons: own('bolster', 3) },
  { id: 'horn', name: '森番の角笛', boons: own('hunt', 4, 4) },
  { id: 'bread', name: '籠城七年目の乾パン', boons: own('desperation', 8) },
  { id: 'drum', name: '禁じられた祭り太鼓', boons: own('momentum', 3) },
  { id: 'conch', name: 'こだまの巻き貝', needs: 'magic', boons: own('resonance', 4, 2) },
  { id: 'pane', name: '聖堂の色硝子', needs: 'magic', boons: own('prism', 4, 2) },
  { id: 'crown', name: '継がれなかった冠', boons: own('ambition', 3, 3) },
  {
    id: 'chisel',
    name: '彫り師ののみ',
    boons: [...own('pierce', 8), ...own('truesight', 8)]
  },
  { id: 'shell', name: '鉄のかたつむりの殻', boons: own('cap', 3, 2) },
  { id: 'doll', name: '身代わりの藁人形', boons: own('link', 8) },
  { id: 'sand', name: '止まった砂時計', boons: own('stop', 3, 2) },
  { id: 'herbs', name: '施療院の薬草', needs: 'heal', boons: own('grace', 2, 3) },

  // ---- An element for the weapons, to go where it is feared
  {
    id: 'tongs',
    name: '鍛冶師の火ばさみ',
    needs: 'physical',
    start: { ember: 5 },
    boons: own('fireblade', 8)
  },
  {
    id: 'skate',
    name: '湖底の氷片',
    needs: 'physical',
    start: { sleet: 5 },
    boons: own('iceblade', 8)
  },
  {
    id: 'plate',
    name: '落雷に焼けた鉄片',
    needs: 'physical',
    start: { spark: 5 },
    boons: own('boltblade', 8)
  },
  {
    id: 'balm',
    name: '聖堂の香油',
    needs: 'physical',
    start: { radiance: 5 },
    boons: own('holyblade', 8)
  },
  {
    id: 'crape',
    name: '弔いの黒布',
    needs: 'physical',
    start: { abyss: 5 },
    boons: own('darkblade', 8)
  },

  // ---- Against the enemy
  { id: 'atlas', name: '斥候の地図', boons: foe('mark', 3) },
  { id: 'wedge', name: '墓守のくさび', boons: foe('sunder', 2) },
  { id: 'fang', name: '毒蛇の牙', boons: foe('poison', 6) },
  { id: 'collar', name: '猟犬の首輪', boons: foe('bleed', 8) },
  { id: 'oil', name: '獄吏の油差し', needs: 'fire', boons: foe('oil', 1) },
  { id: 'tear', name: '凍った涙', needs: 'ice', boons: foe('frostbite', 1) },
  { id: 'vane', name: '塔の風見', needs: 'bolt', boons: foe('conductor', 1) },
  { id: 'scales', name: '司祭の天秤', needs: 'holy', boons: foe('judgment', 1) },
  { id: 'coin', name: '黒く焦げた金貨', needs: 'dark', boons: foe('eclipse', 1) },
  { id: 'straw', name: '乾いた藁束', needs: 'fire', boons: foe('kindling', 8) },
  { id: 'icicle', name: '軒先のつらら', needs: 'ice', boons: foe('shatter', 8) },
  { id: 'amber', name: '琥珀の首飾り', needs: 'bolt', boons: foe('static', 8) },
  { id: 'gauze', name: '蘇りの包帯', needs: 'holy', boons: foe('undead', 4, 2) },
  { id: 'lullaby', name: '子守歌の楽譜', boons: foe('weak', 2, 3) },
  { id: 'pick', name: '坑夫のつるはし', needs: 'physical', boons: foe('brittle', 3, 2) },
  { id: 'stake', name: '火刑台の薪', boons: foe('burn', 2) },
  { id: 'wire', name: '鴉よけの銅線', boons: foe('shock', 3, 2) },
  { id: 'mercury', name: '錬金術師の水銀', boons: foe('venom', 2) },
  { id: 'beak', name: '疫病医のくちばし', boons: foe('plague', 4, 2) },
  { id: 'fuse', name: '花火師の導火線', boons: foe('bomb', 3, FIRST, once) },
  { id: 'epitaph', name: '日付入りの墓碑', boons: foe('doom', 6, FIRST, once) },
  { id: 'spade', name: '工兵の円匙', needs: 'physical', boons: foe('mine', 2, 1) },
  { id: 'chalk', name: '魔法陣の白墨', needs: 'magic', boons: foe('trap', 2, 1) },
  {
    id: 'mud',
    name: '沼底の泥壺',
    needs: { any: ['poison', 'toxic'] },
    boons: foe('infection', 4, 3)
  },
  { id: 'anchor', name: '海底の錆びた錨', boons: foe('rot', 2) },
  {
    id: 'card',
    name: '十三枚目の札',
    needs: { any: [...wounds, 'burn', 'shock', 'plague', 'bomb', 'chill'] },
    boons: foe('peril', 8)
  },
  { id: 'seed', name: '宿り木の種', boons: foe('leech', 2, 4) },

  // ---- For whoever has a role. The more of them, the better.
  { id: 'baton', name: '剣術指南の木剣', boons: own('strength', 3, by('blade')) },
  { id: 'pen', name: '写本師の羽ペン', boons: foe('mark', 1, by('spell')) },
  { id: 'pestle', name: '薬売りの乳棒', boons: foe('poison', 5, by('venom')) },
  { id: 'wand', name: '楽長の指揮棒', boons: own('haste', 1, by('boost')) },
  { id: 'strap', name: '盾職人の革ひも', boons: own('barrier', 6, by('guard')) },
  { id: 'dice', name: 'いかさま師の骰子', boons: foe('sunder', 3, by('trick')) },

  // ---- For every other one in the line
  { id: 'relay', name: '交代番の鈴', boons: own('echo', 1, 'even') },
  { id: 'stamp', name: '検問所の印章', boons: foe('mark', 1, 'odd') },

  // ---- For a short battle, or a long one
  { id: 'vanguard', name: '一番槍の穂先', needs: 'physical', boons: own('might', 6, FIRST, once) },
  { id: 'beacon', name: '開戦の狼煙', boons: foe('vulnerable', 3, FIRST, once) },
  { id: 'door', name: '砦の大扉', boons: own('barrier', 18, FIRST, once) },
  {
    id: 'feather',
    name: '不死鳥の灰',
    boons: [...own('endure', 1), ...own('regen', 4, FIRST, half('own'))]
  },
  { id: 'staff', name: '巡礼路の杖', boons: own('barrier', 20, FIRST, later) },
  { id: 'liquor', name: 'とっておきの火酒', boons: own('charge', 3, 1, later) },

  // ---- For when things stand in a certain way
  { id: 'plaster', name: '傷だらけの胸当て', boons: own('barrier', 20, FIRST, half('own')) },
  { id: 'fetter', name: '脱獄囚の足枷', boons: own('haste', 1, 2, half('own')) },
  {
    id: 'report',
    name: '検死官の覚え書き',
    needs: { any: wounds },
    boons: own('charge', 1, -2, has('foe', 'poison', 'venom', 'bleed'))
  },
  {
    id: 'crest',
    name: '近衛兵の盾飾り',
    needs: { any: ['barrier', 'bolster', 'rampart'] },
    boons: own('strength', 3, 'odd', has('own', 'barrier'))
  },

  // ---- For lasting longer
  { id: 'shield', name: '門番の盾', boons: own('barrier', 10) },
  { id: 'charm', name: '母のお守り', boons: own('immunity', 2) },
  { id: 'blanket', name: '野営の毛布', camp: 0.2 },
  { id: 'spurs', name: '早馬の拍車', haste: 0.1 },

  // ---- For a way on the map
  { id: 'regicide', name: '王殺しの短剣', only: 'boss', start: { strength: 12 } },
  { id: 'roll', name: '戦没者の名簿', only: 'boss', boons: own('barrier', 40, FIRST, once) },
  { id: 'flask', name: '朝露の水筒', only: 'rest', start: { strength: 8 } },
  { id: 'goblet', name: '歓迎の角杯', only: 'scout', boons: own('haste', 1, 1) },
  { id: 'soup', name: '炊き出しの大鍋', welcome: 0.1 },
  { id: 'laurel', name: '凱旋の月桂冠', per: { of: 'boss' }, hp: 35 },
  { id: 'orb', name: '星見の水晶玉', hp: 30, foresight: true },
  { id: 'keys', name: '墓荒らしの鍵束', hp: 20, choice: 1 },

  // ---- For what the party has been through, and who is in it
  { id: 'ledger', name: '宿帳の切れ端', per: { of: 'rest' }, start: { strength: 3 } },
  { id: 'pennant', name: '寄せ書きの旗', per: { of: 'ally' }, hp: 7 },
  { id: 'notch', name: '討伐の刻み棒', per: { of: 'victory', each: 2 }, start: { strength: 1 } },
  {
    id: 'weave',
    name: '六色の組みひも',
    per: { of: 'role' },
    boons: own('barrier', 4, FIRST, once)
  },
  { id: 'pelt', name: '一匹狼の毛皮', per: { of: 'vacancy' }, start: { strength: 1 } },

  // ---- At a price
  { id: 'contract', name: '血で書いた契約書', hp: -25, start: { strength: 10 } },
  { id: 'veil', name: '女王の黒いヴェール', needs: 'dark', hp: -20, start: { abyss: 30 } },
  { id: 'candle', name: '眠らずの蝋燭', hp: 100, camp: -0.3 },
  {
    id: 'gauntlet',
    name: '決闘の白手袋',
    boons: [...own('strength', 7, FIRST, once), ...foe('strength', 2, FIRST, once)]
  },
  {
    id: 'pillow',
    name: '寝坊した番兵の枕',
    boons: [...own('weak', 2), ...own('charge', 2, 2)]
  },

  // ---- Rare. Each is worth more than most of the others, for they bring far more of the same. It has to
  // be plain to see, or nobody would go after the strongest.
  { id: 'watch', name: '止まらない懐中時計', rare: true, boons: own('haste', 2, 1) },
  {
    id: 'regalia',
    name: '建国王の宝剣',
    rare: true,
    boons: [...own('might', 4), ...own('arcana', 4)]
  },
  { id: 'cauldron', name: '魔女の大釜', rare: true, boons: foe('vulnerable', 4, 2) },
  { id: 'knell', name: '弔いの大鐘', rare: true, boons: own('echo', 8) },
  { id: 'medal', name: '百戦の勲章', rare: true, boons: own('ambition', 8) },
  { id: 'hammer', name: '落城の大槌', rare: true, boons: foe('sunder', 9) },
  { id: 'wolf', name: '狼王の牙', rare: true, boons: foe('bleed', 25) },
  { id: 'serpent', name: '大蛇の毒袋', rare: true, boons: foe('poison', 25) },
  { id: 'briar', name: '茨の兜', rare: true, start: { counter: 40 } },
  { id: 'aegis', name: '女神像の盾', rare: true, boons: own('barrier', 20) },
  {
    id: 'emblem',
    name: '近衛隊長の紋章',
    rare: true,
    boons: [...own('guard', 3, -3), ...own('ward', 3, -3)]
  },
  { id: 'mail', name: '不死身の将軍の鎧', rare: true, hp: 70, boons: own('endure', 1) },
  { id: 'heart', name: '巨人の心臓', rare: true, hp: 100 }
]

const byId = new Map(relics.map((relic) => [relic.id, relic]))
export const isRelic = (id: string) => byId.has(id)
export function getRelic(id: string) {
  const relic = byId.get(id)
  if (!relic) throw new Error(`Unknown relic: ${id}`)
  return relic
}

/** What it gives to the party as it is now. */
export function weighed({ start = {}, boons = [], hp = 0 }: Relic, times: number) {
  const entries = Object.entries(start) as [StatusId, number][]
  return {
    start: times ? entries.map(([id, n]) => [id, n * times] as const) : [],
    boons: times ? boons.map((boon) => ({ ...boon, n: boon.n * times })) : [],
    hp: hp * times
  }
}

/** That a status lasts is told beside its amount, as skills do. Relics have little room for words. */
function granted(team: Team, id: StatusId, n: number, { also = false, known = false } = {}) {
  const { name, decay, permanent } = statuses[id]
  const amount = decay === 'turn' ? `${n}${durationUnit(team, id)}` : amountText(id, n)
  const text = `「${name}」（${amount}${permanent ? '、永続' : ''}）${also ? 'も' : 'が'}付く。`
  return known ? text : `${text}${statusText({ id, team }).replace(LASTING, '')}。`
}
function place(at: Place) {
  if (at === 'odd' || at === 'even') return `${at === 'odd' ? '奇' : '偶'}数番目の味方が動く前に`
  if (typeof at === 'object') return `「${roles[at.role as Role].name}」の役割の味方が動く前に`
  if (at === LAST) return '最後の味方が動く前に'
  return `${at < 0 ? `最後から${-at}` : at + 1}人目が動く前に`
}
function moment({ at, from = 1, until }: Boon) {
  const rounds = from > 1 ? `${from}周目からは毎周` : until ? `${until}周目` : '毎周'
  return at === FIRST ? `${rounds}の始めに` : `${rounds}、${place(at)}`
}
function conditionOf({ when }: Boon) {
  if (when?.is !== 'has' || when.on === 'foe') return when && conditionText(when, US)
  return `味方に${when.any.map((id) => statuses[id].name).join('か')}があれば`
}

/** One after another, without saying again when they come or what they do. */
function boonTexts(boons: Boon[]) {
  const known = new Set<StatusId>()
  return boons.map((boon, i) => {
    const { to, status, n } = boon
    const team = to === 'foe' ? FOE : US
    const also = i > 0 && moment(boons[i - 1]) === moment(boon)
    const terms = [!also && moment(boon), conditionOf(boon)].filter(Boolean).join('、')
    const text = granted(team, status, n, { also, known: known.has(status) })
    known.add(status)
    return `${terms}${to === 'foe' ? '敵に' : ''}${text}`
  })
}

const grounds = {
  boss: 'ボスとの戦いでは、',
  rest: '休息した次の戦いでは、',
  scout: '仲間が加わった次の戦いでは、'
}
const tallies: Record<Tally, { each: (n: number) => string; unit: string }> = {
  rest: { each: (n) => `休息${n}回につき`, unit: '回' },
  boss: { each: (n) => `倒したボス${n}体につき`, unit: '体' },
  victory: { each: (n) => `勝利${n}回につき`, unit: '回' },
  ally: { each: (n) => `仲間${n}人につき`, unit: '人' },
  role: { each: (n) => `仲間の役割${n}種類につき`, unit: '種類' },
  vacancy: { each: (n) => `仲間が8人に${n}人足りないごとに`, unit: '人' }
}

/** `count` is how much there is by now of what the relic counts. */
export function relicText(relic: Relic, count?: number) {
  const { start = {}, boons = [], only, per, hp, camp, haste, welcome, choice, foresight } = relic
  const share = (part: number) => `最大HPの${Math.round(Math.abs(part) * 100)}%`
  const text = [
    per && `${tallies[per.of].each(per.each ?? 1)}、`,
    only && grounds[only],
    hp && `最大HPが${Math.abs(hp)}${hp < 0 ? '減る' : '増える'}。`,
    ...(Object.entries(start) as [StatusId, number][]).map(
      ([id, n]) => `開戦時に${granted(US, id, n)}`
    ),
    ...boonTexts(boons),
    camp && `休息で回復するHPが、${share(camp)}${camp < 0 ? '減る' : '増える'}。`,
    haste && `1周で勝つと、${share(haste)}が回復する。`,
    welcome && `仲間が加わると、${share(welcome)}が回復する。`,
    choice && `形見を選ぶとき、候補が${choice}つ増える。`,
    foresight && '次に進めるマスの敵が、着く前にわかる。'
  ]
    .filter((part) => typeof part === 'string')
    .join('')
    .replace(/。$/, '')
  return per && count !== undefined ? `${text}（今は${count}${tallies[per.of].unit}）` : text
}

const branches = (op: Op) => (op.do === 'if' ? [...op.then, ...op.else] : undefined)
const some = (ops: Op[], test: (op: Op) => boolean): boolean =>
  ops.some((op) => test(op) || some(branches(op) ?? [], test))

/** An attack that the weapons of the party can turn into one of an element. */
const plain = (op: Op) => op.do === 'hit' && !op.element
const tests: Record<Exclude<Need, Element | object>, (op: Op) => boolean> = {
  physical: (op) => op.do === 'hit' && (!op.element || !!op.blade),
  magic: (op) => op.do === 'hit' && !!op.element,
  single: (op) => op.do === 'hit' && (op.times ?? 1) === 1,
  multi: (op) => op.do === 'hit' && (op.times ?? 1) > 1,
  heal: (op) => op.do === 'heal'
}

/** Whether the party, with what it carries already, has what a relic asks for. */
function meets(need: Need, skills: Op[][], carried: Relic[]) {
  const gives = (id: StatusId) =>
    skills.some((ops) => some(ops, (op) => op.do === 'give' && op.status === id)) ||
    carried.some(({ boons = [] }) => boons.some(({ status }) => status === id))
  const has = (test: (op: Op) => boolean) => skills.some((ops) => some(ops, test))
  if (typeof need === 'object') return need.any.some(gives)
  if (!(need in elementStatuses)) return has(tests[need as keyof typeof tests])
  const element = need as Element
  return (
    has((op) => op.do === 'hit' && op.element === element) ||
    // An ally who lends the element needs nobody else yet, but a relic does.
    has((op) => op.do === 'give' && op.status === elementStatuses[element].blade) ||
    (has(plain) && gives(elementStatuses[element].blade))
  )
}

const stands = (at: Place, party: string[]) => {
  if (typeof at === 'object') return party.some((id) => getUnit(id).role === at.role)
  return party.length > (typeof at === 'number' ? at : Number(at === 'even'))
}

/** Of no use yet: nobody has the attacks for it, or there is no one at its place in the line. */
export const suits = ({ needs, boons = [] }: Relic, party: string[], carried: Relic[] = []) =>
  (!needs ||
    meets(
      needs,
      party.map((id) => getUnit(id).ops),
      carried
    )) &&
  boons.every(({ at }) => stands(at, party))
