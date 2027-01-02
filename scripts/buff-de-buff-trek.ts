import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import {
  type Battle,
  type Nature,
  type Past,
  type Result,
  simulate
} from '../src/lib/buff-de-buff/engine.ts'
import { isGrown, rootOf } from '../src/lib/buff-de-buff/growth.ts'
import { getRelic, relics, suits } from '../src/lib/buff-de-buff/relics.ts'
import {
  ACTS,
  actOf,
  aspirants,
  battleAgainst,
  bossRow,
  headFor,
  hold,
  inspired,
  isAtWork,
  isUseful,
  LEGS,
  LINE,
  learn,
  lineAhead,
  maxHp,
  muster,
  newTrek,
  openLanes,
  ROWS,
  recruit,
  recruits,
  relicOffers,
  relicsOf,
  restHere,
  type Spot,
  settle,
  spotOf,
  type Trek,
  takeRelic,
  trekMap,
  trekStage,
  trekStep
} from '../src/lib/buff-de-buff/trek.ts'
import {
  BOSS_ROWS,
  type Borrowed,
  borrowedFoe,
  bosses,
  burden,
  packs,
  type Rank,
  weaknessOf
} from '../src/lib/buff-de-buff/trek-foes.ts'
import { getUnit, type Role, roles, type Unit } from '../src/lib/buff-de-buff/units.ts'
import { randomFrom, shuffled } from './buff-de-buff-lab.ts'

// npm run buff-de-buff:trek --
//   [--elites | --ways | --paths | --roles | --fit | --relics | --first=blanket,cup] [--times=4]
// Play whole runs of 出撃 with three imaginary players and report how far each gets.
// --elites has the middle player shun the strongest, weigh them up or go after all of them.
// --ways has the middle and the last player stay clear of every fight they can, or look for all of
// them, to see that it takes fights to get through the last act.
// --paths has the middle player leave the way to chance, look at the next spots only, or look further
// ahead, to see that the map rewards who does.
// --roles has the middle player choose the last to set out among those of each role, to see that no
// choice is much better or worse than the others.
// --fit prints the HP that beats the middle player as often as planned, to paste into trek-foes.ts.
// --relics tells what each relic is worth to the middle player in one battle.
// --first tells how many of their runs succeed with each of these as the first relic. It takes longer,
// but nothing else shows the worth of what is for the map rather than for a battle.
// --times=4 plays four times as many runs: twice as sure, and four times as long.

/** `looks` is how many orders someone weighs before each round. It is a stand-in for thought:
 * a person looks at fewer, but not at random. `nerve` is what draws them to the strongest, whatever
 * shape they are in. Without it they weigh them up. `role` is that of the last to set out. `way` is
 * for those who plan the whole act by how many fights there are in it. */
type Player = {
  name: string
  looks: number
  drafts: number
  nerve?: number
  role?: Role
  way?: 'peace' | 'war'
  /** How many rows ahead they look at on the map. With none, chance leads the way. */
  sight?: number
}
const players: Player[] = [
  { name: 'せっかち', looks: 3, drafts: 0 },
  { name: 'ふつう', looks: 15, drafts: 4 },
  { name: 'じっくり', looks: 60, drafts: 8 }
]
const [, middle, careful] = players
const daring: Player[] = [
  { ...middle, name: '強敵を避ける', nerve: -1 },
  { ...middle, name: '様子を見る' },
  { ...middle, name: '強敵に挑む', nerve: 1 }
]
const ways = [middle, careful].flatMap((player): Player[] => [
  { ...player, name: `${player.name}・戦闘を避ける`, way: 'peace' },
  { ...player, name: `${player.name}・様子を見る` },
  { ...player, name: `${player.name}・戦闘を選ぶ`, way: 'war' }
])
const paths: Player[] = [
  { ...middle, name: '道を見ない', sight: 0 },
  { ...middle, name: '次のマスだけを見る', way: 'war', sight: 1 },
  { ...middle, name: '章の終わりまで見る', way: 'war' }
]
const settled = (Object.keys(roles) as Role[]).map(
  (role): Player => ({ ...middle, name: `${roles[role].name}を選ぶ`, role })
)

/** The mode has no limit, but whoever takes this many rounds has lost. */
const HORIZON = 30
const share = (n: number, of: number) => n / Math.max(1, of)
const mean = (values: number[]) =>
  share(
    values.reduce((sum, value) => sum + value, 0),
    values.length
  )

/** A win with the most HP left, or else the most harm done. */
const worth = ({ won, hp, progress }: Result) => (won ? 1 + hp : progress)

/** The best of some orders for the next round, as if it were kept to the end. */
function plan(battle: Battle, lines: Unit[][], past: Past = []) {
  let best = { line: lines[0], result: simulate(battle, lines[0], false, past) }
  for (const line of lines.slice(1)) {
    const result = simulate(battle, line, false, past)
    if (worth(result) > worth(best.result)) best = { line, result }
  }
  return best
}

/** Round by round, looking again before each. Whoever has a plan that works out stays with it. Nobody
 * has a flash of insight here, as it is only to try things out. */
function fight(battle: Battle, look: () => Unit[][], first: Unit[][] = []) {
  const past: Unit[][] = []
  for (;;) {
    const kept = past.length ? past.slice(-1) : first
    const { line, result } = plan(battle, [...kept, ...look()], past)
    past.push(line)
    if (result.turns <= past.flat().length) return { result, line, rounds: past.length }
  }
}

const orders = (party: string[], looks: number, random: () => number) =>
  Array.from({ length: looks }, () =>
    shuffled(party, Math.min(LINE, party.length), random).map(getUnit)
  )

/** The battle ahead, as it is fought on the screen: every round can turn out other than planned. */
function battleOn(start: Trek, { looks }: Player, random: () => number) {
  const { battle } = trekStage(start)
  const planned = { ...battle, rounds: HORIZON }
  let trek = start
  for (;;) {
    const past = trek.past.map((line) => line.map(getUnit))
    const kept = (past.at(-1) ?? trek.order.map(getUnit)).map(({ id }) => better(trek, id))
    const { line } = plan(planned, [kept, ...orders(trek.party, looks, random)], past)
    trek = { ...trek, order: line.map(({ id }) => id) }
    const result = simulate(battle, lineAhead(trek), true, past)
    trek = learn(trek, inspired(trek, result))
    const rounds = trek.past.length + 1
    if (result.end !== 'paused') return { trek, result, rounds }
    if (rounds === HORIZON) return { trek, result: { ...result, hp: 0 }, rounds }
    trek = hold(trek)
  }
}
/** The same one, as they are by now. */
const better = ({ party }: Trek, id: string) =>
  getUnit(party.find((one) => rootOf(one) === rootOf(id)) ?? id)
const roll = (random: () => number) => Math.floor(random() * 2 ** 32)

/** Someone who might wait in this row. They only know it from other runs. */
function rumour(row: number, random: () => number, rank: Rank = 'fight'): Borrowed {
  const foe = trekMap(roll(random))[row].flatMap(({ foe }) => foe ?? [])[0]
  return borrowedFoe(foe, row, rank)
}

/** Someone who might be the boss at the end of an act. The map tells what the boss is weak to. */
function suspect({ seed }: Trek, end: number, random: () => number): Borrowed {
  const [{ foe = '' }] = trekMap(seed)[end]
  const alike = Object.keys(bosses).filter((id) => weaknessOf(id) === weaknessOf(foe))
  return borrowedFoe(shuffled(alike, 1, random)[0], end, 'boss')
}

/** On how many they try out a party or a relic, beside one who might be the next boss. */
const GUESSES = 3
/** Everyone is tried out on the same enemies, with the HP the party will have by then. */
function favorite(parties: Trek[], { drafts }: Player, random: () => number) {
  const { row } = parties[0]
  const end = bossRow(actOf(row))
  const tests = Array.from({ length: GUESSES }, () => {
    const near = Math.min(end - 1, row + Math.floor(random() * 3))
    return { at: near, forms: rumour(near, random).forms }
  })
  tests.push({ at: end, forms: suspect(parties[0], end, random).forms })
  const values = parties.map((there) =>
    tests.reduce((sum, { at, forms }) => {
      const battle = { ...battleAgainst(there, forms, at), rounds: HORIZON, hurt: 0 }
      const { won, hp, progress } = plan(battle, orders(there.party, drafts, random)).result
      return sum + (won ? hp / battle.hp : progress - 1)
    }, 0)
  )
  return parties[values.indexOf(Math.max(...values))]
}

/** What a spot looks like from afar, in shares of the most HP. */
function appeal(spot: Spot, trek: Trek, nerve: number) {
  const lost = trek.hurt / maxHp(trek)
  if (spot.kind === 'rest') return restHere(trek) / maxHp(trek)
  if (spot.kind === 'scout') return trek.party.length < LINE ? 0.3 : 0.05
  if (spot.kind === 'boss') return 0
  const [weakness] = borrowedWeakness(spot)
  const ready = trek.party.length < 5 ? 0 : 0.12
  const suited = suits({ id: '', name: '', needs: weakness }, trek.party, relicsOf(trek)) ? 0.05 : 0
  if (spot.kind === 'elite') return nerve + suited
  return ready + suited - (lost > 0.5 ? 0.2 : 0)
}
const borrowedWeakness = ({ foe }: Spot) =>
  borrowedFoe(foe ?? '', 0, 'fight', 1).forms[0].weak as [Nature]

/** How many rows of the map most of them look at. */
const SIGHT = 4

/** They look down the way for some rows, less and less closely. */
function outlook(trek: Trek, row: number, lane: number, nerve: number, left: number): number {
  const spot = trekMap(trek.seed)[row][lane]
  const next = left > 1 && spot.kind !== 'boss' ? spot.exits : []
  const after = Math.max(0, ...next.map((exit) => outlook(trek, row + 1, exit, nerve, left - 1)))
  return appeal(spot, trek, nerve) + 0.7 * after
}

/** As few fights as there can be before the next boss, or as many. Even who looks for them goes after
 * the strongest only when ready. What they get elsewhere just settles a tie. */
function tour(
  trek: Trek,
  row: number,
  lane: number,
  way: 'peace' | 'war',
  ready: boolean,
  left: number
): number {
  const { kind, exits } = trekMap(trek.seed)[row][lane]
  if (!left || kind === 'boss') return 0
  const worths = {
    peace: { fight: -1, elite: -2 },
    war: { fight: 1, elite: ready ? 1.3 : 0.3 }
  }[way]
  const others = { rest: 0.3 * (trek.hurt / maxHp(trek)), scout: 0.15 }
  const after = Math.max(...exits.map((exit) => tour(trek, row + 1, exit, way, ready, left - 1)))
  return { ...worths, ...others }[kind] + after
}

/** Whether to go after the strongest: only if enough HP should be left after beating one. */
function dare(trek: Trek, { drafts }: Player, random: () => number) {
  const { row } = trek
  const left = Array.from({ length: GUESSES }, () => {
    const { forms } = rumour(row, random, 'elite')
    const battle = { ...battleAgainst(trek, forms, row), rounds: HORIZON }
    const { won, hp } = plan(battle, orders(trek.party, 2 * drafts, random)).result
    return won ? hp / battle.hp : 0
  })
  return mean(left) > ENOUGH ? 0.3 : -0.4
}
const ENOUGH = 0.45

function choose(trek: Trek, player: Player, random: () => number) {
  const lanes = openLanes(trek)
  const { way, sight = way ? LEGS : SIGHT } = player
  if (!player.drafts || !sight || lanes.length < 2)
    return headFor(trek, lanes[Math.floor(random() * lanes.length)])
  const nerve = player.nerve ?? (way === 'peace' ? -1 : dare(trek, player, random))
  const values = lanes.map((lane) =>
    way
      ? tour(trek, trek.row, lane, way, nerve > 0, sight)
      : outlook(trek, trek.row, lane, nerve, sight)
  )
  return headFor(trek, lanes[values.indexOf(Math.max(...values))])
}

/** The first of equals is taken, and they are listed by role. In that order it would be a blade. */
function welcome(
  asking: string[],
  join: (id: string) => Trek,
  player: Player,
  random: () => number
) {
  const parties = shuffled(asking, asking.length, random).map(join)
  return player.drafts ? favorite(parties, player, random) : parties[0]
}

function found(trek: Trek, player: Player, random: () => number) {
  const { role } = player
  const asking = aspirants(trek).filter((id) => !role || getUnit(id).role === role)
  return welcome(asking, (id) => muster(trek, id), player, random)
}

const draft = (trek: Trek, player: Player, random: () => number) =>
  welcome(recruits(trek), (id) => recruit(trek, id), player, random)

function pickUp(trek: Trek, player: Player, random: () => number, first?: string) {
  if (first && !trek.relics.length) return takeRelic(trek, getRelic(first))
  const offers = relicOffers(trek)
  const carried = shuffled(offers, offers.length, random).map((relic) => takeRelic(trek, relic))
  return player.drafts ? favorite(carried, player, random) : carried[0]
}

function prepare(start: Trek, player: Player, random: () => number, first?: string) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'route') trek = choose(trek, player, random)
    else if (step === 'muster') trek = found(trek, player, random)
    else if (step === 'recruit') trek = draft(trek, player, random)
    else if (step === 'relic') trek = pickUp(trek, player, random, first)
    else return trek
  }
}

/** One battle as it went. */
type Fought = {
  row: number
  elite: boolean
  rounds: number
  /** Shares of the most HP: what was left at the start, and what the battle cost. */
  fit: number
  cost: number
  won: boolean
  /** Whether the last order of the battle before would have won it at once, with little lost. */
  stale?: boolean
  /** How many had a flash of insight. */
  sparks: number
}
const LITTLE = 0.2

function play(seed: number, player: Player, first?: string) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const fought: Fought[] = []
  let trek = newTrek(seed)
  for (;;) {
    trek = prepare(trek, player, random, first)
    if (trekStep(trek) !== 'fight') {
      const { row, party, relics, path } = trek
      const rests = path.filter((lane, i) => trekMap(seed)[i][lane].kind === 'rest').length
      const grown = party.filter(isGrown).length
      return { row, fought, party: party.length, relics, rests, grown }
    }
    const battle = { ...trekStage(trek).battle, rounds: HORIZON }
    const before = battle.hp - trek.hurt
    const again = fought.length ? simulate(battle, trek.order.map(getUnit)) : undefined
    const stale = again?.won && before - again.hp <= LITTLE * battle.hp
    const { trek: after, result, rounds } = battleOn(trek, player, random)
    const cost = (before - result.hp) / battle.hp
    const { row } = trek
    const elite = spotOf(trek)?.kind === 'elite'
    const { won } = result
    const { sparks } = after
    fought.push({ row, elite, rounds, fit: before / battle.hp, cost, won, stale, sparks })
    trek = settle(after, result)
  }
}

/** Runs that never end, to try things out on parties as they are in the middle of one. */
function* stroll(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  let trek = newTrek(seed)
  for (;;) {
    trek = prepare({ ...trek, hurt: 0 }, player, random)
    if (trekStep(trek) !== 'fight') return
    yield { trek, random }
    // As many flashes of insight as in a battle that takes as long as it should.
    for (let round = 0; round < PACE; round++) {
      const line = lineAhead(trek)
      const ids = trek.order.filter((_, i) => line[i].becomes)
      trek = hold(learn(trek, ids))
    }
    trek = settle(trek, { won: true, hp: maxHp(trek) })
  }
}

/** How many rounds a battle should take at most. --fit looks no further: with enough time to defend
 * and heal, some parties outlast any HP. */
const PACE = 2
/** The most HP that the middle player could still have beaten without losing much, by enemy, in the
 * first and the last row it is in. */
const SPARED = 0.8

/** Every run tries out only some of the enemies, or it would take minutes. */
const SAMPLED = 0.3

type Limits = Record<string, [number[], number[]]>
function limits(seed: number, player: Player) {
  const found: Limits = {}
  const seen = new Set<string>()
  for (const { trek, random } of stroll(seed, player)) {
    const looks = Array.from({ length: PACE }, () => orders(trek.party, player.looks, random))
    function most(name: string, id: string, end: 0 | 1, row: number, boss: boolean) {
      // Not everyone passes a given row in a fight. The first one after it will do.
      if (trek.row < row || trek.row > row + 3 || seen.has(name + end)) return
      seen.add(name + end)
      if (random() > SAMPLED) return
      let low = 0
      // Far more than anyone beats, `burden` and all. Otherwise the last rows would stop at the top.
      for (let step = 2 ** 18; step >= 4; step /= 2) {
        const { forms } = borrowedFoe(id, row, boss ? 'boss' : 'fight', low + step)
        const battle = { ...battleAgainst(trek, forms, row), rounds: PACE }
        let round = 0
        const { won, hp } = fight(battle, () => looks[round++]).result
        if (won && hp >= SPARED * battle.hp) low += step
      }
      found[name] ??= [[], []]
      found[name][end].push(low / burden(row))
    }
    for (const { from, to, foes } of packs)
      for (const id of Object.keys(foes)) {
        most(id, id, 0, from, false)
        most(id, id, 1, to, false)
      }
    for (const id of Object.keys(bosses)) {
      most(`boss ${id}`, id, 0, BOSS_ROWS[0], true)
      most(`boss ${id}`, id, 1, BOSS_ROWS[1], true)
    }
  }
  return found
}

/** The share of the relics tried out at each battle, for the same reason. */
const PONDERED = 0.6
/** The shares of the most HP lost before a battle: some relics only help who is close to defeat. */
const WOUNDS = [0.2, 0.6]

/** What each relic adds on its own to parties on their way, in shares of the most HP, where it is at
 * work at all. A defeat costs all of it. For each of the wounds they may have. */
type Worths = Record<string, number[][]>
function values(seed: number, player: Player) {
  const found: Worths = {}
  for (const { trek, random } of stroll(seed, player)) {
    if (trek.relics.length % 3 !== 1) continue
    const wound = Math.floor(random() * WOUNDS.length)
    const hurt = Math.round(WOUNDS[wound] * maxHp(trek))
    const bare = { ...trek, relics: trek.relics.slice(0, -1), hurt }
    const { forms } = rumour(trek.row % LEGS === LEGS - 1 ? trek.row - 1 : trek.row, random)
    const look = Array.from({ length: HORIZON }, () => orders(trek.party, player.looks, random))
    function left(there: Trek) {
      const battle = { ...battleAgainst(there, forms, trek.row), rounds: HORIZON }
      let round = 0
      const { result, rounds } = fight(battle, () => look[round++])
      const quick = relicsOf(there).reduce((sum, { haste = 0 }) => sum + haste, 0)
      return result.won ? result.hp / battle.hp + (rounds === 1 ? quick : 0) : 0
    }
    const plain = left(bare)
    for (const relic of relics)
      if (
        random() < PONDERED &&
        !bare.relics.includes(relic.id) &&
        isUseful(bare, relic) &&
        isAtWork(bare, relic, trek.row)
      ) {
        found[relic.id] ??= WOUNDS.map(() => [])
        found[relic.id][wound].push(left(takeRelic(bare, relic)) - plain)
      }
  }
  return found
}

const mode = ['--elites', '--ways', '--paths', '--roles', '--fit', '--relics'].find((flag) =>
  process.argv.includes(flag)
)
const given = (flag: string) =>
  process.argv
    .find((arg) => arg.startsWith(`${flag}=`))
    ?.split(/[=,]/)
    .slice(1)
const firsts = given('--first')
const times = Number(given('--times')?.[0] ?? 1)
/** Who plays the runs. */
const casts: Record<string, Player[]> = {
  '--elites': daring,
  '--ways': ways,
  '--paths': paths,
  '--roles': settled
}
const cast = casts[mode ?? ''] ?? players

/** The same work on several threads, each with seeds of its own. */
async function inParallel<T>(): Promise<T[]> {
  const lanes = Math.min(availableParallelism(), 4)
  return Promise.all(
    Array.from(
      { length: lanes },
      (_, lane) =>
        new Promise<T>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { lane },
            argv: process.argv.slice(2)
          })
          worker.once('message', resolve).once('error', reject)
        })
    )
  )
}

const percent = (value: number) => (100 * value).toFixed(0)
/** One number for each act. */
const byAct = (tell: (act: number) => string) =>
  Array.from({ length: ACTS }, (_, act) => tell(act)).join(' ')

async function reportRuns() {
  const parts = await inParallel<ReturnType<typeof play>[][]>()
  for (const [i, { name }] of cast.entries()) {
    const runs = parts.flatMap((part) => part[i])
    const cleared = runs.filter(({ row }) => row === ROWS)
    const inAct = (act: number) =>
      runs.flatMap(({ fought }) => fought).filter(({ row }) => actOf(row) === act)
    const fell = byAct((act) => {
      const here = runs.filter(({ row }) => row < ROWS && actOf(row) === act)
      const boss = here.filter(({ row }) => row === bossRow(act))
      return `${percent(share(here.length, runs.length))}（ボス${percent(share(boss.length, runs.length))}）`
    })
    console.log(`${name}  達成${percent(share(cleared.length, runs.length))}%  倒れた割合% ${fell}`)
    const count = (tell: (run: (typeof runs)[number]) => number) =>
      mean(cleared.map(tell)).toFixed(1)
    console.log(
      `  達成した人の平均　戦闘${count(({ fought }) => fought.length)}（強敵${count(({ fought }) => fought.filter(({ elite }) => elite).length)}） 回復${count(({ rests }) => rests)} 仲間${count(({ party }) => party)} 形見${count(({ relics }) => relics.length)}`
    )
    const average = (tell: (one: Fought) => number) =>
      byAct((act) => percent(mean(inAct(act).map(tell))))
    console.log(
      `  章ごと%　開戦時のHP ${average(({ fit }) => fit)}｜1戦で失うHP ${average(({ cost }) => cost)}｜前の並びのままで楽に勝てる ${average(({ stale }) => Number(!!stale))}`
    )
    const bright = runs.flatMap(({ fought }) => fought).filter(({ sparks }) => sparks)
    console.log(
      `  ひらめき　達成した人の平均${count(({ grown }) => grown)}人｜ひらめいた戦闘のうち2人${percent(mean(bright.map(({ sparks }) => Number(sparks > 1))))}%`
    )
    const elites = (act: number) => inAct(act).filter(({ elite }) => elite)
    console.log(
      `  強敵　失うHP ${byAct((act) => percent(mean(elites(act).map(({ cost }) => cost))))}｜そこで倒れる ${byAct((act) => percent(mean(elites(act).map(({ won }) => Number(!won)))))}`
    )
    const lengths = byAct((act) => {
      const here = inAct(act).filter(({ won }) => won)
      const part = (from: number, to = from) =>
        percent(
          share(here.filter(({ rounds }) => from <= rounds && rounds <= to).length, here.length)
        )
      return [part(1), part(2), part(3), part(4, 7), part(8, HORIZON)].join('/')
    })
    console.log(`  勝つまでの周（1/2/3/4〜7/8周以上の%）　${lengths}`)
  }
}

/** How often the middle player should win at the first try without losing much. */
const PLANNED = { fight: 0.65, boss: 0.5 }
async function reportFit() {
  const found = (await inParallel<Limits[]>()).flat()
  const tell = (name: string, planned: number) => {
    const hp = ([0, 1] as const).map((end) => {
      const sorted = found.flatMap((run) => run[name]?.[end] ?? []).sort((a, b) => a - b)
      return Math.round(sorted[Math.floor(sorted.length * (1 - planned))])
    })
    return `'${name.split(' ').at(-1)}': [${hp.join(', ')}]`
  }
  for (const { from, to, foes } of packs) {
    const line = Object.keys(foes).map((id) => tell(id, PLANNED.fight))
    console.log(`${from + 1}〜${to + 1}段  { ${line.join(', ')} }`)
  }
  const line = Object.keys(bosses).map((id) => tell(`boss ${id}`, PLANNED.boss))
  console.log(`ボス  { ${line.join(', ')} }`)
}

async function reportRelics() {
  const found = (await inParallel<Worths[]>()).flat()
  const table = relics.map(({ id, name }) => {
    const all = WOUNDS.map((_, wound) => found.flatMap((run) => run[id]?.[wound] ?? []))
    return { name, id, worths: all.map(mean), often: all.flat().length }
  })
  console.log(`${WOUNDS.map((wound) => `${percent(wound)}%減`).join(' ')}`)
  for (const { name, id, worths, often } of table.sort((a, b) => mean(b.worths) - mean(a.worths)))
    console.log(
      `${worths.map((worth) => (100 * worth).toFixed(1).padStart(5)).join(' ')}  ${name}（${id}、${often}回）`
    )
}

async function reportFirsts(ids: string[]) {
  const parts = await inParallel<number[][]>()
  for (const [i, id] of ids.entries()) {
    const rows = parts.flatMap((part) => part[i])
    const cleared = rows.filter((row) => row === ROWS).length
    console.log(
      `${getRelic(id).name}（${id}）　達成${percent(share(cleared, rows.length))}%　平均${mean(rows).toFixed(1)}段`
    )
  }
}

if (isMainThread) {
  if (firsts) await reportFirsts(firsts)
  else if (mode === '--fit') await reportFit()
  else if (mode === '--relics') await reportRelics()
  else await reportRuns()
} else {
  const { lane } = workerData as { lane: number }
  const seeds = (count: number) =>
    Array.from({ length: count * times }, (_, i) => (lane + 1) * 10_000 + i)
  parentPort?.postMessage(
    firsts
      ? firsts.map((id) => seeds(100).map((seed) => play(seed, middle, id).row))
      : mode === '--fit'
        ? seeds(45).map((seed) => limits(seed, middle))
        : mode === '--relics'
          ? seeds(40).map((seed) => values(seed, middle))
          : cast.map((player) => seeds(50).map((seed) => play(seed, player)))
  )
}
