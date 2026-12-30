import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import {
  type Battle,
  type Past,
  type Result,
  type Skill,
  simulate
} from '../src/lib/buff-de-buff/engine.ts'
import {
  aspirants,
  BATTLES,
  borrowedFoe,
  FOUNDERS,
  headFor,
  LINE,
  maxHp,
  muster,
  newTrek,
  openLanes,
  packs,
  RECRUITS,
  REST,
  recruit,
  recruits,
  relicOffers,
  rewardAhead,
  settle,
  type Trek,
  takeRelic,
  trekStage,
  trekStep
} from '../src/lib/buff-de-buff/trek.ts'
import { randomFrom, shuffled, skills } from './buff-de-buff-lab.ts'

// npm run buff-de-buff:trek -- [--fit]
// Play whole runs of 出撃 with three imaginary players and report how far each gets.
// --fit prints the HP that beats the middle player as often as planned, to paste into trek.ts.

/** `looks` is how many orders someone weighs before each round. It is a stand-in for thought:
 * a person looks at fewer, but not at random. */
const players = [
  { name: 'せっかち', looks: 3, drafts: 0 },
  { name: 'ふつう', looks: 15, drafts: 4 },
  { name: 'じっくり', looks: 60, drafts: 12 }
]
type Player = (typeof players)[number]
/** What an ally is worth to them, as a share of the most HP. */
const ALLY = 0.35
/** How often the middle player should win with this much HP left, from the first battle to the last. */
const SPARED = 3 / 4
const firstTry = (battle: number) => 0.7 - (0.38 * battle) / (BATTLES - 1)

/** The mode has no limit, but whoever takes this many rounds has lost. */
const HORIZON = 30
/** How many a battle should take at most. --fit looks no further: with enough time to defend and
 * heal, some parties outlast any HP. */
const PACE = 3
const battleAhead = (trek: Trek, rounds = HORIZON): Battle => ({
  ...trekStage(trek).battle,
  rounds
})

/** A win with the most HP left, or else the most harm done. */
const worth = ({ won, hp, progress }: Result) => (won ? 1 + hp : progress)

/** The best of some orders for the next round, as if it were kept to the end. */
function plan(battle: Battle, lines: Skill[][], past: Past = []) {
  let best = { line: lines[0], result: simulate(battle, lines[0], false, past) }
  for (const line of lines.slice(1)) {
    const result = simulate(battle, line, false, past)
    if (worth(result) > worth(best.result)) best = { line, result }
  }
  return best
}

/** Round by round, looking again before each. Whoever has a plan that works out stays with it. */
function fight(battle: Battle, look: () => Skill[][]) {
  const past: Skill[][] = []
  for (;;) {
    const kept = past.slice(-1)
    const { line, result } = plan(battle, [...kept, ...look()], past)
    past.push(line)
    if (result.turns <= past.flat().length) return { result, rounds: past.length }
  }
}

const orders = (party: string[], looks: number, random: () => number) =>
  Array.from({ length: looks }, () => skills(shuffled(party, Math.min(LINE, party.length), random)))

/** What there is to show for the battle on each way that is open. */
const prospects = (trek: Trek, look: () => Skill[][]) =>
  openLanes(trek).map((lane) => {
    const there = headFor(trek, lane)
    const { won, hp, progress } = plan(battleAhead(there), look()).result
    if (!won) return progress - 1
    const left = hp / maxHp(trek)
    const reward = rewardAhead(there)
    return reward === 'rest' ? Math.min(1, left + REST) : left + (reward ? ALLY : 0)
  })

function choose(trek: Trek, { drafts }: Player, random: () => number) {
  const lanes = openLanes(trek)
  if (!drafts || lanes.length < 2) return headFor(trek, lanes[Math.floor(random() * lanes.length)])
  const values = prospects(trek, () => orders(trek.party, drafts, random))
  return headFor(trek, lanes[values.indexOf(Math.max(...values))])
}

/** The party with the best way on. The way is chosen after it, so one of them is enough. */
function favorite(parties: Trek[], look: (party: string[]) => Skill[][]) {
  const values = parties.map((there) => Math.max(...prospects(there, () => look(there.party))))
  return parties[values.indexOf(Math.max(...values))]
}

/** On how many other maps they imagine their first battle. */
const GUESSES = 4

/** Out of some parties put together at random. Nothing is shown of the way yet, so they look for
 * whoever would do well anywhere. */
function found(trek: Trek, { drafts }: Player, random: () => number) {
  const pool = aspirants(trek)
  const parties = Array.from({ length: Math.max(1, 5 * drafts) }, () =>
    muster(trek, shuffled(pool, FOUNDERS, random))
  )
  if (!drafts) return parties[0]
  const maps = Array.from({ length: GUESSES }, () => Math.floor(random() * 2 ** 32))
  const values = parties.map((there) =>
    maps.reduce((sum, seed) => {
      const ways = prospects({ ...there, seed }, () => [skills(there.party)])
      return sum + Math.max(...ways)
    }, 0)
  )
  return parties[values.indexOf(Math.max(...values))]
}

function draft(trek: Trek, { drafts }: Player, random: () => number) {
  // The first of equals is taken, and they are listed by role. In that order it would be a blade.
  const offers = shuffled(recruits(trek), RECRUITS, random)
  if (!drafts) return recruit(trek, offers[Math.floor(random() * offers.length)])
  return favorite(
    offers.map((id) => recruit(trek, id)),
    (party) => orders(party, drafts, random)
  )
}

function prepare(start: Trek, player: Player, random: () => number) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'route') trek = choose(trek, player, random)
    else if (step === 'muster') trek = found(trek, player, random)
    else if (step === 'recruit') trek = draft(trek, player, random)
    else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[Math.floor(random() * 3)])
    else return trek
  }
}

function play(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const rounds: number[] = []
  /** The share of the HP left when each battle began. */
  const fit: number[] = []
  let rests = 0
  let trek = newTrek(seed)
  for (;;) {
    trek = prepare(trek, player, random)
    if (trekStep(trek) !== 'fight') return { won: trek.won, rounds, fit, rests }
    fit.push(1 - trek.hurt / maxHp(trek))
    const fought = fight(battleAhead(trek), () => orders(trek.party, player.looks, random))
    if (fought.result.won) {
      rounds.push(fought.rounds)
      if (rewardAhead(trek) === 'rest') rests++
    }
    trek = settle(trek, fought.result)
  }
}

/** The most HP a player could still have beaten without losing much, by enemy, in the first and
 * the last battle it is in. */
function limits(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const found: Record<string, number[]> = {}
  let trek = newTrek(seed)
  for (let at = 0; at < BATTLES; at++) {
    trek = prepare(trek, player, random)
    const battle = battleAhead(trek, PACE)
    const looks = Array.from({ length: PACE }, () => orders(trek.party, player.looks, random))
    for (const { from, to, foes } of packs) {
      if (at !== from && at !== to) continue
      for (const id of Object.keys(foes)) {
        let low = 0
        for (let step = 1024; step >= 4; step /= 2) {
          const { forms } = borrowedFoe(id, at, low + step)
          let round = 0
          const { won, hp } = fight({ ...battle, forms }, () => looks[round++]).result
          if (won && hp >= SPARED * battle.hp) low += step
        }
        found[id] = [...(found[id] ?? []), low]
      }
    }
    trek = settle(trek, { won: true, hp: battle.hp })
  }
  return found
}

const fit = process.argv.includes('--fit')

async function report() {
  const lanes = Math.min(availableParallelism(), 4)
  const parts = await Promise.all(
    Array.from(
      { length: lanes },
      (_, lane) =>
        new Promise<any>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { lane, fit },
            argv: process.argv.slice(2)
          })
          worker.once('message', resolve).once('error', reject)
        })
    )
  )
  if (fit) {
    const found: Record<string, number[]>[] = parts.flat()
    for (const { from, to, foes } of packs) {
      const line = Object.keys(foes).map((id) => {
        const hp = [from, to].map((battle, end) => {
          const sorted = found.map((run) => run[id][end] ?? run[id][0]).sort((a, b) => a - b)
          return sorted[Math.floor(sorted.length * (1 - firstTry(battle)))]
        })
        return `'${id}': [${hp.join(', ')}]`
      })
      console.log(`${from + 1}〜${to + 1}戦目  { ${line.join(', ')} }`)
    }
    return
  }
  for (const [i, { name }] of players.entries()) {
    const runs: ReturnType<typeof play>[] = parts.flatMap((part: any) => part[i])
    const cleared = runs.filter(({ won }) => won === BATTLES).length / runs.length
    const per = (tell: (battle: number) => string) =>
      Array.from({ length: BATTLES }, (_, battle) => `${battle + 1}戦目${tell(battle)}`).join(' ')
    const mean = (values: number[]) =>
      values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
    const fell = per((battle) =>
      ((100 * runs.filter(({ won }) => won === battle).length) / runs.length).toFixed(0)
    )
    const fit = per((battle) =>
      (100 * mean(runs.flatMap(({ fit }) => fit[battle] ?? []))).toFixed(0)
    )
    const rests = mean(runs.filter(({ won }) => won === BATTLES).map(({ rests }) => rests))
    console.log(
      `${name}  達成${(100 * cleared).toFixed(0)}%（回復${rests.toFixed(1)}回）  負けた割合%　${fell}`
    )
    console.log(`  開戦時に残っているHPの平均%　${fit}`)
    const lengths = per((battle) => {
      const here = runs.flatMap(({ rounds }) => rounds[battle] ?? [])
      const share = (from: number, to = from) =>
        (
          (100 * here.filter((n) => from <= n && n <= to).length) /
          Math.max(1, here.length)
        ).toFixed(0)
      return [share(1), share(2), share(3), share(4, 7), share(8, HORIZON)].join('/')
    })
    console.log(`  勝つまでの周（1/2/3/4〜7/8周以上の%）　${lengths}`)
  }
}

if (isMainThread) await report()
else {
  const { lane } = workerData as { lane: number }
  const seeds = (count: number) => Array.from({ length: count }, (_, i) => (lane + 1) * 10_000 + i)
  parentPort?.postMessage(
    fit
      ? seeds(40).map((seed) => limits(seed, players[1]))
      : players.map((player) => seeds(75).map((seed) => play(seed, player)))
  )
}
