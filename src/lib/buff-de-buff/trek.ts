import {
  type Battle,
  type Nature,
  natures,
  type Op,
  type Result,
  type Skill,
  type StatusAmounts,
  simulate,
  type Target
} from './engine.ts'
import { grownId, inspire, isGrown, rootOf } from './growth.ts'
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
import { getUnit, isUnit, natureOf, ofRole, type Role, roles, type Unit, units } from './units.ts'

// 出撃: a long way through three acts of ten rows, each with a boss at its end. Whoever waits on the
// way, the bosses too, stays unknown until the party gets there, but for what it is weak to. Beating
// someone brings a relic. The other spots cost nothing but that relic: at some the party rests, at
// others someone joins.
// Five set out: four whom nobody chose, each with a part of their own, and one chosen to go with
// them. No more than eight act at a time. Wounds stay from one battle to the next, and the run ends
// once no HP is left. An enemy still standing once everyone has acted strikes hard. Then the battle
// waits for the order of the next round, so that a plan can follow what has become of the last one.
// There is no last round, but the attacks of the enemy land more often the longer it takes.
// The party grows in number, in HP with every level, and through what it carries. Whoever acts may also
// have a flash of insight, and is better at the same skill from then on: whatever a player learned
// about someone on the stages stays true here.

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
/** The HP to set out with, and what every level adds to it. */
const STAMINA = 280
export const GROWTH = 18
/** The share of the most HP that a rest gives back, or the end of an act. */
export const REST = 0.3
export type Part = 'strike' | 'guard' | 'boost' | 'weaken'
/** What someone in the party is there for: to strike, to keep it alive, to help it, or to weaken the
 * enemy and harm it over time. One for each sets out in any case, and the map tells for which of them
 * others can be met. */
export const parts: Record<Part, { name: string; roles: readonly Role[] }> = {
  strike: { name: '攻撃', roles: natures },
  guard: { name: roles.guard.name, roles: ['guard'] },
  boost: { name: roles.boost.name, roles: ['boost'] },
  weaken: { name: '弱体', roles: ['trick', 'venom'] }
}
/** How many set out, with the one who is chosen. */
export const FOUNDERS = Object.keys(parts).length + 1
/** How many ask to join at a spot for it. */
export const RECRUITS = 3
/** How many relics there are to choose from after a victory. */
const OFFERS = 3
/** How likely someone who acts has a flash of insight, and how many can have one in a battle. Without
 * a limit, it would seem worthwhile to drag battles out. */
const INSIGHT = 0.05
export const INSIGHTS = 2

/** Everything else about a run follows from these, so a reload never rolls again. */
export type Trek = {
  seed: number
  /** How many rows are behind the party. */
  row: number
  /** Which spot was chosen in each row, up to the one the party stands at. */
  path: number[]
  /** In the order they joined. Whoever has had a flash of insight goes by another id from then on. */
  party: string[]
  /** HP lost so far. As a loss it stays right when the most HP grows. All of it is the end. */
  hurt: number
  /** Who acts, in turn. */
  order: string[]
  /** The orders of the rounds already fought against the enemy ahead. */
  past: string[][]
  /** How many have had a flash of insight against the enemy ahead. */
  sparks: number
  /** In the order they were found. */
  relics: string[]
}

export function newTrek(seed: number): Trek {
  return { seed, row: 0, path: [], party: [], hurt: 0, order: [], past: [], sparks: 0, relics: [] }
}

/** Each kind of choice draws from its own numbers. */
const draw = (seed: number, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

/** One place on the map. Whoever waits there is known by the stage they are from, and whoever can join
 * by the part they would have. */
export type Spot = {
  /** Which spots of the next row can be reached from here. */
  exits: number[]
} & (
  | { kind: Rank; foe: string; part?: undefined }
  | { kind: 'scout'; foe?: undefined; part: Part }
  | { kind: 'rest'; foe?: undefined; part?: undefined }
)
type Kind = Spot['kind']

/** What waits in the rows of each act, by the first letters of its kinds: most of them in any order,
 * then the one before the boss, where there is a rest. Someone can be fought in every row. All rows
 * are five wide: with fewer, the ways meet again so soon that it hardly matters which of them is
 * taken. Several rows of each act are without a rest, so that it does not always begin alike. Those
 * who can join have parts with first letters of their own. Most parties are best off with someone to
 * keep them alive, so there is only one such spot, to go out of the way for. */
const plans = [
  {
    mixed: ['fffff', 'ffffs', 'fffss', 'effss', 'ffrss', 'fffrs', 'effrr', 'ffffr'],
    last: 'fffrr',
    scouts: 'sssbbwwg'
  },
  {
    mixed: ['efffs', 'efffr', 'effrs', 'ffffs', 'fffss', 'ffrss', 'fffrs', 'ffrrs'],
    last: 'fffrr',
    scouts: 'sssbbwwwg'
  },
  {
    mixed: ['efffs', 'efffr', 'effrs', 'ffffs', 'fffss', 'ffffr', 'fffrs', 'ffrrs'],
    last: 'fffrr',
    scouts: 'ssbbwwg'
  }
]
type Plan = (typeof plans)[number]
const kinds: Record<string, Exclude<Kind, 'boss'>> = {
  f: 'fight',
  e: 'elite',
  r: 'rest',
  s: 'scout'
}
const partIds = Object.keys(parts) as Part[]
/** The first row with someone much stronger. By then others have had the time to join. */
const ELITES_FROM = 3

/** How often a way forks, and how often two of them meet. The others run side by side. */
const FORKS = 0.42
const MEETS = 0.32
/** For how many rows in a row someone can be left without a choice. */
const STRAIGHT = 2
/** How many ways can lead on from one spot. With more, whoever stands there could go nearly anywhere,
 * and it would not matter how they came. */
const FORK = 3

/** The rows of an act, never with two of the strongest right after each other. Nobody needs a rest in
 * the first: the party has just set out, or the boss before has given back HP. */
function drawRows({ mixed, last }: Plan, act: number, random: () => number) {
  for (;;) {
    const rows = [...shuffled(mixed, mixed.length, random), last]
    const elites = rows.flatMap((letters, leg) => (letters.includes('e') ? leg : []))
    if (
      !rows[0].includes('r') &&
      (act || elites[0] >= ELITES_FROM) &&
      elites.every((leg, i) => !i || leg > elites[i - 1] + 1)
    )
      return rows.map((letters) =>
        shuffled([...letters], letters.length, random).map((letter) => kinds[letter])
      )
  }
}

/** Whom there is to meet wherever someone can join. In one row they always differ, or it would not
 * matter which of them the way leads to. */
function drawParts({ scouts }: Plan, rows: Kind[][], random: () => number) {
  for (;;) {
    const left = shuffled([...scouts], scouts.length, random)
    const dealt = rows.map((row) =>
      row.map((kind) => {
        const letter = kind === 'scout' && left.pop()
        return partIds.find((part) => part[0] === letter)
      })
    )
    const differ = (row: (Part | undefined)[]) => {
      const here = row.filter(Boolean)
      return new Set(here).size === here.length
    }
    if (dealt.every(differ)) return dealt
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
  let lanes = rows[0].flatMap((kind, lane) => (kind === 'elite' ? [] : lane))
  for (const [leg, row] of ways.entries())
    lanes = lanes.flatMap((lane) => row[lane]).filter((to) => rows[leg + 1][to] !== 'elite')
  return lanes.length > 0
}

/** How often the ways from one row are drawn before the whole act is drawn again. */
const TRIES = 40

/** All ways of an act up to the row before the boss. Nobody goes straight on for long. Nothing if too
 * many would have to fork at once. */
function tryAct(rows: Kind[][], random: () => number) {
  const ways: number[][][] = []
  /** For how many rows whoever stands at each spot may have had no choice. */
  let straight = rows[0].map(() => 0)
  for (const [leg, { length }] of rows.slice(1).entries()) {
    const fits = (exits: number[], lane: number) =>
      exits.length <= FORK && (exits.length > 1 || straight[lane] < STRAIGHT)
    let row: number[][] | undefined
    for (let tries = 0; tries < TRIES && !row; tries++) {
      const drawn = drawWays(rows[leg].length, length, random)
      if (drawn.every(fits)) row = drawn
    }
    if (!row) return
    const after: number[] = Array(length).fill(0)
    row.forEach((exits, lane) => {
      const run = exits.length > 1 ? 0 : straight[lane] + 1
      for (const to of exits) after[to] = Math.max(after[to], run)
    })
    straight = after
    ways.push(row)
  }
  return ways
}

/** Somewhere on the way is a fork of three, and nobody has to meet the strongest. */
function drawAct(rows: Kind[][], random: () => number) {
  for (;;) {
    const ways = tryAct(rows, random)
    if (ways?.flat().some(({ length }) => length === FORK) && hasDetour(rows, ways)) return ways
  }
}

/** Where someone has to be beaten. */
const isRank = (kind: Kind): kind is Rank => kind !== 'rest' && kind !== 'scout'

/** Those who wait in a row. None of three neighbours shares a weakness, as that is all there is to
 * choose by where the way forks, and none of them can have been met on the way there. Those who
 * already wait where that way does not lead come first: there are too few to fill a map with. Nothing
 * if the enemies ran out. */
function drawFoes(
  row: number,
  spots: Kind[],
  met: Set<string>[],
  known: Set<string>,
  random: () => number
) {
  const here = packs
    .filter(({ from, to }) => from <= row && row <= to)
    .flatMap(({ foes }) => Object.keys(foes))
  const all = shuffled(here, here.length, random)
  const order = [...all.filter((id) => known.has(id)), ...all.filter((id) => !known.has(id))]
  const foes: (string | undefined)[] = []
  for (const [lane, kind] of spots.entries()) {
    if (!isRank(kind)) continue
    const near = foes.slice(Math.max(0, lane - FORK + 1)).map((id) => id && weaknessOf(id))
    const fits = (id: string) =>
      !met[lane].has(id) && !foes.includes(id) && !near.includes(weaknessOf(id))
    const foe = order.find(fits)
    if (!foe) return
    foes[lane] = foe
  }
  return foes
}

/** Nothing if the enemies ran out. */
function tryMap(seed: number, random: () => number): Spot[][] | undefined {
  const ends = shuffled(Object.keys(bosses), ACTS, random)
  const known = new Set<string>()
  const map: Spot[][] = []
  /** Whoever can have been met on the way to each spot of the next row. */
  let met = [new Set(ends)]
  for (const [act, plan] of plans.entries()) {
    const rows = drawRows(plan, act, random)
    const ways = drawAct(rows, random)
    const joining = drawParts(plan, rows, draw(seed, 3, act))
    // Everyone comes here from the boss before, and every way led there.
    met = rows[0].map(() => met[0])
    for (const [leg, row] of rows.entries()) {
      const foes = drawFoes(map.length, row, met, known, random)
      if (!foes) return
      const spots = row.map((kind, lane): Spot => {
        const exits = ways[leg]?.[lane] ?? [0]
        const foe = foes[lane]
        const part = joining[leg][lane]
        if (foe) known.add(foe)
        if (part) return { kind: 'scout', part, exits }
        return isRank(kind) ? { kind, foe: foe ?? '', exits } : { kind: 'rest', exits }
      })
      map.push(spots)
      const before = met
      met = (rows[leg + 1] ?? ['boss']).map((_, to) => {
        const from = spots.flatMap(({ foe, exits }, lane) =>
          exits.includes(to) ? [...before[lane], ...(foe ? [foe] : [])] : []
        )
        return new Set(from)
      })
    }
    const next = plans[act + 1]?.last ?? ''
    map.push([{ kind: 'boss', foe: ends[act], exits: [...next].map((_, lane) => lane) }])
  }
  return map
}

/** One map in eight has to be drawn again. */
function drawMap(seed: number) {
  const luck = draw(seed, 4, 0)
  for (;;) {
    const map = tryMap(seed, luck)
    if (map) return map
  }
}

let latest: { seed: number; map: Spot[][] } | undefined
/** The whole way: five spots in every row, and one boss at the end of each act. Nobody meets
 * the same enemy twice, though it may wait on two ways that do not meet. */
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
/** The party has one level between them, and every victory raises it by one. */
export const levelOf = (trek: Trek) => 1 + victories(trek)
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

/** Whoever has to be fought stays unknown until the party is there, or right ahead of one that can
 * tell. */
export const isKnown = (trek: Trek, row: number, lane: number) => {
  if (!fights(trekMap(trek.seed)[row][lane])) return false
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

const isNature = (role: Role): role is Nature => (natures as readonly Role[]).includes(role)

function strangersTo(party: string[]) {
  const here = new Set(party.map(rootOf))
  return recruitable.filter(({ id }) => !here.has(id))
}

/** What someone in the party strikes with, so that it can gather around one nature. Left to chance,
 * that hardly ever came together. Drawn by ally: the more of them share a nature, the more often it
 * is that one. */
function sharedNature(party: string[], random: () => number): Role {
  const shared = party.flatMap((id) => natureOf(getUnit(id)) ?? [])
  const from = shared.length ? shared : natures
  return from[Math.floor(random() * from.length)]
}

/** Those who set out whether they are wanted or not: one for every part. */
export function founders({ seed }: Trek) {
  const random = draw(seed, 0, 0)
  return Object.values(parts).flatMap((part) => {
    const fit = recruitable.filter(({ role }) => part.roles.includes(role))
    return some(fit, 1, random)
  })
}

/** Who asks to go with them, so that the party can lean any way: one who strikes with each nature,
 * one more with that of the one among them who does, and two of every other role. */
export function aspirants(trek: Trek) {
  const party = founders(trek)
  const random = draw(trek.seed, 1, party.length)
  const more = sharedNature(party, random)
  const strangers = strangersTo(party)
  return roleIds.flatMap((role) =>
    some(ofRole(role, strangers), isNature(role) && role !== more ? 1 : 2, random)
  )
}

/** Most have the part that the map told of, in all of its roles. But one always strikes as someone in
 * the party does, so that there is someone of use to any party. */
export function recruits(trek: Trek) {
  const { seed, party } = trek
  const part = spotOf(trek)?.part
  if (!part) return []
  const random = draw(seed, 1, party.length)
  const more = sharedNature(party, random)
  const others = parts[part].roles.filter((role) => role !== more)
  const here = [more, ...Array.from({ length: RECRUITS - 1 }, (_, i) => others[i % others.length])]
  const strangers = strangersTo(party)
  return roleIds.flatMap((role) =>
    some(ofRole(role, strangers), here.filter((one) => one === role).length, random)
  )
}

/** They act in the order they came until told otherwise. */
export function muster(trek: Trek, id: string): Trek {
  const party = [...founders(trek), id]
  return { ...trek, party, order: party }
}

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
export const tally = (trek: Trek, { per }: Relic) => per && tallies[per](trek)
/** How many times over a relic gives what it gives. */
const times = (trek: Trek, relic: Relic) => tally(trek, relic) ?? 1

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
  if (per === 'boss') return left('boss') > 1
  return per === 'rest' ? left('rest') > 0 : per !== 'vacancy'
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
  GROWTH * (levelOf(trek) - 1) +
  relicsOf(trek).reduce((sum, relic) => sum + weighed(relic, times(trek, relic)).hp, 0)

/** Who acts in the round ahead. Some may have a flash of insight as they do, and they use the better
 * skill at once. Only the battle tells. */
export function lineAhead({ seed, row, past, order, sparks }: Trek): Skill[] {
  const random = draw(seed, 5 + row, past.length)
  let left = INSIGHTS - sparks
  return order.map((id) => {
    const unit = getUnit(id)
    // Everyone draws, so that nobody's luck depends on what others already know.
    if (random() >= INSIGHT || left <= 0 || isGrown(id)) return unit
    left--
    return { ...unit, becomes: getUnit(grownId(id)) }
  })
}

/** Who had a flash of insight in the round just fought. Whoever did not get to act did not. */
export function inspired({ past, order }: Trek, { log }: Pick<Result, 'log'>) {
  return log
    .slice(past.flat().length)
    .filter(({ events }) => events.some(({ type }) => type === 'spark'))
    .map(({ slot }) => order[slot])
}

/** They stay that much better until the run ends. */
export const learn = (trek: Trek, ids: string[]): Trek => ({
  ...trek,
  party: inspire(trek.party, ids),
  order: inspire(trek.order, ids),
  sparks: trek.sparks + ids.length
})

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
    ? { ...trek, row: trek.row + 1, hurt: hurt - healing(trek, hp), past: [], sparks: 0 }
    : { ...trek, hurt, past: [], sparks: 0 }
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
    const { seed, row, path } = stored
    const party = strings(stored.party).filter(isUnit)
    const relics = strings(stored.relics).filter(isRelic)
    const inParty = (value: unknown) => strings(value).filter((id) => party.includes(id))
    const order = inParty(stored.order)
    if (![seed, row].every(Number.isSafeInteger) || row < 0) return
    if (!onTheMap(seed, path) || path.length < row || path.length > row + 1) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    const trek: Trek = { ...newTrek(seed), row, path, party, order: line, relics }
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
    // Who has had a flash of insight since was still as before in the rounds until then.
    const roots = new Set(party.map(rootOf))
    const wasHere = (value: unknown) =>
      strings(value).filter((id) => isUnit(id) && roots.has(rootOf(id)))
    const past = Array.isArray(stored.past) ? stored.past.map(wasHere) : []
    if (!stillFighting(trek, past)) return trek
    const sparks = Number.isSafeInteger(stored.sparks) ? Math.max(0, stored.sparks) : 0
    return { ...trek, past, sparks }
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
