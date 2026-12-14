import {
  elevationLevel,
  MAX_GROUND_HEIGHT,
  MIN_GROUND_HEIGHT,
  naturalLevel,
  tileHeight
} from './island-relief'
import {
  groundAt,
  ISLAND_COLUMNS,
  ISLAND_ROWS,
  type IslandWorld,
  inBounds,
  TILE_SIZE
} from './island-world'
import type { SceneSize } from './scene-math'

// The view center is a map coordinate at sea level. turn is measured in quarter turns.
export type IslandView = { x: number; y: number; zoom: number; turn?: number }
export type Point = { x: number; y: number }

export const zoomLevels = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6] as const
export const WORLD_WIDTH = ISLAND_COLUMNS * TILE_SIZE
export const WORLD_HEIGHT = ISLAND_ROWS * TILE_SIZE
export const islandSession: { view?: IslandView } = {}

export const pitchSin = 0.6
export const pitchCos = 0.8
export function rotateView(view: IslandView, quarterTurns: number): IslandView {
  const turn = ((view.turn ?? 0) + quarterTurns) % 4
  return { ...view, turn: turn < 0 ? turn + 4 : turn }
}

export function cameraAxis(view: IslandView): Point {
  const angle = (0.5 - (view.turn ?? 0)) * (Math.PI / 2)
  return { x: Math.cos(angle), y: Math.sin(angle) }
}

// Rotate grid-key movement together with the map, keeping one tile per key.
export function gridStep(view: IslandView, dx: number, dy: number): Point {
  switch (Math.round(view.turn ?? 0) % 4) {
    case 1:
      return { x: dy, y: -dx }
    case 2:
      return { x: -dx, y: -dy }
    case 3:
      return { x: -dy, y: dx }
    default:
      return { x: dx, y: dy }
  }
}

export function defaultZoom(size: SceneSize) {
  return size.width < 600
    ? 1.5
    : Math.max(1, nearestZoom(Math.min(size.width / 1250, size.height / 750)))
}

export function nearestZoom(zoom: number) {
  let best: number = zoomLevels[0]
  for (const level of zoomLevels)
    if (Math.abs(Math.log(level / zoom)) < Math.abs(Math.log(best / zoom))) best = level
  return best
}

export function stepZoom(zoom: number, direction: 1 | -1) {
  const index = zoomLevels.indexOf(nearestZoom(zoom) as (typeof zoomLevels)[number])
  return zoomLevels[Math.max(0, Math.min(zoomLevels.length - 1, index + direction))]
}

export function projectGround(view: IslandView, x: number, y: number, height = 0): Point {
  const axis = cameraAxis(view)
  return { x: axis.y * x - axis.x * y, y: pitchSin * (axis.x * x + axis.y * y) - pitchCos * height }
}

export function worldToScreen(view: IslandView, size: SceneSize, point: Point, height = 0): Point {
  const p = projectGround(view, point.x - view.x, point.y - view.y, height)
  return { x: size.width / 2 + p.x * view.zoom, y: size.height / 2 + p.y * view.zoom }
}

export function screenToWorld(view: IslandView, size: SceneSize, point: Point): Point {
  const axis = cameraAxis(view)
  const u = (point.x - size.width / 2) / view.zoom
  const v = (point.y - size.height / 2) / (view.zoom * pitchSin)
  return { x: view.x + axis.y * u + axis.x * v, y: view.y - axis.x * u + axis.y * v }
}

// Walk the short pick ray from above the highest terrace to the deepest pit. Within
// each tile, the first intersection may be its top or its exposed cliff face.
export function tileAt(
  view: IslandView,
  size: SceneSize,
  point: Point,
  world?: IslandWorld | null,
  pickPitWall = false
) {
  const base = screenToWorld(view, size, point)
  const seaTile = { x: Math.floor(base.x / TILE_SIZE), y: Math.floor(base.y / TILE_SIZE) }
  if (!world) return seaTile
  const axis = cameraAxis(view)
  const dx = (axis.x * pitchCos) / pitchSin
  const dy = (axis.y * pitchCos) / pitchSin
  let z = MAX_GROUND_HEIGHT
  let x = Math.floor((base.x + z * dx) / TILE_SIZE)
  let y = Math.floor((base.y + z * dy) / TILE_SIZE)
  let previousX = x
  let previousY = y
  while (z > MIN_GROUND_HEIGHT) {
    const nextX = dx === 0 ? -Infinity : ((x + (dx < 0 ? 1 : 0)) * TILE_SIZE - base.x) / dx
    const nextY = dy === 0 ? -Infinity : ((y + (dy < 0 ? 1 : 0)) * TILE_SIZE - base.y) / dy
    const exit = Math.max(nextX, nextY)
    const height = tileHeight(world, x, y)
    if (height >= Math.max(MIN_GROUND_HEIGHT, exit)) {
      // A narrow pit can hide its floor. When shaping it, its exposed inner
      // wall belongs to the excavated tile on the near side of this boundary.
      if (pickPitWall && height > z && inBounds(world, previousX, previousY)) {
        const code = world.elevation[previousY * world.columns + previousX]
        if (
          code &&
          elevationLevel(code) <
            naturalLevel(groundAt(world, previousX, previousY), previousX, previousY)
        )
          return { x: previousX, y: previousY }
      }
      return { x, y }
    }
    previousX = x
    previousY = y
    if (nextX >= nextY) x -= Math.sign(dx)
    if (nextY >= nextX) y -= Math.sign(dy)
    z = exit
  }
  return seaTile
}

export function clampView(view: IslandView, size: SceneSize, previous?: Point): IslandView {
  const zoom = Math.max(zoomLevels[0], Math.min(zoomLevels[zoomLevels.length - 1], view.zoom))
  const margin = Math.max(32, (Math.min(size.width, size.height) / zoom) * 0.1)
  // A conversation can frame a resident at the shoreline from beyond the usual
  // pan limit. From there the user can move back towards the map without a jump.
  const clampAxis = (value: number, extent: number, start = 0) =>
    Math.max(Math.min(-margin, start), Math.min(Math.max(extent + margin, start), value))
  return {
    ...view,
    zoom,
    x: clampAxis(view.x, WORLD_WIDTH, previous?.x),
    y: clampAxis(view.y, WORLD_HEIGHT, previous?.y)
  }
}

export function zoomViewAt(view: IslandView, size: SceneSize, zoom: number, point: Point) {
  const anchor = screenToWorld(view, size, point)
  const ratio = view.zoom / zoom
  return clampView(
    {
      ...view,
      zoom,
      x: anchor.x + (view.x - anchor.x) * ratio,
      y: anchor.y + (view.y - anchor.y) * ratio
    },
    size,
    view
  )
}

export function translateView(view: IslandView, size: SceneSize, dx: number, dy: number) {
  const center = screenToWorld(view, size, { x: size.width / 2 - dx, y: size.height / 2 - dy })
  return { ...view, ...center }
}

export function panView(view: IslandView, size: SceneSize, dx: number, dy: number) {
  return clampView(translateView(view, size, dx, dy), size, view)
}

export function viewOn(
  target: Point,
  size: SceneSize,
  zoom = defaultZoom(size),
  turn = 0,
  height = 0
): IslandView {
  return panView({ ...target, turn, zoom }, size, 0, size.height * 0.08 + height * pitchCos * zoom)
}
