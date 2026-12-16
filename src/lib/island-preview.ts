import type { Point } from './island-camera'
import {
  applyEdits,
  brushIndices,
  cloneIsland,
  collectStrokeTargets,
  type EditOptions,
  type IslandCommand,
  overlayPreview,
  planBrush,
  planStroke,
  type TileEdit
} from './island-edit'
import type { IslandWorld } from './island-world'
import type { Locale } from './locale'

// A stroke being drawn, or sent and waiting for the island's answer.
export type Stroke = { command: IslandCommand; targets: number[]; limit: number; sent: boolean }

// The renderer keeps the same world object across previews and confirmations.
// Update it even while the renderer is still loading.
export function createIslandPreview(confirmed: IslandWorld) {
  const drawn = cloneIsland(confirmed)
  let preview: TileEdit[] = []

  // Reconcile a server patch, a replacement snapshot, or a finished stroke.
  function refresh(stroke: Stroke | null, touched: Iterable<number>) {
    const indices = new Set(touched)
    // A height command is relative. Once sent, let incoming authoritative tiles
    // replace their previews so our own patch cannot apply the step twice.
    const pendingHeight =
      stroke?.sent && (stroke.command.tool === 'raise' || stroke.command.tool === 'lower')
    const next = pendingHeight
      ? preview.filter((edit) => !indices.has(edit.index))
      : stroke
        ? planStroke(confirmed, stroke.command, stroke.targets)
        : []
    for (const edit of preview) indices.add(edit.index)
    preview = next
    return overlayPreview(drawn, confirmed, indices, next)
  }

  // Local pointer samples only append distinct targets. Already previewed tiles
  // stay untouched until a server update or the end of the stroke.
  function extend(stroke: Stroke, tiles: Point[], options: EditOptions, locale: Locale) {
    const firstNew = stroke.targets.length
    let reason: string | null = null
    let soft = false
    for (const step of tiles) {
      const before = stroke.targets.length
      collectStrokeTargets(
        confirmed,
        stroke.command,
        stroke.targets,
        brushIndices(confirmed, step.x, step.y, options),
        stroke.limit
      )
      if (stroke.targets.length > before) continue
      const plan = planBrush(drawn, step.x, step.y, options, locale)
      if (plan.reason && !plan.soft) reason = plan.reason
      else if (plan.reason && !reason) {
        reason = plan.reason
        soft = true
      }
    }
    const added = stroke.targets.slice(firstNew)
    if (added.length) {
      const edits = planStroke(confirmed, stroke.command, added)
      preview.push(...edits)
      applyEdits(drawn, edits)
    }
    return { reason, soft, added }
  }

  return { confirmed, drawn, refresh, extend }
}
