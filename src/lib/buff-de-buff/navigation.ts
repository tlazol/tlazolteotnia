import { decodeLine, type Save, stageProgress } from './save.ts'
import { type Stage, stages } from './stages.ts'

// Remember the last chapter even while the title or codex is open.
export type GameView = { chapter: number } & (
  | { at: 'lobby' }
  | { at: 'stages'; locked?: string }
  | { at: 'codex' }
  | { at: 'trek' }
  | { at: 'stage'; hash: string; stage: Stage; order: string[] }
)

/** Fixed rosters need everyone. A stage with a bench can start with just one member. */
function fitOrder(stage: Stage, order: string[] = []) {
  const fit = [...new Set(order)].filter((id) => stage.pool.includes(id)).slice(0, stage.pick)
  const minimum = stage.pool.length > stage.pick ? 1 : stage.pick
  return fit.length >= minimum ? fit : undefined
}

export function viewForHash(hash: string, save: Save, previousChapter?: number): GameView {
  const { upNext, canPlay } = stageProgress(save.best)
  const unlockedChapter = upNext?.chapter ?? 0
  const chapter = previousChapter ?? unlockedChapter
  if (hash === '#stages') return { at: 'stages', chapter }
  if (hash === '#codex') return { at: 'codex', chapter }
  if (hash === '#trek') return { at: 'trek', chapter }

  const link = decodeLine(hash)
  const stage = link && stages.find((item) => item.id === link.stage)
  if (!stage) return { at: 'lobby', chapter }
  if (!canPlay(stage)) return { at: 'stages', chapter: unlockedChapter, locked: stage.id }

  const order = fitOrder(stage, link.order) ?? fitOrder(stage, save.orders[stage.id]) ?? stage.first
  // A different link can resolve to the same opening line after the player has
  // edited it. Each navigation must start from the line resolved for that link.
  return { at: 'stage', chapter: stage.chapter, hash, stage, order }
}
