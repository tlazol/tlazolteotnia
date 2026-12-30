import {
  attacks,
  type Battle,
  type Element,
  type EnemyAct,
  elementStatuses,
  type Op,
  type Result,
  type StatusAmounts,
  simulate,
  type Target
} from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { type Stage, stages } from './stages.ts'
import type { StatusId } from './statuses.ts'
import { getUnit, hit, type Role, roles, units } from './units.ts'

// 出撃: ten battles in a row along a map with two enemies in every row, all in sight from the start.
// Beating one brings either an ally or a rest, so the way is a choice between what is hard to fight
// and what is needed. Three of twenty-four set out, and no more than eight act at a time. Wounds stay
// from one battle to the next, and the run ends once no HP is left. An enemy still standing once
// everyone has acted strikes hard. Then the battle waits for the order of the next round, so that a
// plan can follow what has become of the last one. There is no last round, but in each of them the
// attacks of the enemy land once more than in the one before.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries from the start.

export const BATTLES = 10
/** How many of the party act in one round. */
export const LINE = 8
export const RELIC_EVERY = 3
/** The strike that ends a round, as a share of the enemy's might. It lands once more each time, as
 * every attack does. */
const TOLL = 0.4
/** The HP has to last for the whole run, so there is more of it than against a single enemy. Not much
 * more: heals and defences are as strong as on the stages, and count for less the more there is. */
const STAMINA = 2
/** The share of the most HP that a rest gives back. */
export const REST = 0.5
/** Up to here nobody needs a rest yet, and both enemies bring an ally. */
const FRESH = 2
export const FOUNDERS = 3
/** How many ask to set out, and how many to join after a battle: as many of each role. */
export const ASPIRANTS = 24
export const RECRUITS = 12

/** Something the party carries from then on. */
export type Relic = {
  id: string
  name: string
  /** In effect when a battle begins, and until something takes it away. */
  start?: StatusAmounts
  /** Of use only to a party that attacks with it. */
  element?: Element
  hp?: number
  /** HP given back after every battle won. */
  rest?: number
}

// What they do lasts: a relic is carried through whole battles of many rounds, and one spent in the
// first turns is as good as none. Some of them are for one element, a reason to look for allies who
// strike with it and for the way to whoever fears it.
export const relics: Relic[] = [
  { id: 'ring', name: '狼殺しの指輪', start: { strength: 3 } },
  { id: 'gate', name: '城門のかけら', start: { armor: 4 } },
  { id: 'nail', name: '空の棺の釘', start: { counter: 8 } },
  { id: 'thorn', name: '千年樹のとげ', start: { thorns: 10 } },
  { id: 'cup', name: '王の銀杯', hp: 60 },
  { id: 'lamp', name: '鐘守の灯', rest: 40 },
  { id: 'fire', name: '賢者の燭台', element: 'fire', start: { ember: 10 } },
  { id: 'ice', name: '彗星の尾', element: 'ice', start: { sleet: 10 } },
  { id: 'bolt', name: '星灯る鹿角', element: 'bolt', start: { spark: 10 } },
  { id: 'holy', name: '騎士団の旗', element: 'holy', start: { radiance: 10 } },
  { id: 'dark', name: '処刑人の鞘', element: 'dark', start: { abyss: 10 } }
]

type Pack = {
  /** The battles its enemies can turn up in, counted from 0. */
  from: number
  to: number
  /** By stage: the HP over all forms in the first and the last of those battles. */
  foes: Record<string, [number, number]>
}

/** Every enemy of the stages but the very last. The HP is the same for every party: if it followed
 * the party, choosing well would mean nothing. Some parties cannot beat what they meet, and that
 * is part of the mode: the map warns of it in time. Only the first battle is kept gentle. */
export const packs: Pack[] = [
  {
    from: 0,
    to: 2,
    foes: {
      '1-1': [32, 96],
      '1-2': [32, 96],
      '1-3': [20, 32],
      '1-4': [32, 96],
      '1-5': [32, 96],
      '1-6': [32, 92],
      '1-7': [28, 64],
      '1-8': [32, 60],
      '1-9': [20, 136]
    }
  },
  {
    from: 1,
    to: 8,
    foes: {
      '2-1': [56, 168],
      '2-2': [108, 472],
      '2-4': [88, 324],
      '2-5': [48, 240],
      '2-6': [96, 296],
      '2-7': [48, 300],
      '2-8': [68, 120],
      '2-9': [92, 176],
      '2-10': [76, 184],
      '2-11': [76, 152],
      '2-12': [80, 168]
    }
  },
  {
    from: 3,
    to: 8,
    foes: {
      '3-1': [156, 280],
      '3-2': [200, 452],
      '3-3': [128, 324],
      '3-4': [156, 256],
      '3-7': [256, 560],
      '3-11': [136, 188]
    }
  },
  {
    from: 5,
    to: 8,
    foes: {
      '2-3': [196, 352],
      '3-5': [212, 372],
      '3-6': [124, 292],
      '3-8': [144, 196],
      '3-9': [160, 312],
      '3-10': [184, 304],
      '3-12': [100, 236]
    }
  },
  {
    from: 9,
    to: 9,
    foes: {
      '4-1': [352, 352],
      '4-2': [140, 140],
      '4-3': [364, 364],
      '4-4': [444, 444],
      '4-5': [852, 852],
      '4-6': [272, 272],
      '4-7': [380, 380],
      '4-8': [276, 276],
      '4-9': [252, 252],
      '4-10': [320, 320],
      '4-11': [368, 368],
      '4-12': [216, 216],
      '4-13': [320, 320],
      '4-14': [272, 272],
      '4-15': [200, 200],
      '4-16': [144, 144]
    }
  }
]

/** Every enemy fears one element, which the map tells before the way is chosen: whoever has allies of
 * an element has a reason to go one way. All its forms share it, and it is the one that hurts it on
 * the stages, if any does there. */
const fears: Record<Element, string> = {
  fire: '1-2 1-5 2-10 2-12 3-3 3-5 3-10 4-3 4-5 4-13',
  ice: '1-8 1-9 2-6 2-11 3-2 3-8 3-12 4-4 4-6 4-9 4-11',
  bolt: '1-1 1-4 2-1 2-2 3-1 3-7 3-9 4-1 4-10 4-14',
  holy: '1-3 2-3 2-7 2-8 2-9 3-11 4-2 4-7 4-8',
  dark: '1-6 1-7 2-4 2-5 3-4 3-6 4-12 4-15 4-16'
}
const weaknesses = new Map(
  (Object.keys(fears) as Element[]).flatMap((element) =>
    fears[element].split(' ').map((id) => [id, element] as const)
  )
)

/** Everything else about a run follows from these, so a reload never rolls again. */
export type Trek = {
  seed: number
  won: number
  /** Which of the two in each row was chosen, up to the battle ahead. */
  path: number[]
  /** In the order they joined. */
  party: string[]
  /** HP lost so far. As a loss it stays right when the most HP grows. All of it is the end. */
  hurt: number
  /** Who acts, in turn. */
  order: string[]
  /** The orders of the rounds already fought against the enemy ahead. */
  past: string[][]
  relics: string[]
}

export function newTrek(seed: number): Trek {
  return { seed, won: 0, path: [], party: [], hurt: 0, order: [], past: [], relics: [] }
}

export type TrekStep = 'muster' | 'relic' | 'recruit' | 'route' | 'fight' | 'cleared' | 'lost'

/** The party comes first, so that the way is chosen by those who take it. */
export function trekStep(trek: Trek): TrekStep {
  const { won, path, party, relics } = trek
  if (trek.hurt >= maxHp(trek)) return 'lost'
  if (won >= BATTLES) return 'cleared'
  if (!party.length) return 'muster'
  if (relics.length < Math.floor(won / RELIC_EVERY)) return 'relic'
  if (party.length < due(trek)) return 'recruit'
  if (path.length <= won) return 'route'
  return 'fight'
}

/** How many the party counts once everyone who was promised has joined. */
function due({ seed, won, path }: Trek) {
  const map = trekMap(seed)
  const allies = path.slice(0, won).filter((lane, row) => map[row][lane].reward === 'ally')
  return FOUNDERS + allies.length
}

/** Each kind of choice draws from its own numbers. */
const draw = (seed: number, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

export type Reward = 'ally' | 'rest'
/** One enemy on the map. */
export type Spot = {
  /** The stage it is from. */
  foe: string
  /** What beating it brings. Nothing is left to bring after the last. */
  reward?: Reward
  /** Which of the two in the next row can be reached from here. */
  exits: number[]
}

const both = [0, 1]
/** At least one of a row leads to both of the next. The other may only lead straight on, which makes
 * it worth looking down a way before taking it. */
const crossings = [
  [both, [1]],
  [[0], both],
  [both, both]
]

/** Two enemies in each row, from the first battle to the last. No one turns up twice. */
export function trekMap(seed: number): Spot[][] {
  const met: string[] = []
  return Array.from({ length: BATTLES }, (_, row) => {
    const random = draw(seed, 3, row)
    const here = packs.filter(({ from, to }) => from <= row && row <= to)
    const fresh = here.flatMap(({ foes }) => Object.keys(foes)).filter((id) => !met.includes(id))
    const pair = shuffled(fresh, 2, random)
    met.push(...pair)
    const last = row === BATTLES - 1
    const [exits] = last ? [[[], []]] : shuffled(crossings, 1, random)
    const rewards: Reward[] = row < FRESH ? ['ally', 'ally'] : shuffled(['ally', 'rest'], 2, random)
    return pair.map((foe, lane) => ({
      foe,
      reward: last ? undefined : rewards[lane],
      exits: exits[lane]
    }))
  })
}

/** Which of the two in the next row can be chosen. */
export function openLanes({ seed, won, path }: Trek) {
  return won ? trekMap(seed)[won - 1][path[won - 1]].exits : both
}

/** What can still be reached from here, row by row. Once the way is chosen, only the enemy on it is
 * left in the row ahead. */
export function wayAhead(trek: Trek) {
  const map = trekMap(trek.seed)
  let lanes = trek.path.length > trek.won ? trek.path.slice(-1) : openLanes(trek)
  return map.map((spots, row) => {
    if (row < trek.won) return []
    const here = lanes
    lanes = [...new Set(here.flatMap((lane) => spots[lane].exits))]
    return here
  })
}

export const headFor = (trek: Trek, lane: number): Trek => ({
  ...trek,
  path: [...trek.path, lane]
})

/** What leaves little or nothing of the blows of the enemy, by the side that has it. Attrition stays
 * and adds up, so after some rounds none of them is left. */
const foils: Record<Target, readonly StatusId[]> = {
  foe: [
    'stun',
    'freeze',
    'sleep',
    'paralyze',
    'petrify',
    'countdown',
    'silence',
    'frog',
    'confuse',
    'charm',
    'blind',
    'disarm',
    'seal',
    'mini',
    'attrition'
  ],
  own: ['evade', 'parry', 'veil', 'reflect']
}
const foilsBlows = (ops: Op[]): boolean =>
  ops.some((op) => {
    if (op.do === 'if') return foilsBlows([...op.then, ...op.else])
    return op.do === 'delay' || (op.do === 'give' && foils[op.to].includes(op.status))
  })

/** At their best only with a status that nobody but those who foil blows can bring about. */
const waitsInVain = (ops: Op[]) =>
  ops.some((op) => {
    if (op.do !== 'if' || op.when.is !== 'has') return false
    const { on, any } = op.when
    return any.every((id) => foils[on].includes(id))
  })

/** Three kinds of allies never offer to come. Over a whole run, those who foil blows decided nearly
 * every battle, and nobody needed a defence. Without them, some would wait for their chance in vain.
 * And whoever strikes harder for every bit of HP lost would never stop growing with this much to
 * lose. */
const recruitable = units.filter(
  ({ ops }) =>
    !foilsBlows(ops) &&
    !waitsInVain(ops) &&
    !ops.some((op) => op.do === 'hit' && op.scale?.by === 'lost')
)

/** As many of each role, so that any plan can be made up from them. Whoever wields a weapon strikes,
 * so there is always someone who can. */
function volunteers(count: number, random: () => number, party: string[] = []) {
  const kinds = Object.keys(roles) as Role[]
  return kinds.flatMap((role) => {
    const strangers = recruitable.filter((unit) => unit.role === role && !party.includes(unit.id))
    return shuffled(strangers, count / kinds.length, random).map(({ id }) => id)
  })
}

export const aspirants = ({ seed }: Trek) => volunteers(ASPIRANTS, draw(seed, 0, 0))

/** They act in the order they were chosen until told otherwise. */
export const muster = (trek: Trek, ids: string[]): Trek => ({ ...trek, party: ids, order: ids })

export const recruits = ({ seed, party }: Trek) =>
  volunteers(RECRUITS, draw(seed, 1, party.length), party)

export function recruit(trek: Trek, id: string): Trek {
  const order = trek.order.length < LINE ? [...trek.order, id] : trek.order
  return { ...trek, party: [...trek.party, id], order }
}

/** Whether someone attacks with an element, or lends it to the attacks of the others. */
const wields = (element: Element, ops: Op[]): boolean =>
  ops.some((op) => {
    if (op.do === 'if') return wields(element, [...op.then, ...op.else])
    if (op.do === 'hit') return op.element === element
    return op.do === 'give' && op.status === elementStatuses[element].blade
  })

/** All of use: nobody rests after the last battle. Those for any party are enough to choose from. */
export function relicOffers(trek: Trek) {
  const others = relics.filter(
    ({ id, element, rest }) =>
      !trek.relics.includes(id) &&
      (!element || trek.party.some((ally) => wields(element, getUnit(ally).ops))) &&
      (!rest || trek.won < BATTLES - 1)
  )
  return shuffled(others, 3, draw(trek.seed, 2, trek.relics.length))
}

export const takeRelic = (trek: Trek, { id }: Relic): Trek => ({
  ...trek,
  relics: [...trek.relics, id]
})

export const relicsOf = (trek: Trek) => relics.filter(({ id }) => trek.relics.includes(id))

export const maxHp = (trek: Trek) =>
  STAMINA * partyHp(trek.won) + relicsOf(trek).reduce((sum, { hp = 0 }) => sum + hp, 0)

/** A round is over and the enemy still stands. */
export const hold = (trek: Trek): Trek => ({ ...trek, past: [...trek.past, trek.order] })

/** What beating the enemy ahead brings. */
export const rewardAhead = ({ seed, won, path }: Trek) => trekMap(seed)[won][path[won]].reward

/** How much of what is lost by then a victory gives back. */
export function healing(trek: Trek, hp: number) {
  const rest = rewardAhead(trek) === 'rest' ? Math.round(REST * maxHp(trek)) : 0
  const most = relicsOf(trek).reduce((sum, relic) => sum + (relic.rest ?? 0), rest)
  return Math.min(most, maxHp(trek) - hp)
}

export function settle(trek: Trek, { won, hp }: Pick<Result, 'won' | 'hp'>): Trek {
  const hurt = maxHp(trek) - hp
  return won
    ? { ...trek, won: trek.won + 1, hurt: hurt - healing(trek, hp), past: [] }
    : { ...trek, hurt, past: [] }
}

function foeHp(id: string, battle: number) {
  const pack = packs.find(({ foes }) => id in foes)
  if (!pack) throw new Error(`No enemy from ${id}`)
  const [first, last] = pack.foes[id]
  const way = (battle - pack.from) / Math.max(1, pack.to - pack.from)
  // A party multiplies its damage as it grows, so the HP between the two grows by a factor too.
  return Math.round(first * (last / first) ** way)
}

const partyHp = (battle: number) => 60 + 4 * battle

/** What the blows of the enemies are weighed against. It grows faster than the HP of the party: with
 * so many to choose from, the party gets better at winning than its HP tells, and more HP for the
 * enemies would only make the battles longer. Much faster, and some would end a run in one blow.
 * Much lower, and a defence that takes a little off every blow would take all of it. */
const might = (battle: number) => 17 + 3 * battle

/** Some enemies only wait for the end of the round. Here everyone has a blow of its own. */
const charge: EnemyAct = { name: '体当たり', wait: 3, magic: false, ops: [hit(12)] }
const armed = (acts: EnemyAct[]) =>
  acts.some(({ ops }) => attacks(ops)) ? acts : [...acts, charge]

/** The same blows against other HP. */
const weigh = (ops: Op[], by: number) =>
  ops.map((op) => (op.do === 'hit' ? { ...op, power: Math.max(1, Math.round(op.power * by)) } : op))

/** The enemy of a stage as it stands in a battle of the trek. */
export function borrowedFoe(
  id: string,
  battle: number,
  total = foeHp(id, battle)
): Pick<Stage, 'chapter'> & Pick<Battle, 'forms'> {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(`Unknown stage: ${id}`)
  const { forms, hp } = stage.battle
  const weakness = weaknesses.get(id)
  if (!weakness) throw new Error(`No weakness for ${id}`)
  const whole = forms.reduce((sum, form) => sum + form.hp, 0)
  const by = might(battle) / hp
  return {
    chapter: stage.chapter,
    forms: forms.map((form) => ({
      ...form,
      weak: [weakness],
      hp: Math.max(1, Math.round((form.hp * total) / whole)),
      acts: armed(form.acts).map((act) => ({ ...act, ops: weigh(act.ops, by) }))
    }))
  }
}

/** Whoever waits on the map, as strong as when the party gets there. */
export const foeAt = ({ seed }: Trek, row: number, lane: number) =>
  borrowedFoe(trekMap(seed)[row][lane].foe, row)

/** The battle ahead, once the way to it is chosen. */
export function trekStage(trek: Trek): Stage {
  const { chapter, forms } = foeAt(trek, trek.won, trek.path[trek.won])
  const carried = relicsOf(trek)
  return {
    id: `${trek.won + 1}/${BATTLES}`,
    chapter,
    name: forms[0].name,
    hint: '',
    pool: trek.party,
    pick: Math.min(LINE, trek.party.length),
    first: trek.order,
    battle: {
      hp: maxHp(trek),
      hurt: trek.hurt,
      rounds: Infinity,
      toll: Math.round(TOLL * might(trek.won)),
      forms,
      start: Object.assign({}, ...carried.map(({ start }) => start))
    },
    best: 0
  }
}

// Kept apart from the record of the stages, whose format must outlive this mode.
const KEY = 'buff-de-buff-trek'

const strings = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((item) => typeof item === 'string'))] : []

/** The rules may have changed since the rounds were fought. If they no longer lead to where the
 * battle paused, it begins again. */
function stillFighting(trek: Trek, past: string[][]) {
  if (trekStep(trek) !== 'fight' || past.some(({ length }) => !length || length > LINE))
    return false
  const lines = past.map((line) => line.map(getUnit))
  const last = lines.pop()
  return !!last && simulate(trekStage(trek).battle, last, false, lines).end === 'paused'
}

/** Every step leads to a spot that can be reached from the one before. */
function onTheMap(seed: number, path: unknown): path is number[] {
  const map = trekMap(seed)
  return (
    Array.isArray(path) &&
    path.length <= BATTLES &&
    path.every((lane, row) => (row ? map[row - 1][path[row - 1]].exits : both).includes(lane))
  )
}

/** A run that can still go on. Anything else starts over, and so does a run from before the map. */
export function readTrek(): Trek | undefined {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const known = new Set(units.map((unit) => unit.id))
    const { seed, won, path } = stored
    const party = strings(stored.party).filter((id) => known.has(id))
    const carried = strings(stored.relics).filter((id) => relics.some((relic) => relic.id === id))
    const inParty = (value: unknown) => strings(value).filter((id) => party.includes(id))
    const order = inParty(stored.order)
    if (![seed, won].every(Number.isSafeInteger) || won < 0) return
    if (carried.length > won / RELIC_EVERY) return
    if (!onTheMap(seed, path) || path.length < won || path.length > won + 1) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    const trek = { seed, won, path, party, hurt: 0, order: line, past: [], relics: carried }
    // The same share of the HP is lost, however much there is by now. A run stored without the most
    // it had is from when that was half as much again.
    const now = maxHp(trek)
    const { hurt, most = 1.5 * now } = stored
    if (![hurt, most].every(Number.isSafeInteger) || hurt < 0 || most <= 0) return
    trek.hurt = Math.floor((hurt * now) / most)
    const missing = due(trek) - party.length
    // Nobody has been chosen yet, or at most the last one to join. The way may be known all the same:
    // it used to be chosen before them.
    if (party.length ? missing < 0 || missing > 1 : won) return
    if (['cleared', 'lost'].includes(trekStep(trek))) return
    const past = Array.isArray(stored.past) ? stored.past.map(inParty) : []
    return stillFighting(trek, past) ? { ...trek, past } : trek
  } catch {
    return
  }
}

export function writeTrek(trek: Trek) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...trek, most: maxHp(trek) }))
  } catch {
    // As with the stages, the run only fails to outlive the page.
  }
}
