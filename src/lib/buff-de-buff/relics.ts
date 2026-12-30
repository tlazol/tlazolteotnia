import {
  type Boon,
  type Element,
  elementStatuses,
  FOE,
  type Op,
  type StatusAmounts,
  type Team,
  US
} from './engine.ts'
import { durationUnit, statusText } from './status-text.ts'
import { amountText, type StatusId, statuses } from './statuses.ts'
import { getUnit } from './units.ts'

// What the party of a 出撃 carries from one battle to the next, one of a kind each. A few are at work
// all the time. Most come back in every round at one place in the line, and are worth as much as
// whoever stands there makes of them: with each of them the best order is another.

/** Someone a relic is of no use without. */
type Need = Element | 'physical' | 'magic' | 'single' | 'multi'
export type Relic = {
  id: string
  name: string
  /** Only those much stronger than the others leave one behind. */
  rare?: true
  /** In effect when a battle begins, and until something takes it away. */
  start?: StatusAmounts
  /** In every round, before someone acts: all of them at one place in the line, for one side. */
  boons?: Boon[]
  needs?: Need
  hp?: number
  /** Added to the share of the most HP that a rest gives back. */
  camp?: number
  /** The share of the most HP given back for a battle won in one round. */
  haste?: number
}

const FIRST = 0
const LAST = -1
const own = (status: StatusId, n: number, at = FIRST): Boon[] => [{ at, to: 'own', status, n }]
const foe = (status: StatusId, n: number, at = FIRST): Boon[] => [{ at, to: 'foe', status, n }]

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

  // ---- For lasting longer
  { id: 'shield', name: '門番の盾', boons: own('barrier', 10) },
  { id: 'charm', name: '母のお守り', boons: own('immunity', 2) },
  { id: 'blanket', name: '野営の毛布', camp: 0.2 },
  { id: 'spurs', name: '早馬の拍車', haste: 0.1 },

  // ---- Rare. All are worth more than the others, up to three of them. Most ask for a line of their own:
  // many blows or few, strikers at the front or behind, a quick end or a long siege.
  { id: 'watch', name: '止まらない懐中時計', rare: true, boons: own('haste', 2, 1) },
  {
    id: 'crown',
    name: '建国王の冠',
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
    id: 'crest',
    name: '近衛隊長の紋章',
    rare: true,
    boons: [...own('guard', 3, -3), ...own('ward', 3, -3)]
  },
  { id: 'phoenix', name: '不死鳥の尾羽', rare: true, hp: 70, boons: own('endure', 1) },
  { id: 'heart', name: '巨人の心臓', rare: true, hp: 100 }
]

const byId = new Map(relics.map((relic) => [relic.id, relic]))
export const isRelic = (id: string) => byId.has(id)
export function getRelic(id: string) {
  const relic = byId.get(id)
  if (!relic) throw new Error(`Unknown relic: ${id}`)
  return relic
}

const granted = (team: Team, all: [StatusId, number][]) => {
  const names = all.map(([id, n]) => {
    const { name, decay } = statuses[id]
    return `「${name}」（${decay === 'turn' ? `${n}${durationUnit(team, id)}` : amountText(id, n)}）`
  })
  const texts = all.map(([id]) => statusText({ id, team }))
  return `${names.join('と')}が付く。${texts.join('。')}`
}
const moment = (at: number) => {
  if (at === FIRST) return '毎周の始めに'
  if (at === LAST) return '毎周、最後の味方が動く前に'
  return at < 0 ? `毎周、最後から${-at}人目が動く前に` : `毎周、${at + 1}人目が動く前に`
}

export function relicText({ start = {}, boons = [], hp, camp, haste }: Relic) {
  const share = (part: number) => `最大HPの${Math.round(part * 100)}%`
  const [boon] = boons
  return [
    ...(Object.entries(start) as [StatusId, number][]).map(
      (status) => `開戦時に${granted(US, [status])}`
    ),
    boon &&
      moment(boon.at) +
        (boon.to === 'foe' ? '敵に' : '') +
        granted(
          boon.to === 'foe' ? FOE : US,
          boons.map(({ status, n }) => [status, n])
        ),
    hp && `最大HPが${hp}増える`,
    camp && `休息で回復するHPが、${share(camp)}増える`,
    haste && `1周で勝つと、${share(haste)}が回復する`
  ]
    .filter((text) => typeof text === 'string')
    .join('。')
}

type Hit = Extract<Op, { do: 'hit' }>
const hitsOf = (ops: Op[]): Hit[] =>
  ops.flatMap((op) => {
    if (op.do === 'if') return hitsOf([...op.then, ...op.else])
    return op.do === 'hit' ? op : []
  })

/** Whether someone attacks with an element, or lends it to the attacks of the others. */
const wields = (element: Element, ops: Op[]): boolean =>
  hitsOf(ops).some((hit) => hit.element === element) ||
  ops.some((op) => {
    if (op.do === 'if') return wields(element, [...op.then, ...op.else])
    return op.do === 'give' && op.status === elementStatuses[element].blade
  })

const answers: Record<Exclude<Need, Element>, (hit: Hit) => boolean> = {
  physical: ({ element, blade }) => !element || !!blade,
  magic: ({ element }) => !!element,
  single: ({ times = 1 }) => times === 1,
  multi: ({ times = 1 }) => times > 1
}
const meets = (need: Need, ops: Op[]) =>
  need in elementStatuses
    ? wields(need as Element, ops)
    : hitsOf(ops).some(answers[need as Exclude<Need, Element>])

/** Of no use yet: nobody has the attacks for it, or there is no one at its place in the line. */
export const suits = ({ needs, boons = [] }: Relic, party: string[]) =>
  (!needs || party.some((id) => meets(needs, getUnit(id).ops))) &&
  boons.every(({ at }) => party.length > at)
