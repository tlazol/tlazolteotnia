import { type Battle, type Skill, simulate } from '../src/lib/buff-de-buff/engine.ts'
import type { Stage } from '../src/lib/buff-de-buff/stages.ts'
import { getUnit } from '../src/lib/buff-de-buff/units.ts'

// Tools for balancing: they play the stages far more often than a person could.

export function randomFrom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function permutations<T>(items: T[], visit: (order: T[]) => void, size = items.length) {
  const a = [...items]
  const go = (n: number) => {
    if (n === size) return visit(n === a.length ? a : a.slice(0, n))
    for (let i = n; i < a.length; i++) {
      ;[a[n], a[i]] = [a[i], a[n]]
      go(n + 1)
      ;[a[n], a[i]] = [a[i], a[n]]
    }
  }
  go(0)
}

export const skills = (ids: string[]): Skill[] => ids.map(getUnit)

export function scaleHp(battle: Battle, factor: number): Battle {
  return {
    ...battle,
    forms: battle.forms.map((form) => ({ ...form, hp: Math.round(form.hp * factor) }))
  }
}

/** Higher is better; a win also counts the turns it leaves over. */
export function score(battle: Battle, order: Skill[]) {
  const result = simulate(battle, order)
  return result.won ? 2 - result.turns / (order.length * battle.rounds + 1) : result.progress
}

export function shuffled(pool: string[], pick: number, random: () => number) {
  const a = [...pool]
  for (let i = 0; i < pick; i++) {
    const j = i + Math.floor(random() * (a.length - i))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, pick)
}

/** One small change: swap two, move one, or bring someone in from the bench. */
export function nudge(order: string[], pool: string[], random: () => number) {
  const next = [...order]
  const at = () => Math.floor(random() * next.length)
  const roll = random()
  if (pool.length > order.length && roll < 0.45) {
    const used = new Set(order)
    let id: string
    do id = pool[Math.floor(random() * pool.length)]
    while (used.has(id))
    next[at()] = id
    if (random() < 0.5) next.splice(at(), 0, ...next.splice(next.indexOf(id), 1))
  } else if (roll < 0.75) {
    next.splice(at(), 0, ...next.splice(at(), 1))
  } else {
    const [i, j] = [at(), at()]
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

export function anneal(
  battle: Battle,
  pool: string[],
  pick: number,
  steps: number,
  random: () => number,
  start?: string[],
  must?: string
) {
  let current = start ?? shuffled(pool, pick, random)
  if (must && !current.includes(must)) current = [must, ...current.slice(1)]
  let value = score(battle, skills(current))
  let best = current
  let top = value
  for (let i = 0; i < steps; i++) {
    const heat = 0.06 * (1 - i / steps) ** 2 + 0.0005
    const next = nudge(current, pool, random)
    if (must && !next.includes(must)) continue
    const v = score(battle, skills(next))
    if (v >= value || random() < Math.exp((v - value) / heat)) {
      current = next
      value = v
      if (v > top) {
        top = v
        best = next
      }
    }
  }
  return { order: best, score: top }
}

/** How many attempts someone needs who only ever keeps a change that helped. */
export function climberTries(stage: Stage, limit: number, random: () => number) {
  let current = [...stage.first]
  let value = score(stage.battle, skills(current))
  let stuck = 0
  for (let tries = 1; tries <= limit; tries++) {
    if (value > 1) return tries
    let next = nudge(current, stage.pool, random)
    if (stuck > 25) next = shuffled(stage.pool, stage.pick, random)
    const v = score(stage.battle, skills(next))
    if (v > value || stuck > 25) {
      current = next
      value = v
      stuck = 0
    } else {
      if (v === value) current = next
      stuck++
    }
  }
  return limit
}

export const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1]
