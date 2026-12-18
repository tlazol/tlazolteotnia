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

// The center is at sea level. Turn is in quarter turns, pitch in radians above the horizon.
export type IslandView = {
  x: number
  y: number
  zoom: number
  turn?: number
  pitch?: number
  // Extra room for the conversation bubble at low angles, in CSS pixels.
  frameY?: number
}
export type Point = { x: number; y: number }

export const zoomLevels = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6] as const
export const WORLD_WIDTH = ISLAND_COLUMNS * TILE_SIZE
export const WORLD_HEIGHT = ISLAND_ROWS * TILE_SIZE
export const islandSession: { view?: IslandView } = {}

export const DEFAULT_PITCH = Math.asin(0.6)
export const DIVE_PITCH = -Math.PI / 15
export const CAMERA_DISTANCE = 3000

export function underwater(view: IslandView) {
  return (view.pitch ?? DEFAULT_PITCH) < 0
}

export function rotateView(
  view: IslandView,
  quarterTurns: number,
  tilt = 0,
  canDive = true
): IslandView {
  const turn = ((view.turn ?? 0) + quarterTurns) % 4
  // Give the shallow underwater arc more drag travel on both the way in and out.
  const start = view.pitch ?? DEFAULT_PITCH
  const angle = (start < 0 ? start * 3 : start) + tilt
  const pitch =
    angle < 0 ? Math.max(canDive ? DIVE_PITCH : 0, angle / 3) : Math.min(Math.PI / 2, angle)
  return {
    ...view,
    turn: turn < 0 ? turn + 4 : turn,
    pitch,
    frameY: pitch < 0 ? undefined : view.frameY
  }
}

export function cameraAxis(view: IslandView) {
  const angle = (0.5 - (view.turn ?? 0)) * (Math.PI / 2)
  const pitch = view.pitch ?? DEFAULT_PITCH
  return {
    x: Math.cos(angle),
    y: Math.sin(angle),
    sin: Math.sin(pitch),
    cos: pitch === Math.PI / 2 ? 0 : Math.cos(pitch)
  }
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
  return { x: axis.y * x - axis.x * y, y: axis.sin * (axis.x * x + axis.y * y) - axis.cos * height }
}

export function screenCenterY(view: IslandView, size: SceneSize) {
  return size.height / 2 + (view.frameY ?? 0)
}

export function worldToScreen(view: IslandView, size: SceneSize, point: Point, height = 0): Point {
  const p = projectGround(view, point.x - view.x, point.y - view.y, height)
  return { x: size.width / 2 + p.x * view.zoom, y: screenCenterY(view, size) + p.y * view.zoom }
}

export function screenToWorld(view: IslandView, size: SceneSize, point: Point): Point {
  const axis = cameraAxis(view)
  const u = (point.x - size.width / 2) / view.zoom
  // The sea projects to a line at the horizon. Ease out vertical panning
  // over the last few degrees instead of sending the center off the island.
  const gain = Math.abs(axis.sin) < 0.1 ? axis.sin * 100 : 1 / axis.sin
  const v = ((point.y - screenCenterY(view, size)) * gain) / view.zoom
  return { x: view.x + axis.y * u + axis.x * v, y: view.y - axis.x * u + axis.y * v }
}

// Walk the pick ray in camera depth, so even a horizontal ray can hit a cliff.
// Only traverse the part between the highest terrace and the deepest pit.
export function tileAt(
  view: IslandView,
  size: SceneSize,
  point: Point,
  world?: IslandWorld | null,
  pickPitWall = false
) {
  // The underside is scenery. A ray from below must never paint through the island.
  if (underwater(view)) return { x: -1, y: -1 }
  if (!world) {
    const base = screenToWorld(view, size, point)
    return { x: Math.floor(base.x / TILE_SIZE), y: Math.floor(base.y / TILE_SIZE) }
  }
  const axis = cameraAxis(view)
  const u = (point.x - size.width / 2) / view.zoom
  const v = (point.y - screenCenterY(view, size)) / view.zoom
  const originX = view.x + axis.y * u + axis.x * v * axis.sin
  const originY = view.y - axis.x * u + axis.y * v * axis.sin
  const originZ = -v * axis.cos
  const dx = axis.x * axis.cos
  const dy = axis.y * axis.cos
  const centerDepth = view.x * dx + view.y * dy
  let depth = CAMERA_DISTANCE - centerDepth
  let far = -CAMERA_DISTANCE - centerDepth
  if (axis.sin > 0) {
    depth = Math.min(depth, (MAX_GROUND_HEIGHT - originZ) / axis.sin)
    far = Math.max(far, (MIN_GROUND_HEIGHT - originZ) / axis.sin)
  } else if (originZ <= 0 || originZ > MAX_GROUND_HEIGHT) return { x: -1, y: -1 }
  let x = Math.floor((originX + depth * dx) / TILE_SIZE)
  let y = Math.floor((originY + depth * dy) / TILE_SIZE)
  let previousX = x
  let previousY = y
  while (depth > far) {
    const nextX = dx === 0 ? -Infinity : ((x + (dx < 0 ? 1 : 0)) * TILE_SIZE - originX) / dx
    const nextY = dy === 0 ? -Infinity : ((y + (dy < 0 ? 1 : 0)) * TILE_SIZE - originY) / dy
    const exit = Math.max(nextX, nextY, far)
    const height = tileHeight(world, x, y)
    if (height >= originZ + exit * axis.sin) {
      // A narrow pit can hide its floor. When shaping it, its exposed inner
      // wall belongs to the excavated tile on the near side of this boundary.
      if (
        pickPitWall &&
        height > originZ + depth * axis.sin &&
        inBounds(world, previousX, previousY)
      ) {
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
    depth = exit
  }
  return { x: -1, y: -1 }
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
  const center = screenToWorld(view, size, {
    x: size.width / 2 - dx,
    y: screenCenterY(view, size) - dy
  })
  return { ...view, ...center }
}

export function frameView(view: IslandView, size: SceneSize, dx: number, dy: number): IslandView {
  const pitch = view.pitch ?? DEFAULT_PITCH
  if (pitch >= DEFAULT_PITCH) return translateView(view, size, dx, dy)
  // As the sea flattens, shift the framing on screen instead of moving the
  // orbit center far offshore to make room above the speaker.
  const ratio = Math.sin(pitch) / Math.sin(DEFAULT_PITCH)
  const { x, y } = translateView({ ...view, pitch: DEFAULT_PITCH }, size, dx, dy * ratio)
  return { ...view, x, y, frameY: (view.frameY ?? 0) + dy * (1 - ratio * ratio) }
}

export function panView(view: IslandView, size: SceneSize, dx: number, dy: number) {
  return clampView(translateView(view, size, dx, dy), size, view)
}

export function viewOn(
  target: Point,
  size: SceneSize,
  zoom = defaultZoom(size),
  turn = 0,
  height = 0,
  pitch = DEFAULT_PITCH
): IslandView {
  return panView(
    { ...target, turn, zoom, pitch },
    size,
    0,
    size.height * 0.08 + height * Math.cos(pitch) * zoom
  )
}
