import { editMessages } from './island-edit-messages'
import { decorNames, groundNames } from './island-material-names'
import { isProtectedIndex } from './island-policy'
import { elevationCode, elevationLevel, naturalLevel } from './island-relief'
import {
  type DecorKind,
  decorBlocksWalking,
  decorCode,
  decorFits,
  decorInfo,
  decorKindOf,
  decorLookAt,
  type Ground,
  type IslandWorld,
  isEditableTile,
  isWetGround,
  type LandGround,
  MAX_ELEVATION_LEVEL,
  MIN_ELEVATION_LEVEL,
  WATER
} from './island-world'
import type { Locale } from './locale'

export type IslandTool = 'land' | 'erase' | 'raise' | 'lower' | 'decor' | 'remove'
export type BrushSize = 1 | 3
export type EditOptions = {
  tool: IslandTool
  ground: LandGround
  decor: DecorKind
  // The look picked for each kind; a kind left out uses its first look.
  looks?: Partial<Record<DecorKind, number>>
  brush: BrushSize
}
export type TileState = { ground: Ground; decor: number; elevation?: number }
export type TileEdit = TileState & { index: number }
// soft reasons describe a no-op (already sea, already grass) rather than a refusal.
export type TilePlan = { edit: TileEdit | null; reason: string | null; soft?: boolean }

export type IslandCommand =
  | { tool: 'land'; ground: LandGround }
  | { tool: 'erase' | 'raise' | 'lower' }
  | { tool: 'decor'; decor: DecorKind; look?: number }
  | { tool: 'remove' }

// Why a tile in a valid request was left alone. Malformed requests (outside the
// editable area, duplicates, unknown tools) are refused as a whole instead.
export type SkipCode = 'PROTECTED_TILE' | 'DECOR_CONFLICT' | 'INVALID_GROUND' | 'NO_CHANGE'
export type CommandPlan = { edit: TileEdit; code: null } | { edit: null; code: SkipCode }

export function commandOf(
  options: Pick<EditOptions, 'tool' | 'ground' | 'decor' | 'looks'>
): IslandCommand {
  switch (options.tool) {
    case 'land':
      return { tool: 'land', ground: options.ground }
    case 'decor':
      return { tool: 'decor', decor: options.decor, look: options.looks?.[options.decor] ?? 0 }
    default:
      return { tool: options.tool }
  }
}

export function isEditableIndex(world: IslandWorld, index: number) {
  return (
    Number.isSafeInteger(index) &&
    index >= 0 &&
    index < world.columns * world.rows &&
    isEditableTile(world, index % world.columns, Math.floor(index / world.columns))
  )
}

// The one rule both the browser preview and the island's server apply. It
// reads only the confirmed island, never where residents happen to walk: the
// fixed shelter around the centre keeps a walkable spot for everyone.
export function planCommand(
  world: IslandWorld,
  index: number,
  command: IslandCommand
): CommandPlan {
  const ground = world.ground[index] as Ground
  const decor = world.decor[index]
  const elevation = world.elevation[index]
  const edit = ({
    ground: nextGround = ground,
    decor: nextDecor = decor,
    elevation: nextLevel = elevation
  }: Partial<TileState>): CommandPlan => ({
    edit: {
      index,
      ground: nextGround,
      decor: nextDecor,
      ...(nextLevel ? { elevation: nextLevel } : {})
    },
    code: null
  })
  const skip = (code: SkipCode): CommandPlan => ({ edit: null, code })
  switch (command.tool) {
    case 'land':
      if (ground === command.ground) return skip('NO_CHANGE')
      return edit({
        ground: command.ground,
        decor: ground === WATER ? 0 : decor,
        elevation: isWetGround(command.ground) ? 0 : elevation
      })
    case 'erase':
      if (ground === WATER) return skip('NO_CHANGE')
      if (isProtectedIndex(index)) return skip('PROTECTED_TILE')
      return edit({ ground: WATER, decor: 0, elevation: 0 })
    case 'raise':
    case 'lower': {
      if (isWetGround(ground)) return skip('INVALID_GROUND')
      const natural = naturalLevel(ground, index % world.columns, Math.floor(index / world.columns))
      const current = elevation ? elevationLevel(elevation) : natural
      const level = current + (command.tool === 'raise' ? 1 : -1)
      if (level < MIN_ELEVATION_LEVEL || level > MAX_ELEVATION_LEVEL) return skip('NO_CHANGE')
      return edit({ elevation: elevationCode(level, natural) })
    }
    case 'decor': {
      if (!decorFits(command.decor, ground)) return skip('INVALID_GROUND')
      const existing = decorKindOf(decor)
      const code = decorCode(command.decor, command.look)
      if (existing === command.decor) {
        // A picked look restyles the same kind in place.
        const x = index % world.columns
        const y = Math.floor(index / world.columns)
        if (command.look === undefined || decorLookAt(decor, x, y) === command.look)
          return skip('NO_CHANGE')
        return edit({ decor: code })
      }
      if (existing) return skip('DECOR_CONFLICT')
      if (decorBlocksWalking(code) && isProtectedIndex(index)) return skip('PROTECTED_TILE')
      return edit({ decor: code })
    }
    case 'remove':
      if (!decor) return skip('NO_CHANGE')
      return edit({ decor: 0 })
  }
}

function planTileEdit(
  world: IslandWorld,
  x: number,
  y: number,
  options: EditOptions,
  locale: Locale
): TilePlan {
  if (!isEditableTile(world, x, y)) return { edit: null, reason: editMessages[locale].outside }
  const index = y * world.columns + x
  const plan = planCommand(world, index, commandOf(options))
  if (plan.edit) return { edit: plan.edit, reason: null }
  return { edit: null, ...explain(world, index, options, plan.code, locale) }
}

function explain(
  world: IslandWorld,
  index: number,
  options: EditOptions,
  code: SkipCode,
  locale: Locale
): { reason: string; soft?: boolean } {
  const text = editMessages[locale]
  const existing = decorKindOf(world.decor[index])
  switch (code) {
    case 'NO_CHANGE':
      if (options.tool === 'land')
        return { reason: text.sameGround(groundNames[options.ground][locale]), soft: true }
      if (options.tool === 'raise') return { reason: text.highest, soft: true }
      if (options.tool === 'lower') return { reason: text.lowest, soft: true }
      if (options.tool === 'erase') return { reason: text.sea, soft: true }
      if (options.tool === 'decor' && existing)
        return {
          reason: text.sameDecor(decorNames[existing][locale]),
          soft: true
        }
      return { reason: text.nothingToRemove }
    case 'PROTECTED_TILE':
      return {
        reason: options.tool === 'erase' ? text.protectedLand : text.protectedDecor
      }
    case 'DECOR_CONFLICT':
      return {
        reason: text.conflict(existing ? decorNames[existing][locale] : text.decoration)
      }
    case 'INVALID_GROUND':
      if (options.tool === 'raise' || options.tool === 'lower') return { reason: text.waterLevel }
      return {
        reason:
          decorInfo[options.decor].on === 'water'
            ? text.needsWater(decorNames[options.decor][locale])
            : text.needsLand
      }
  }
}

export function brushTiles(x: number, y: number, brush: BrushSize) {
  if (brush === 1) return [{ x, y }]
  const tiles: Array<{ x: number; y: number }> = []
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) tiles.push({ x: x + dx, y: y + dy })
  return tiles
}

export type BrushPlan = {
  tiles: Array<{ x: number; y: number; allowed: boolean }>
  edits: TileEdit[]
  // Why nothing (or not the tile under the pointer) can change, for the cursor.
  reason: string | null
  soft: boolean
}

export function planBrush(
  world: IslandWorld,
  x: number,
  y: number,
  options: EditOptions,
  locale: Locale = 'ja'
): BrushPlan {
  const tiles: BrushPlan['tiles'] = []
  const edits: TileEdit[] = []
  let reason: string | null = null
  let soft = false
  // Decorations are placed and removed one at a time.
  for (const tile of brushTiles(x, y, brushFor(options))) {
    const plan = planTileEdit(world, tile.x, tile.y, options, locale)
    tiles.push({ ...tile, allowed: plan.edit !== null })
    if (plan.edit) edits.push(plan.edit)
    else if (tile.x === x && tile.y === y) {
      reason = plan.reason
      soft = plan.soft === true
    }
  }
  return edits.length ? { tiles, edits, reason: null, soft: false } : { tiles, edits, reason, soft }
}

// Tiles crossed between two pointer samples, so fast drags leave no gaps.
// Steps are 4-connected: a diagonal step would only touch at a corner and
// leave two separate islands.
export function tilesAlong(from: { x: number; y: number }, to: { x: number; y: number }) {
  const tiles: Array<{ x: number; y: number }> = [{ ...from }]
  let x = from.x
  let y = from.y
  const dx = Math.abs(to.x - x)
  const dy = Math.abs(to.y - y)
  const sx = x < to.x ? 1 : -1
  const sy = y < to.y ? 1 : -1
  let error = dx - dy
  while (x !== to.x || y !== to.y) {
    if (error * 2 > -dy && x !== to.x) {
      error -= dy
      x += sx
    } else {
      error += dx
      y += sy
    }
    tiles.push({ x, y })
  }
  return tiles
}

// Brush size used by a tool: decorations are placed and removed one at a time.
export function brushFor(options: EditOptions): BrushSize {
  return options.tool === 'decor' || options.tool === 'remove' ? 1 : options.brush
}

// Indices a stroke covers at one tile, inside the editable area.
export function brushIndices(world: IslandWorld, x: number, y: number, options: EditOptions) {
  return brushTiles(x, y, brushFor(options))
    .filter((tile) => isEditableTile(world, tile.x, tile.y))
    .map((tile) => tile.y * world.columns + tile.x)
}

// Adds the tiles that would really change to a stroke's targets, without
// repeats and up to the limit. Returns the newly added indices.
export function collectStrokeTargets(
  world: IslandWorld,
  command: IslandCommand,
  targets: number[],
  candidates: number[],
  limit: number
) {
  const added: number[] = []
  for (const index of candidates) {
    if (targets.length >= limit) break
    if (targets.includes(index)) continue
    if (!planCommand(world, index, command).edit) continue
    targets.push(index)
    added.push(index)
  }
  return added
}

// What a stroke would change on the latest confirmed island. Targets that
// someone else already changed the same way simply drop out.
export function planStroke(world: IslandWorld, command: IslandCommand, targets: number[]) {
  const edits: TileEdit[] = []
  for (const index of targets) {
    const plan = planCommand(world, index, command)
    if (plan.edit) edits.push(plan.edit)
  }
  return edits
}

// Copies the confirmed island into the drawn one at the given tiles, then lays
// the preview over it. Returns the tiles whose drawn state changed.
export function overlayPreview(
  drawn: IslandWorld,
  confirmed: IslandWorld,
  touched: Iterable<number>,
  preview: TileEdit[]
) {
  const edits = new Map(preview.map((edit) => [edit.index, edit]))
  const changed: number[] = []
  for (const index of new Set([...touched, ...edits.keys()])) {
    const edit = edits.get(index)
    const ground = edit?.ground ?? confirmed.ground[index]
    const decor = edit?.decor ?? confirmed.decor[index]
    const elevation = edit ? (edit.elevation ?? 0) : confirmed.elevation[index]
    if (
      ground === drawn.ground[index] &&
      decor === drawn.decor[index] &&
      elevation === drawn.elevation[index]
    )
      continue
    drawn.ground[index] = ground
    drawn.decor[index] = decor
    drawn.elevation[index] = elevation
    changed.push(index)
  }
  return changed
}

export function applyEdits(world: IslandWorld, edits: TileEdit[]) {
  for (const edit of edits) {
    world.ground[edit.index] = edit.ground
    world.decor[edit.index] = edit.decor
    world.elevation[edit.index] = edit.elevation ?? 0
  }
}

export function cloneIsland(world: IslandWorld): IslandWorld {
  return {
    columns: world.columns,
    rows: world.rows,
    ground: world.ground.slice(),
    decor: world.decor.slice(),
    elevation: world.elevation.slice()
  }
}
