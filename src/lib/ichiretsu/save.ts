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
const KEY = 'ichiretsu'
export const emptySave: Save = { best: {}, orders: {}, speed: 1, sound: false }

export function stageProgress(best: Save['best']) {
  const cleared = stages.filter((stage) => best[stage.id]).length
  const upNext = stages.find((stage) => !best[stage.id])
  // Older saves may have gaps. A later win allows replays but cannot unlock another stage.
  const canPlay = (stage: Stage) => stage.id === upNext?.id || !!best[stage.id]
  return { cleared, upNext, canPlay }
}

export function readSave(): Save {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return {
      best: stored.best && typeof stored.best === 'object' ? stored.best : {},
      orders: stored.orders && typeof stored.orders === 'object' ? stored.orders : {},
      speed: [1, 2, 4].includes(stored.speed) ? stored.speed : 1,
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
const codes = units.map((_, i) => i.toString(36).padStart(2, '0'))
export function encodeLine(stage: string, order: readonly string[]) {
  return `${stage}.${order.map((id) => codes[units.findIndex((unit) => unit.id === id)]).join('')}`
}

export function decodeLine(hash: string): { stage: string; order: string[] } | null {
  const match = /^#?(\d-\d{1,2})(?:\.([0-9a-z]*))?$/.exec(hash)
  if (!match) return null
  const order: string[] = []
  for (const code of match[2]?.match(/../g) ?? []) {
    const unit = units[Number.parseInt(code, 36)]
    if (unit && !order.includes(unit.id)) order.push(unit.id)
  }
  return { stage: match[1], order }
}
