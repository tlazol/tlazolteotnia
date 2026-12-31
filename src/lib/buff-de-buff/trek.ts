import {
  type Battle,
  type Element,
  type Op,
  type Result,
  type StatusAmounts,
  simulate,
  type Target
} from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { getRelic, isRelic, type Relic, relics, suits, type Tally, weighed } from './relics.ts'
import type { Stage } from './stages.ts'
import type { StatusId } from './statuses.ts'
import {
  type Borrowed,
  borrowedFoe,
  bosses,
  might,
  packs,
  type Rank,
  weaknessOf
} from './trek-foes.ts'
import { devotionOf, elements, getUnit, type Role, roles, type Unit, units } from './units.ts'

// 出撃: a long way through three acts of ten rows, each with a boss at its end. The bosses can be
// seen from the start. Whoever else waits on the way stays unknown until the party gets there, but
// for the element it fears. Beating someone brings a relic. The other spots cost nothing but that
// relic: at some the party rests, at others someone joins.
// Three set out, as a trio or picked from twenty-five, and no more than eight act at a time. Wounds stay from one battle to
// the next, and the run ends once no HP is left. An enemy still standing once everyone has acted
// strikes hard. Then the battle waits for the order of the next round, so that a plan can follow
// what has become of the last one. There is no last round, but the attacks of the enemy land more
// often the longer it takes.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries.

export const ACTS = 3
/** The rows of one act. Its boss stands alone in the last. */
export const LEGS = 10
export const ROWS = ACTS * LEGS
/** The rows of an act before the river in it. Behind that lies another land. */
export const BANK = 5
/** How many of the party act in one round. */
export const LINE = 8
/** The strike that ends a round, as a share of the enemy's might. It lands more often the longer the
 * battle takes, as every attack does. */
const TOLL = 1.1
/** The HP to set out with, and what every victory adds to it. */
const STAMINA = 230
const GROWTH = 10
/** The share of the most HP that a rest gives back, or the end of an act. */
export const REST = 0.3
export const FOUNDERS = 3
/** How many of each role ask to set out. Of those with spells it is as many of each element instead:
 * a pair is what a party of one element starts from. */
const ASPIRANTS = 3
const KINDRED = 2
/** How many trios are ready to set out. Each has one of the guards who ask to. */
export const TRIOS = ASPIRANTS
/** How many ask to join at a spot for it: as many of each role. */
export const RECRUITS = 12
/** How many relics there are to choose from after a victory. */
const OFFERS = 3

/** Everything else about a run follows from these, so a reload never rolls again. */
export type Trek = {
  seed: number
  /** How many rows are behind the party. */
  row: number
  /** Which spot was chosen in each row, up to the one the party stands at. */
  path: number[]
  /** In the order they joined. */
  party: string[]
  /** HP lost so far. As a loss it stays right when the most HP grows. All of it is the end. */
  hurt: number
  /** Who acts, in turn. */
  order: string[]
  /** The orders of the rounds already fought against the enemy ahead. */
  past: string[][]
  /** In the order they were found. */
  relics: string[]
}

export function newTrek(seed: number): Trek {
  return { seed, row: 0, path: [], party: [], hurt: 0, order: [], past: [], relics: [] }
}

/** Each kind of choice draws from its own numbers. */
const draw = (seed: number, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

/** One place on the map. Whoever waits there is known by the stage they are from. */
export type Spot = {
  /** Which spots of the next row can be reached from here. */
  exits: number[]
} & ({ kind: Rank; foe: string } | { kind: 'rest' | 'scout'; foe?: undefined })
type Kind = Spot['kind']

/** What waits in the rows of each act, by the first letters of its kinds: the first rows, then some
 * in any order, and the one before the boss, where there is a rest. Someone can be fought in every
 * row. Three are too few for long, so the first can join in the second row. */
const plans = [
  { first: ['fff', 'ffs'], mixed: ['efs', 'fs', 'fs', 'frs', 'fr', 'ff'], last: 'ffr' },
  { first: ['ffs'], mixed: ['efs', 'fs', 'frs', 'frs', 'fr', 'ef', 'ff'], last: 'ffr' },
  { first: ['fff'], mixed: ['efs', 'frs', 'frs', 'fs', 'fr', 'ef', 'ff'], last: 'ffr' }
]
type Plan = (typeof plans)[number]
const kinds: Record<string, Exclude<Kind, 'boss'>> = {
  f: 'fight',
  e: 'elite',
  r: 'rest',
  s: 'scout'
}
/** The first row of an act with someone much stronger. By then others have had the time to join. */
const ELITES_FROM = 3

/** How often a way forks, and how often two of them meet. The others run side by side. */
const FORKS = 0.42
const MEETS = 0.32
/** For how many rows in a row someone can be left without a choice. */
const STRAIGHT = 2

/** The rows of an act, never with two of the strongest right after each other. */
function drawRows({ first, mixed, last }: Plan, random: () => number) {
  for (;;) {
    const rows = [...first, ...shuffled(mixed, mixed.length, random), last]
    const elites = rows.flatMap((letters, leg) => (letters.includes('e') ? leg : []))
    if (elites[0] >= ELITES_FROM && elites.every((leg, i) => !i || leg > elites[i - 1] + 1))
      return rows.map((letters) =>
        shuffled([...letters], letters.length, random).map((letter) => kinds[letter])
      )
  }
}

/** The ways from one row to the next. Both are gone through from left to right, so everyone has a way
 * on, everyone can be reached and no two ways cross. */
function drawWays(here: number, next: number, random: () => number) {
  const ways = Array.from({ length: here }, (): number[] => [])
  for (let [from, to] = [0, 0]; ; ) {
    ways[from].push(to)
    const [last, end] = [from === here - 1, to === next - 1]
    if (last && end) return ways
    const luck = random()
    const forks = last || (!end && luck < FORKS)
    const meets = end || (!last && !forks && luck < FORKS + MEETS)
    if (!meets) to++
    if (!forks) from++
  }
}

/** Whether someone who looks ahead from the first row on can stay clear of all the strongest. */
function hasDetour(rows: Kind[][], ways: number[][][]) {
  let lanes = rows[0].map((_, lane) => lane)
  for (const [leg, row] of ways.entries())
    lanes = lanes.flatMap((lane) => row[lane]).filter((to) => rows[leg + 1][to] !== 'elite')
  return lanes.length > 0
}

/** All ways of an act up to the row before the boss. Somewhere on them is a fork of three, and nobody
 * goes straight on for long. */
function drawAct(rows: Kind[][], random: () => number) {
  for (;;) {
    const ways = rows.slice(1).map((next, leg) => drawWays(rows[leg].length, next.length, random))
    let straight = rows[0].map(() => 0)
    let longest = 0
    for (const row of ways) {
      const after: number[] = []
      row.forEach((exits, lane) => {
        const run = exits.length > 1 ? 0 : straight[lane] + 1
        longest = Math.max(longest, run)
        for (const to of exits) after[to] = Math.max(after[to] ?? 0, run)
      })
      straight = after
    }
    const forked = ways.flat().some(({ length }) => length > 2)
    if (longest <= STRAIGHT && forked && hasDetour(rows, ways)) return ways
  }
}

/** Those who wait in a row, each with something else to fear: that is all there is to choose by. */
function drawFoes(row: number, many: number, met: Set<string>, random: () => number) {
  const here = packs.filter(({ from, to }) => from <= row && row <= to)
  const fresh = here.flatMap(({ foes }) => Object.keys(foes)).filter((id) => !met.has(id))
  const foes = new Map<string, string>()
  for (const id of shuffled(fresh, fresh.length, random))
    if (foes.size < many && !foes.has(weaknessOf(id))) foes.set(weaknessOf(id), id)
  return [...foes.values()]
}

/** Where someone has to be beaten. */
const isRank = (kind: Kind): kind is Rank => kind !== 'rest' && kind !== 'scout'

/** Nothing if the enemies ran out. */
function tryMap(random: () => number): Spot[][] | undefined {
  const ends = shuffled(Object.keys(bosses), ACTS, random)
  const met = new Set(ends)
  const map: Spot[][] = []
  for (const [act, plan] of plans.entries()) {
    const rows = drawRows(plan, random)
    const ways = drawAct(rows, random)
    for (const [leg, row] of rows.entries()) {
      const many = row.filter(isRank).length
      const foes = drawFoes(map.length, many, met, random)
      if (foes.length < many) return
      for (const foe of foes) met.add(foe)
      map.push(
        row.map((kind, lane): Spot => {
          const exits = ways[leg]?.[lane] ?? [0]
          return isRank(kind) ? { kind, foe: foes.pop() ?? '', exits } : { kind, exits }
        })
      )
    }
    const [next] = plans[act + 1]?.first ?? ['']
    map.push([{ kind: 'boss', foe: ends[act], exits: [...next].map((_, lane) => lane) }])
  }
  return map
}

/** More than one map in four has to be drawn again. With more fights in the plans it would be nearly
 * all of them. */
function drawMap(seed: number) {
  const luck = draw(seed, 4, 0)
  for (;;) {
    const map = tryMap(luck)
    if (map) return map
  }
}

let latest: { seed: number; map: Spot[][] } | undefined
/** The whole way: two or three spots in every row, and one boss at the end of each act. No enemy
 * turns up twice. */
export function trekMap(seed: number) {
  if (latest?.seed !== seed) latest = { seed, map: drawMap(seed) }
  return latest.map
}

const fights = ({ kind }: Spot) => isRank(kind)
/** The spots behind the party. */
const passed = ({ seed, row, path }: Trek) =>
  trekMap(seed)
    .slice(0, row)
    .map((spots, i) => spots[path[i]])
export const victories = (trek: Trek) => passed(trek).filter(fights).length
/** Where the party stands, once it has chosen the way. */
export const spotOf = ({ seed, row, path }: Trek): Spot | undefined =>
  trekMap(seed)[row]?.[path[row]]
export const actOf = (row: number) => Math.min(ACTS - 1, Math.floor(row / LEGS))
/** The land a row lies in. They follow each other as the chapters of the story do. */
export const landOf = (row: number) => actOf(row) + Number(row % LEGS >= BANK)

type TrekStep = 'muster' | 'relic' | 'recruit' | 'route' | 'fight' | 'cleared' | 'lost'

export function trekStep(trek: Trek): TrekStep {
  if (trek.hurt >= maxHp(trek)) return 'lost'
  if (trek.row >= ROWS) return 'cleared'
  if (!trek.party.length) return 'muster'
  if (trek.relics.length < victories(trek)) return 'relic'
  const spot = spotOf(trek)
  if (!spot) return 'route'
  return spot.kind === 'scout' ? 'recruit' : 'fight'
}

/** Which spots can be chosen from the one in the row before, or at first. */
const exitsFrom = (map: Spot[][], row: number, lane: number) =>
  row ? map[row - 1][lane].exits : map[0].map((_, first) => first)
/** Which spots of the next row can be chosen. */
export const openLanes = ({ seed, row, path }: Trek) => exitsFrom(trekMap(seed), row, path[row - 1])

/** What can still be reached from here, row by row. Once the way is chosen, only the spot on it is
 * left in the row ahead. */
export function wayAhead(trek: Trek) {
  const map = trekMap(trek.seed)
  let lanes = trek.path.length > trek.row ? trek.path.slice(-1) : openLanes(trek)
  return map.map((spots, row) => {
    if (row < trek.row) return []
    const here = lanes
    lanes = [...new Set(here.flatMap((lane) => spots[lane].exits))]
    return here
  })
}

/** Fights stay unknown until the party is there, or right ahead of one that can tell. Bosses are
 * known from afar. */
export const isKnown = (trek: Trek, row: number, lane: number) => {
  const { kind } = trekMap(trek.seed)[row][lane]
  if (!isRank(kind) || kind === 'boss') return kind === 'boss'
  if (trek.path[row] === lane) return true
  const next = row === trek.row && trek.path.length === row && openLanes(trek).includes(lane)
  return next && relicsOf(trek).some(({ foresight }) => foresight)
}

type Share = 'camp' | 'haste' | 'welcome' | 'choice'
/** What everything carried adds up to. */
const carried = (trek: Trek, what: Share) =>
  relicsOf(trek).reduce((sum, relic) => sum + (relic[what] ?? 0), 0)

/** The share of the most HP that a rest gives back. */
export const restShare = (trek: Trek) => Math.max(0, REST + carried(trek, 'camp'))
/** The HP that a rest gives back now. */
export const restHere = (trek: Trek) =>
  Math.min(trek.hurt, Math.round(restShare(trek) * maxHp(trek)))

/** Nothing else happens where the party rests, so it is at once ready to go on. */
export function headFor(trek: Trek, lane: number): Trek {
  const there = { ...trek, path: [...trek.path, lane] }
  if (spotOf(there)?.kind !== 'rest') return there
  return { ...there, row: trek.row + 1, hurt: trek.hurt - restHere(trek) }
}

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

const roleIds = Object.keys(roles) as Role[]
const some = (from: Unit[], many: number, random: () => number) =>
  shuffled(from, many, random).map(({ id }) => id)

/** Some of each role, so that any plan can be made up from them. Whoever wields a weapon strikes, so
 * there is always someone who can. Those who go with any element only join on the way. */
export function aspirants({ seed }: Trek) {
  const random = draw(seed, 0, 0)
  return roleIds.flatMap((role) => {
    const members = recruitable.filter((unit) => unit.role === role)
    if (role !== 'spell') return some(members, ASPIRANTS, random)
    return elements.flatMap((element) =>
      some(
        members.filter((unit) => devotionOf(unit) === element),
        KINDRED,
        random
      )
    )
  })
}

export type Trio = { element: Element; party: string[] }

/** Three at a time, for whoever would rather not compare everyone who asks to set out: a pair of one
 * element and a guard. Even picked without a thought they get nearly as far as three picked with
 * care, which cannot be said of any three. */
export function trios(trek: Trek): Trio[] {
  const pool = aspirants(trek).map(getUnit)
  const guards = pool.filter(({ role }) => role === 'guard')
  const chosen = shuffled(elements, TRIOS, draw(trek.seed, 0, 1))
  return elements
    .filter((element) => chosen.includes(element))
    .map((element, i) => {
      const pair = pool.filter((unit) => unit.role === 'spell' && devotionOf(unit) === element)
      return { element, party: [...pair, guards[i]].map(({ id }) => id) }
    })
}

/** As many of each role. One of those with spells has the element of someone in the party, so that it
 * can gather around one. Left to chance, that hardly ever came together. */
export function recruits({ seed, party }: Trek) {
  const random = draw(seed, 1, party.length)
  const strangers = recruitable.filter(({ id }) => !party.includes(id))
  // Drawn by ally: the more of them share an element, the more often it is that one.
  const devoted = party.flatMap((id) => devotionOf(getUnit(id)) ?? [])
  const element = devoted[Math.floor(random() * devoted.length)]
  return roleIds.flatMap((role) => {
    const members = strangers.filter((unit) => unit.role === role)
    const alike = members.filter((unit) => element && devotionOf(unit) === element)
    const kin = role === 'spell' && alike.length ? some(alike, 1, random) : []
    const others = members.filter(({ id }) => !kin.includes(id))
    return [...kin, ...some(others, RECRUITS / roleIds.length - kin.length, random)]
  })
}

/** They act in the order they were chosen until told otherwise. */
export const muster = (trek: Trek, ids: string[]): Trek => ({ ...trek, party: ids, order: ids })

/** The HP that someone who joins brings along now. */
export const welcomeHere = (trek: Trek) =>
  Math.min(trek.hurt, Math.round(carried(trek, 'welcome') * maxHp(trek)))

/** With whoever joined, the party goes on. */
export function recruit(trek: Trek, id: string): Trek {
  const order = trek.order.length < LINE ? [...trek.order, id] : trek.order
  const hurt = trek.hurt - welcomeHere(trek)
  return { ...trek, row: trek.row + 1, party: [...trek.party, id], order, hurt }
}

const been = (trek: Trek, kind: Kind) => passed(trek).filter((spot) => spot.kind === kind).length
const tallies: Record<Tally, (trek: Trek) => number> = {
  rest: (trek) => been(trek, 'rest'),
  boss: (trek) => been(trek, 'boss'),
  victory: victories,
  ally: ({ party }) => party.length,
  role: ({ party }) => new Set(party.map((id) => getUnit(id).role)).size,
  vacancy: ({ party }) => Math.max(0, LINE - party.length)
}
/** How much there is by now of what a relic counts. */
export const tally = (trek: Trek, { per }: Relic) => per && tallies[per.of](trek)
const times = (trek: Trek, relic: Relic) =>
  Math.floor((tally(trek, relic) ?? 1) / (relic.per?.each ?? 1))

/** Whether there is, or will be, anything a relic is of use for. */
function hasChance(trek: Trek, relic: Relic) {
  const { camp = 0, only, per, welcome, choice, foresight } = relic
  // Most relics never ask, and there are a lot of them.
  const left = (...kinds: Kind[]) => {
    const map = trekMap(trek.seed)
    return wayAhead(trek)
      .flatMap((lanes, row) => lanes.map((lane) => map[row][lane].kind))
      .filter((kind) => kinds.includes(kind)).length
  }
  // Near the end there would be no price to pay.
  if (camp < 0) return left('rest') > 1
  if (camp || only === 'rest') return left('rest') > 0
  if (welcome || only === 'scout') return left('scout') > 0
  if (choice || foresight) return left('fight', 'elite') > 1
  if (!per || times(trek, relic) > 0) return true
  // The last boss is the end, and the party never grows smaller.
  if (per.of === 'boss') return left('boss') > 1
  return per.of === 'rest' ? left('rest') > 0 : per.of !== 'vacancy'
}
/** Of use to the party as it is, on the way it has left. */
export const isUseful = (trek: Trek, relic: Relic) =>
  suits(relic, trek.party, relicsOf(trek)) && hasChance(trek, relic)

/** Whether the relic to be chosen now is the prize for beating one of the strongest. */
export const isPrize = (trek: Trek) =>
  passed(trek).filter(fights)[trek.relics.length]?.kind === 'elite'

/** All of use to the party, and all of them rare if they are a prize. There are so many that not even
 * three who fight all the way run out. */
export function relicOffers(trek: Trek) {
  const random = draw(trek.seed, 2, trek.relics.length)
  const prize = isPrize(trek)
  const others = relics.filter(
    (relic) => !!relic.rare === prize && !trek.relics.includes(relic.id) && isUseful(trek, relic)
  )
  return shuffled(others, OFFERS + carried(trek, 'choice'), random)
}

/** Whatever the price in HP, it does not cost the last of it. */
export function takeRelic(trek: Trek, { id }: Relic): Trek {
  const next = { ...trek, relics: [...trek.relics, id] }
  return { ...next, hurt: Math.min(trek.hurt, maxHp(next) - 1) }
}

export const relicsOf = (trek: Trek) => trek.relics.map(getRelic)

export const maxHp = (trek: Trek) =>
  STAMINA +
  GROWTH * victories(trek) +
  relicsOf(trek).reduce((sum, relic) => sum + weighed(relic, times(trek, relic)).hp, 0)

/** A round is over and the enemy still stands. */
export const hold = (trek: Trek): Trek => ({ ...trek, past: [...trek.past, trek.order] })

/** How much of what is lost by then a victory gives back: at the end of an act the party makes camp,
 * and some relics reward a quick one. */
export function healing(trek: Trek, hp: number) {
  const camp = spotOf(trek)?.kind === 'boss' && trek.row < ROWS - 1 ? REST : 0
  const haste = trek.past.length ? 0 : carried(trek, 'haste')
  return Math.min(Math.round((camp + haste) * maxHp(trek)), maxHp(trek) - hp)
}

export function settle(trek: Trek, { won, hp }: Pick<Result, 'won' | 'hp'>): Trek {
  const hurt = maxHp(trek) - hp
  return won
    ? { ...trek, row: trek.row + 1, hurt: hurt - healing(trek, hp), past: [] }
    : { ...trek, hurt, past: [] }
}

/** Whoever waits on the map, as strong as when the party gets there. */
export function foeAt({ seed }: Pick<Trek, 'seed'>, row: number, lane = 0): Borrowed {
  const { foe, kind } = trekMap(seed)[row][lane]
  if (!foe) throw new Error(`Nobody waits in row ${row}`)
  return borrowedFoe(foe, row, kind)
}
/** The row of the boss that ends an act. */
export const bossRow = (act: number) => (act + 1) * LEGS - 1

/** Whether what a relic brings to a battle is there in this row. */
export function isAtWork(trek: Trek, { only }: Relic, row: number) {
  if (!only) return true
  return only === 'boss' ? row === bossRow(actOf(row)) : passed(trek).at(-1)?.kind === only
}

/** The party as it is now against someone who waits in this row. */
export function battleAgainst(trek: Trek, forms: Battle['forms'], row: number): Battle {
  const brought = relicsOf(trek)
    .filter((relic) => isAtWork(trek, relic, row))
    .map((relic) => weighed(relic, times(trek, relic)))
  const start: StatusAmounts = {}
  for (const [id, n] of brought.flatMap((relic) => relic.start)) start[id] = (start[id] ?? 0) + n
  return {
    hp: maxHp(trek),
    hurt: trek.hurt,
    rounds: Infinity,
    toll: Math.round(TOLL * might(row)),
    forms,
    start,
    boons: brought.flatMap(({ boons }) => boons)
  }
}

/** The battle ahead, once the way to it is chosen. */
export function trekStage(trek: Trek): Stage {
  const { forms } = foeAt(trek, trek.row, trek.path[trek.row])
  return {
    id: `${trek.row + 1}/${ROWS}`,
    chapter: landOf(trek.row),
    name: spotOf(trek)?.kind === 'elite' ? '強敵' : forms[0].name,
    hint: '',
    pool: trek.party,
    pick: Math.min(LINE, trek.party.length),
    first: trek.order,
    battle: battleAgainst(trek, forms, trek.row),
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
    path.length <= ROWS &&
    path.every((lane, row) => exitsFrom(map, row, path[row - 1]).includes(lane))
  )
}

/** A run that can still go on. Anything else starts over, and so does a run from when there were ten
 * battles in a row, or one whose way is not on the map as it is drawn now. */
export function readTrek(): Trek | undefined {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const known = new Set(units.map((unit) => unit.id))
    const { seed, row, path } = stored
    const party = strings(stored.party).filter((id) => known.has(id))
    const relics = strings(stored.relics).filter(isRelic)
    const inParty = (value: unknown) => strings(value).filter((id) => party.includes(id))
    const order = inParty(stored.order)
    if (![seed, row].every(Number.isSafeInteger) || row < 0) return
    if (!onTheMap(seed, path) || path.length < row || path.length > row + 1) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    const trek = { seed, row, path, party, hurt: 0, order: line, past: [], relics }
    if (relics.length > victories(trek)) return
    // Nobody has been chosen yet, or everyone who was promised has joined.
    const joined = passed(trek).filter(({ kind }) => kind === 'scout').length
    if (party.length ? party.length !== FOUNDERS + joined : path.length) return
    // The same share of the HP is lost, however much there is by now.
    const now = maxHp(trek)
    const { hurt, most } = stored
    if (![hurt, most].every(Number.isSafeInteger) || hurt < 0 || most <= 0) return
    trek.hurt = Math.floor((hurt * now) / most)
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
