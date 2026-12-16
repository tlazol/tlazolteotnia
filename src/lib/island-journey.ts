import type { Resident } from './island-residents'
import {
  BLACKSAND,
  BRICK,
  CLAY,
  CLOVER,
  COBBLE,
  DECK,
  DRYGRASS,
  decorBlocksWalking,
  GRASS,
  GRAVEL,
  GROUND_COUNT,
  type Ground,
  HOTSPRING,
  hash2,
  type IslandWorld,
  isWetGround,
  LAVA,
  MOSS,
  MUD,
  PATH,
  ROCK,
  SAND,
  SHALLOWS,
  SOIL,
  STEPPING,
  SWAMP,
  WATER,
  WHITESAND
} from './island-world.ts'

// Residents like firm footing: trails and paving first, then boards and
// stepping stones, grass, bare ground and, last of all, mud and water. A route pays
// `cost` for each tile it steps onto, so a trail is worth a modest detour but
// never a long way round. Where journeys end: around the spot a journey aims
// for (see aimJourney), a footing is picked by `odds`, then a tile on it.
const FOOTINGS = [
  { cost: 4, odds: 34 },
  { cost: 5, odds: 20 },
  { cost: 7, odds: 22 },
  { cost: 9, odds: 16 },
  { cost: 16, odds: 8 }
] as const
// Grounds that share a footing are equally welcome underfoot.
const FOOTING: Record<Ground, number> = {
  [PATH]: 0,
  [COBBLE]: 0,
  [BRICK]: 0,
  [DECK]: 1,
  [STEPPING]: 1,
  [GRASS]: 2,
  [MOSS]: 2,
  [DRYGRASS]: 2,
  [CLOVER]: 2,
  [SAND]: 3,
  [WHITESAND]: 3,
  [BLACKSAND]: 3,
  [SOIL]: 3,
  [CLAY]: 3,
  [GRAVEL]: 3,
  [ROCK]: 3,
  [LAVA]: 3,
  [MUD]: 4,
  [SWAMP]: 4,
  [SHALLOWS]: 4,
  [HOTSPRING]: 4,
  [WATER]: 4
}
// Swimmers paddle about the shallows instead of heading for open water.
const MAX_STROKES_FROM_SHORE = 3
// Journeys head for a dry spot drawn evenly from land within MAX_TRIP tiles,
// picked as the least crowded of AIM_CANDIDATES, and end on the best footing
// within AIM_RADIUS of it. Many short trips roam the whole island without
// funnelling everyone across the middle, and trails win only locally instead of
// drawing everyone to the paved plaza.
const MIN_TRIP = 8
const MAX_TRIP = 20
// Most trips stay on dry land; now and then one swims over to another shore.
const CROSSING_ODDS = 0.1
const AIM_CANDIDATES = 5
const AIM_RADIUS = 3
// The selected destination may lie at the far corner of the aiming square.
const LOCAL_RANGE_SQUARED = (MAX_TRIP + AIM_RADIUS * Math.SQRT2) ** 2
// How near another resident, or where one is heading, counts towards a crowd.
const CROWD_RADIUS = 6

const chebyshev = (ax: number, ay: number, bx: number, by: number) =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by))

// Narrows each footing's destinations to the dry tiles around the chosen aim.
function aimJourney(
  world: IslandWorld,
  residents: Resident[],
  resident: Resident,
  destinations: number[][],
  aims: number[],
  decision: number
) {
  const { columns } = world
  if (!aims.length) return destinations
  const crowd: Array<{ x: number; y: number }> = []
  for (const other of residents) {
    if (other === resident) continue
    crowd.push(other.tile)
    const goal = other.route[other.route.length - 1]
    if (goal) crowd.push(goal)
  }
  let aim = aims[0]
  let fewest = Number.POSITIVE_INFINITY
  for (let k = 0; k < AIM_CANDIDATES; k++) {
    const index = aims[Math.floor(hash2(resident.seed & 0xffff, decision * 8 + k, 5) * aims.length)]
    const x = index % columns
    const y = Math.floor(index / columns)
    let count = 0
    for (const spot of crowd) if (chebyshev(spot.x, spot.y, x, y) <= CROWD_RADIUS) count++
    if (count < fewest) {
      fewest = count
      aim = index
    }
  }
  const ax = aim % columns
  const ay = Math.floor(aim / columns)
  // Nobody makes for the water; swimming only happens on the way across it.
  return destinations.map((tiles) =>
    tiles.filter(
      (index) =>
        !isWetGround(world.ground[index] as Ground) &&
        chebyshev(index % columns, Math.floor(index / columns), ax, ay) <= AIM_RADIUS
    )
  )
}

// A move's cost depends only on the destination ground and whether it
// crosses a corner. Zero means that a move is blocked.
const stepCost = Uint8Array.from(
  { length: GROUND_COUNT },
  (_, kind) => FOOTINGS[FOOTING[kind as Ground]].cost
)
const diagonalCost = Uint8Array.from({ length: Math.max(...stepCost) + 1 }, (_, cost) =>
  Math.round(cost * Math.SQRT2)
)
const queueCount = Math.max(...diagonalCost) + 1

// A journey crosses the island along the most comfortable route, around
// trees, rocks and other residents.
function movementCosts(world: IslandWorld, residents: Resident[], resident: Resident) {
  const { columns, ground, decor } = world
  // Each tile is checked from several neighbors. Decode its cost once per search.
  const steps = new Uint8Array(ground.length)
  for (let i = 0; i < ground.length; i++) {
    if (!decorBlocksWalking(decor[i])) steps[i] = stepCost[ground[i]]
  }
  for (const other of residents) {
    if (other === resident) continue
    steps[other.tile.y * columns + other.tile.x] = 0
    if (other.target) steps[other.target.y * columns + other.target.x] = 0
  }

  return steps
}

function findDestinations(
  world: IslandWorld,
  residents: Resident[],
  resident: Resident,
  crossing: boolean
) {
  const { columns, ground } = world
  const steps = movementCosts(world, residents, resident)
  const start = resident.tile.y * columns + resident.tile.x
  const previous = new Int32Array(ground.length)
  const cost = new Uint32Array(ground.length).fill(0xffffffff)
  const strokes = new Uint8Array(ground.length)
  // Whether the route to each tile swims at all, however short the swim.
  const swims = new Uint8Array(ground.length)

  // Once every open dry candidate in the usual trip radius (including the
  // margin for the final footing) is settled, farther tiles cannot alter a
  // local trip. Continue across the whole island if this trip needs a fallback.
  const { x: sx, y: sy } = resident.tile
  let remaining = 0
  for (let i = 0; i < ground.length; i++) {
    if (!steps[i] || isWetGround(ground[i] as Ground)) continue
    const d = ((i % columns) - sx) ** 2 + (Math.floor(i / columns) - sy) ** 2
    if (d >= MIN_TRIP ** 2 && d <= LOCAL_RANGE_SQUARED) remaining++
  }
  // Dijkstra with FIFO buckets. No pending tile can be more than one
  // diagonal step ahead in cost, so the same buckets rotate throughout.
  const queues = Array.from({ length: queueCount }, (): number[] => [])
  queues[0].push(start)
  cost[start] = 0
  let furthest = 0
  const relax = (index: number, next: number, total: number, step: number) => {
    const nextCost = total + step
    if (!step || nextCost >= cost[next]) return
    cost[next] = nextCost
    previous[next] = index
    const wet = isWetGround(ground[next] as Ground)
    strokes[next] = wet ? Math.min(255, strokes[index] + 1) : 0
    swims[next] = wet ? 1 : swims[index]
    queues[nextCost % queueCount].push(next)
    if (nextCost > furthest) furthest = nextCost
  }
  const fallback: number[] = []
  const destinations: number[][] = FOOTINGS.map(() => [])
  const aims: number[][] = FOOTINGS.map(() => [])
  let bestPriority = -1
  // Normally, a dry approach matters more than proximity.
  const priorityFor = (swimming: boolean, nearby: boolean) =>
    (!crossing && !swimming ? 2 : 0) + (nearby ? 1 : 0)
  const localPriority = priorityFor(false, true)
  search: for (let total = 0; total <= furthest; total++) {
    const queue = queues[total % queueCount]
    for (const index of queue) {
      if (cost[index] !== total) continue
      const x = index % columns
      const y = Math.floor(index / columns)
      const kind = ground[index] as Ground
      const d = (x - sx) ** 2 + (y - sy) ** 2
      const wet = isWetGround(kind)
      if (d >= MIN_TRIP ** 2 && (!wet || strokes[index] <= MAX_STROKES_FROM_SHORE)) {
        const footing = FOOTING[kind]
        destinations[footing].push(index)
        if (!wet) {
          // Keep the best class in footing order so seeded choices stay reproducible.
          const priority = priorityFor(Boolean(swims[index]), d <= MAX_TRIP ** 2)
          if (priority > bestPriority) {
            bestPriority = priority
            for (const group of aims) group.length = 0
          }
          if (priority === bestPriority) aims[footing].push(index)
          if (d <= LOCAL_RANGE_SQUARED) remaining--
          if (!remaining && bestPriority === localPriority) break search
        }
      } else if (index !== start && bestPriority < 0) fallback.push(index)

      // Keep the clockwise tie order (cardinals, then diagonals). Each
      // diagonal needs both adjacent cardinal tiles open to clear the corner.
      const east = x + 1 < columns ? steps[index + 1] : 0
      const south = index + columns < ground.length ? steps[index + columns] : 0
      const west = x > 0 ? steps[index - 1] : 0
      const north = index >= columns ? steps[index - columns] : 0
      if (east) relax(index, index + 1, total, east)
      if (south) relax(index, index + columns, total, south)
      if (west) relax(index, index - 1, total, west)
      if (north) relax(index, index - columns, total, north)
      if (south && east)
        relax(index, index + columns + 1, total, diagonalCost[steps[index + columns + 1]])
      if (south && west)
        relax(index, index + columns - 1, total, diagonalCost[steps[index + columns - 1]])
      if (north && west)
        relax(index, index - columns - 1, total, diagonalCost[steps[index - columns - 1]])
      if (north && east)
        relax(index, index - columns + 1, total, diagonalCost[steps[index - columns + 1]])
    }
    queue.length = 0
  }
  return { start, previous, destinations, aims: aims.flat(), fallback }
}

export function planJourney(
  world: IslandWorld,
  residents: Resident[],
  resident: Resident,
  decision: number
) {
  const crossing = hash2(resident.seed & 0xffff, decision, 6) < CROSSING_ODDS
  const { start, previous, destinations, aims, fallback } = findDestinations(
    world,
    residents,
    resident,
    crossing
  )
  const near = aimJourney(world, residents, resident, destinations, aims, decision)
  // On a small or submerged island there may be no suitable destination.
  let choices = fallback
  const open = FOOTINGS.map((footing, i) => ({ ...footing, tiles: near[i] })).filter(
    (footing) => footing.tiles.length
  )
  let pick =
    hash2(resident.seed & 0xffff, decision, 4) * open.reduce((sum, { odds }) => sum + odds, 0)
  for (const footing of open) {
    choices = footing.tiles
    pick -= footing.odds
    if (pick < 0) break
  }
  if (!choices.length) return []
  let end = choices[Math.floor(hash2(resident.seed & 0xffff, decision, 3) * choices.length)]
  const route = []
  while (end !== start) {
    route.push({ x: end % world.columns, y: Math.floor(end / world.columns) })
    end = previous[end]
  }
  return route.reverse()
}
