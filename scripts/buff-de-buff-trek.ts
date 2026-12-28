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
  LINE,
  muster,
  newTrek,
  packs,
  recruit,
  recruits,
  relicOffers,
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
/** How often the middle player should win with this much HP left, from the first battle to the last. */
const SPARED = 0.5
const firstTry = (battle: number) => 0.7 - (0.38 * battle) / (BATTLES - 1)

/** The mode has no limit, but whoever takes this many rounds has lost. */
const HORIZON = 30
/** How many a battle should take at most. --fit looks no further: with enough time to dodge and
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

/** The five who do best against the first enemy, with as much thought as for each one who joins. */
function found(trek: Trek, { drafts }: Player, random: () => number) {
  const pool = aspirants(trek)
  const parties = Array.from({ length: Math.max(1, 5 * drafts) }, () =>
    shuffled(pool, FOUNDERS, random)
  )
  const battle = battleAhead(trek)
  const values = parties.map((party) => worth(simulate(battle, skills(party))))
  return muster(trek, parties[values.indexOf(Math.max(...values))])
}

/** Picks whoever does best against the enemy ahead. */
function draft(trek: Trek, { drafts }: Player, random: () => number) {
  const offers = recruits(trek)
  if (!drafts) return recruit(trek, offers[Math.floor(random() * offers.length)])
  const battle = battleAhead(trek)
  const values = offers.map((id) =>
    worth(plan(battle, orders([...trek.party, id], drafts, random)).result)
  )
  return recruit(trek, offers[values.indexOf(Math.max(...values))])
}

function prepare(start: Trek, player: Player, random: () => number) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'muster') trek = found(trek, player, random)
    else if (step === 'recruit') trek = draft(trek, player, random)
    else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[Math.floor(random() * 3)])
    else return trek
  }
}

function play(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const losses = Array<number>(BATTLES).fill(0)
  const rounds: number[] = []
  let trek = newTrek(seed)
  for (;;) {
    trek = prepare(trek, player, random)
    if (trekStep(trek) !== 'fight') return { won: trek.won, losses, rounds }
    const battle = battleAhead(trek)
    const fought = fight(battle, () => orders(trek.party, player.looks, random))
    const { result } = fought
    if (result.won) rounds[trek.won] = fought.rounds
    else losses[trek.won]++
    trek = settle(trek, result)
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
    const reached = Array.from({ length: BATTLES }, (_, battle) => {
      const here = runs.filter(({ won, losses }) => won > battle || losses[battle])
      const lost = here.reduce((sum, { losses }) => sum + losses[battle], 0)
      return `${battle + 1}戦目${((100 * here.length) / runs.length).toFixed(0)}%（平均${(lost / Math.max(1, here.length)).toFixed(1)}敗）`
    })
    console.log(`${name}  達成${(100 * cleared).toFixed(0)}%  到達　${reached.join(' ')}`)
    const lengths = Array.from({ length: BATTLES }, (_, battle) => {
      const here = runs.flatMap(({ rounds }) => rounds[battle] ?? [])
      const share = (from: number, to = from) =>
        (
          (100 * here.filter((n) => from <= n && n <= to).length) /
          Math.max(1, here.length)
        ).toFixed(0)
      return `${battle + 1}戦目${[share(1), share(2), share(3), share(4, 7), share(8, HORIZON)].join('/')}`
    })
    console.log(`  勝つまでの周（1/2/3/4〜7/8周以上の%）　${lengths.join(' ')}`)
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
