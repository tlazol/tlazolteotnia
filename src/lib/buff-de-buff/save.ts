import { type Stage, stages } from './stages.ts'
import { units } from './units.ts'

// Progress lives in this browser only.
export type Save = {
  /** Fewest turns taken, by stage. */
  best: Record<string, number>
  orders: Record<string, string[]>
  speed: number
  sound: boolean
}
const KEY = 'buff-de-buff'
export const emptySave: Save = { best: {}, orders: {}, speed: 1, sound: false }

// Send one edit, never a copy of the entire table captured at the start of playback.
type SaveChange =
  | { sound: boolean }
  | { speed: number }
  | { stage: string; order: string[] }
  | { stage: string; turns: number }

export type SavedGame = {
  save: Save
  update: (change: SaveChange) => void
}

export function applySaveChange(save: Save, change: SaveChange): Save {
  if ('order' in change)
    return { ...save, orders: { ...save.orders, [change.stage]: change.order } }
  if ('turns' in change) {
    const best = save.best[change.stage]
    if (best && best <= change.turns) return save
    return { ...save, best: { ...save.best, [change.stage]: change.turns } }
  }
  return { ...save, ...change }
}

export function stageProgress(best: Save['best']) {
  const cleared = stages.filter((stage) => best[stage.id]).length
  const upNext = stages.find((stage) => !best[stage.id])
  // Older saves may have gaps. A later win allows replays but cannot unlock another stage.
  const canPlay = (stage: Stage) => stage.id === upNext?.id || !!best[stage.id]
  return { cleared, upNext, canPlay }
}

/** Where the list of stages opens: on the one just left, or on the next once that is won. */
export function stageToShow(best: Save['best'], left?: string) {
  const { upNext } = stageProgress(best)
  const index = stages.findIndex((stage) => stage.id === left)
  const beaten = !!left && !!best[left] && !!upNext && stages[index + 1] === upNext
  return (beaten ? upNext : stages[index]) ?? upNext ?? stages[0]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Salvage valid entries independently. Keep other versions' stage IDs on the next save.
function readByStage<T>(value: unknown, parse: (raw: unknown) => T | undefined): Record<string, T> {
  if (!isRecord(value)) return {}
  const entries: [string, T][] = []
  for (const [id, raw] of Object.entries(value)) {
    const entry = parse(raw)
    if (entry !== undefined) entries.push([id, entry])
  }
  return Object.fromEntries(entries)
}

export function readSave(): Save {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (!isRecord(stored)) return emptySave
    return {
      best: readByStage(stored.best, (turns) =>
        typeof turns === 'number' && Number.isSafeInteger(turns) && turns > 0 ? turns : undefined
      ),
      orders: readByStage(stored.orders, (order) =>
        Array.isArray(order) ? order.filter((id) => typeof id === 'string') : undefined
      ),
      speed: stored.speed === 2 || stored.speed === 4 ? stored.speed : emptySave.speed,
      sound: stored.sound === true
    }
  } catch {
    return emptySave
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // Private windows and full storage only lose the record, not the game.
  }
}

// A shared line is a stage and two base-36 digits per member: #5-1.0a1c…
const codes = new Map(units.map((unit, i) => [unit.id, i.toString(36).padStart(2, '0')]))
export function encodeLine(stage: string, order: readonly string[]) {
  return `${stage}.${order.map((id) => codes.get(id)).join('')}`
}

export function decodeLine(hash: string): { stage: string; order: string[] } | null {
  const match = /^#?(\d-\d{1,2})(?:\.([0-9a-z]*))?$/.exec(hash)
  if (!match) return null
  const order = new Set<string>()
  for (const code of match[2]?.match(/../g) ?? []) {
    const unit = units[Number.parseInt(code, 36)]
    if (unit) order.add(unit.id)
  }
  return { stage: match[1], order: [...order] }
}
