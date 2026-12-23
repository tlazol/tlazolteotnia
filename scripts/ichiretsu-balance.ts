import { readFile, writeFile } from 'node:fs/promises'
import { attacks, simulate } from '../src/lib/ichiretsu/engine.ts'
import { type Stage, stages } from '../src/lib/ichiretsu/stages.ts'
import { getUnit } from '../src/lib/ichiretsu/units.ts'
import {
  anneal,
  climberTries,
  median,
  permutations,
  randomFrom,
  score,
  shuffled,
  skills
} from './ichiretsu-lab.ts'

// npm run ichiretsu -- [stage ids…] [--write]
// Reports how hard each stage is. With --write, also saves the shortest line found:
// the game shows its length, and the tests replay it.

const solutionsFile = 'tests/fixtures/ichiretsu-solutions.json'
const bestFile = 'src/lib/ichiretsu/best-turns.json'
const args = process.argv.slice(2)
const wanted = args.filter((arg) => !arg.startsWith('--'))

/** What a player tries first: every set-up, then every attack. */
function naiveWins(stage: Stage, random: () => number) {
  let wins = 0
  const runs = 2000
  for (let i = 0; i < runs; i++) {
    const order = shuffled(stage.pool, stage.pick, random)
    const line = [
      ...order.filter((id) => !attacks(getUnit(id).ops)),
      ...order.filter((id) => attacks(getUnit(id).ops))
    ]
    if (score(stage.battle, skills(line)) > 1) wins++
  }
  return wins / runs
}

function study(stage: Stage) {
  const random = randomFrom(11)
  let best: string[] = stage.first
  let top = 0
  let share: number
  if (stage.pool.length === stage.pick) {
    let wins = 0
    let count = 0
    permutations(stage.pool, (order) => {
      const value = score(stage.battle, skills(order))
      count++
      if (value > 1) wins++
      if (value > top) {
        top = value
        best = [...order]
      }
    })
    share = wins / count
  } else {
    const runs = stage.pick < 10 ? 12 : 16
    for (let i = 0; i < runs; i++) {
      const steps = stage.pick < 10 ? 12_000 : stage.pick < 16 ? 40_000 : 90_000
      const found = anneal(stage.battle, stage.pool, stage.pick, steps, random)
      if (found.score > top) {
        top = found.score
        best = found.order
      }
    }
    let wins = 0
    for (let i = 0; i < 40_000; i++)
      if (score(stage.battle, skills(shuffled(stage.pool, stage.pick, random))) > 1) wins++
    share = wins / 40_000
  }
  const result = simulate(stage.battle, skills(best))
  const tries = median(
    Array.from({ length: stage.pick < 10 ? 25 : 7 }, () => climberTries(stage, 10_000, random))
  )
  console.log(
    [
      stage.id,
      stage.name.padEnd(9, '　'),
      result.won ? `最短${result.turns}/${stage.pick * stage.battle.rounds}ターン` : '解なし',
      `でたらめ${(share * 100).toFixed(2)}%`,
      `素朴${(naiveWins(stage, random) * 100).toFixed(1)}%`,
      `試行${tries >= 10_000 ? '10000+' : tries}`,
      score(stage.battle, skills(stage.first)) > 1 ? '最初の列で勝ってしまう' : '',
      best.map((id) => getUnit(id).name).join('→')
    ].join('  ')
  )
  return { won: result.won, order: best, turns: result.turns }
}

const solutions: Record<string, string[]> = JSON.parse(
  await readFile(solutionsFile, 'utf8').catch(() => '{}')
)
for (const stage of stages) {
  if (wanted.length && !wanted.includes(stage.id)) continue
  const { won, order, turns } = study(stage)
  const old = solutions[stage.id]
  const before = old && simulate(stage.battle, skills(old))
  if (won && !(before?.won && before.turns <= turns)) solutions[stage.id] = order
}
if (args.includes('--write')) {
  const ids = stages.map((stage) => stage.id).filter((id) => solutions[id])
  await writeFile(
    solutionsFile,
    `${JSON.stringify(Object.fromEntries(ids.map((id) => [id, solutions[id]])), null, 2)}\n`
  )
  const turns = ids.map((id) => {
    const stage = stages.find((item) => item.id === id)
    return [id, stage ? simulate(stage.battle, skills(solutions[id])).turns : 0]
  })
  await writeFile(bestFile, `${JSON.stringify(Object.fromEntries(turns), null, 2)}\n`)
}
