import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { attacks, simulate } from '../src/lib/buff-de-buff/engine.ts'
import { type Stage, stages } from '../src/lib/buff-de-buff/stages.ts'
import { getUnit } from '../src/lib/buff-de-buff/units.ts'
import {
  anneal,
  climberTries,
  median,
  permutations,
  randomFrom,
  score,
  shuffled,
  skills
} from './buff-de-buff-lab.ts'
import { checkLesson } from './buff-de-buff-lessons.ts'
import { firstMoves, winningStrategies } from './buff-de-buff-strategies.ts'

// npm run buff-de-buff -- [stage ids…] [--write]
// Report difficulty and verify a winning example of the stage's lesson.
// --write saves the shortest line found only if every requested stage passes.

const solutionsFile = 'tests/fixtures/buff-de-buff-solutions.json'
const bestFile = 'src/lib/buff-de-buff/best-turns.json'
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

function study(stage: Stage, old?: string[]) {
  const random = randomFrom(11)
  const examples: string[][] = []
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
      if (found.score > 1) examples.push(found.order)
      if (found.score > top) {
        top = found.score
        best = found.order
      }
    }
    let wins = 0
    for (let i = 0; i < 40_000; i++) {
      const order = shuffled(stage.pool, stage.pick, random)
      if (score(stage.battle, skills(order)) > 1) {
        wins++
        examples.push(order)
      }
    }
    share = wins / 40_000
  }
  // A previously discovered line can beat this run's heuristic search. Recheck both
  // its legality and its result after any changes to the roster or battle.
  if (
    old &&
    old.length === stage.pick &&
    new Set(old).size === stage.pick &&
    old.every((id) => stage.pool.includes(id))
  ) {
    const before = score(stage.battle, skills(old))
    if (before > 1 && before >= top) best = old
  }
  const result = simulate(stage.battle, skills(best))
  const tries = median(Array.from({ length: 25 }, () => climberTries(stage, 10_000, random)))
  const firstWins = score(stage.battle, skills(stage.first)) > 1
  const lesson = checkLesson(stage, best)
  if (lesson.order) examples.push(lesson.order)
  if (result.won) examples.push(best)
  const moves = firstMoves(stage)
  const { exact, recruits, variants } = winningStrategies(stage, examples)
  const names = (order: string[]) => order.map((id) => getUnit(id).name).join('→')
  const report = [
    stage.id,
    stage.name.padEnd(9, '　'),
    result.won ? `探索最短${result.turns}/${stage.pick * stage.battle.rounds}ターン` : '解なし',
    `でたらめ${(share * 100).toFixed(2)}%`,
    `素朴${(naiveWins(stage, random) * 100).toFixed(1)}%`,
    `試行${tries >= 10_000 ? '10000+' : tries}`,
    `初手改善${moves.better}/${moves.total}`,
    variants ? `交代${recruits}人${exact || recruits === 0 ? '' : '以下'}` : '交代数不明',
    `効果の組み合わせ${variants}種${exact ? '（全探索）' : '（検出分）'}`,
    `学習目標${lesson.met ? 'の勝ち筋あり' : '未確認'}「${lesson.goal}」`,
    firstWins ? '最初の列で勝ってしまう' : '',
    result.won ? `探索解　${names(best)}` : '',
    lesson.order && lesson.order !== best ? `目標の別解　${names(lesson.order)}` : ''
  ]
    .filter(Boolean)
    .join('  ')
  return { valid: result.won && !firstWins && lesson.met, order: best, report }
}

// Each stage has its own random seed, so the number of workers never affects results.
async function balance() {
  const solutions: Record<string, string[]> = JSON.parse(
    await readFile(solutionsFile, 'utf8').catch(() => '{}')
  )
  const selected = stages.filter((stage) => !wanted.length || wanted.includes(stage.id))
  for (const id of wanted)
    if (!selected.some((stage) => stage.id === id)) throw new Error(`Unknown stage: ${id}`)
  // Start the longest searches first. Only the main thread writes the fixtures.
  const queue = [...selected].sort((a, b) => b.pick - a.pick)
  const reports = new Map<string, string>()
  let failed = false
  const lanes = Math.min(availableParallelism(), queue.length, 6)
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      for (let stage = queue.shift(); stage; stage = queue.shift()) {
        const { valid, order, report } = await new Promise<ReturnType<typeof study>>(
          (resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), {
              workerData: { stage, old: solutions[stage.id] }
            })
            worker.once('message', resolve).once('error', reject)
          }
        )
        reports.set(stage.id, report)
        if (valid) solutions[stage.id] = order
        else failed = true
      }
    })
  )
  for (const stage of selected) console.log(reports.get(stage.id))
  if (failed) {
    process.exitCode = 1
    return
  }
  if (!args.includes('--write')) return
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
  const biome = fileURLToPath(import.meta.resolve('@biomejs/biome/bin/biome'))
  execFileSync(process.execPath, [biome, 'format', '--write', solutionsFile, bestFile])
}

if (isMainThread) await balance()
else parentPort?.postMessage(study(workerData.stage, workerData.old))
