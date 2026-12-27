import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import type { Battle } from '../src/lib/buff-de-buff/engine.ts'
import {
  BATTLES,
  borrowedFoe,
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
import { randomFrom, score, shuffled, skills } from './buff-de-buff-lab.ts'

// npm run buff-de-buff:trek -- [--fit]
// Play whole runs of 遠征 with three imaginary players and report how far each gets.
// --fit prints the HP that beats the middle player as often as planned, to paste into trek.ts.

/** `looks` is how many orders someone weighs before pressing Fight. It is a stand-in for thought:
 * a person looks at fewer, but not at random. */
const players = [
  { name: 'せっかち', looks: 3, drafts: 0 },
  { name: 'ふつう', looks: 15, drafts: 4 },
  { name: 'じっくり', looks: 60, drafts: 12 }
]
type Player = (typeof players)[number]
/** How often the middle player should win at the first try, from the first battle to the last. */
const firstTry = (battle: number) => 0.9 - (0.55 * battle) / (BATTLES - 1)

const dummy: Battle = {
  hp: 60,
  rounds: 1,
  forms: [{ name: '的', art: 'slime', hp: 100_000, acts: [] }]
}

function draft(trek: Trek, { drafts }: Player, random: () => number) {
  const offers = recruits(trek)
  let pick = offers[Math.floor(random() * offers.length)]
  let top = 0
  for (const id of drafts ? offers : []) {
    const party = [...trek.party, id]
    for (let i = 0; i < drafts; i++) {
      const line = shuffled(party, Math.min(10, party.length), random)
      const value = score(dummy, skills(line))
      if (value > top) {
        top = value
        pick = id
      }
    }
  }
  return recruit(trek, pick)
}

function prepare(start: Trek, player: Player, random: () => number) {
  let trek = start
  for (;;) {
    const step = trekStep(trek)
    if (step === 'recruit') trek = draft(trek, player, random)
    else if (step === 'relic') trek = takeRelic(trek, relicOffers(trek)[Math.floor(random() * 3)])
    else return trek
  }
}

function play(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const losses = Array<number>(BATTLES).fill(0)
  let trek = newTrek(seed)
  for (;;) {
    trek = prepare(trek, player, random)
    if (trekStep(trek) !== 'fight') return { won: trek.won, losses }
    const { battle, pool, pick } = trekStage(trek)
    let victory = false
    for (let i = 0; i < player.looks && !victory; i++)
      victory = score(battle, skills(shuffled(pool, pick, random))) > 1
    if (!victory) losses[trek.won]++
    trek = settle(trek, victory)
  }
}

/** The most HP a player could still have beaten, by enemy, in the first and last battle it is in. */
function limits(seed: number, player: Player) {
  const random = randomFrom(seed ^ 0x5bd1e995)
  const found: Record<string, number[]> = {}
  let trek = newTrek(seed)
  for (let at = 0; at < BATTLES; at++) {
    trek = prepare(trek, player, random)
    const { battle, pool, pick } = trekStage(trek)
    const lines = Array.from({ length: player.looks }, () => skills(shuffled(pool, pick, random)))
    for (const { from, to, foes } of packs) {
      if (at !== from && at !== to) continue
      for (const id of Object.keys(foes)) {
        let low = 0
        for (let step = 256; step >= 4; step /= 2) {
          const { forms } = borrowedFoe(id, at, low + step)
          if (lines.some((line) => score({ ...battle, forms }, line) > 1)) low += step
        }
        found[id] = [...(found[id] ?? []), low]
      }
    }
    trek = settle(trek, true)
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
  }
}

if (isMainThread) await report()
else {
  const { lane } = workerData as { lane: number }
  const seeds = (count: number) => Array.from({ length: count }, (_, i) => (lane + 1) * 10_000 + i)
  parentPort?.postMessage(
    fit
      ? seeds(60).map((seed) => limits(seed, players[1]))
      : players.map((player) => seeds(75).map((seed) => play(seed, player)))
  )
}
