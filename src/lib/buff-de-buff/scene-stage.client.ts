import { OrthographicCamera, Scene, Vector3 } from 'three'
import { ease } from './battle-art.ts'
import { enemyUrl } from './enemy-art.ts'
import { type Team, US } from './engine.ts'
import { rootOf } from './growth.ts'
import { textureOf } from './pixel-texture.client.ts'
import { Actor, createShadowTexture, TEXELS, textureOfImage } from './scene-actor.client.ts'
import type { SceneClock } from './scene-clock.ts'
import { paintUnit, UNIT_PIXEL } from './unit-art.ts'
import type { Unit } from './units.ts'

/**
 * Where the enemy stands, and how many stage pixels one of its own covers before rounding to
 * whole device pixels. A wide screen has the room to bring it forward, beside the party.
 */
const FOE_PLACE = {
  wide: { x: 1.8, z: -3.8, pixel: 0.95 },
  tall: { x: 0.5, z: -4.1, pixel: 0.85 }
}
/** How much wider than tall the field has to be for that. */
const WIDE = 1.8
/** How far above the middle of the ground the view is centered, in tiles. */
const VIEW_LIFT = 1.5
const MAX_LIFT = 3
const COLUMNS = 5

export type SceneParts = {
  /** The whole battle screen, cards and all. It takes the shaking. */
  screen: HTMLElement
  canvas: HTMLCanvasElement
  /** Holds the full-screen effects. Must come before the field. */
  fx: HTMLElement
  overlay: HTMLElement
  foeHud: HTMLElement
  partyHud: HTMLElement
  foeTarget: HTMLButtonElement
}

/** A baked picture. The browser keeps the file; each actor owns its texture. */
async function pictureOf(art: string) {
  const image = new Image()
  image.src = enemyUrl(art)
  await image.decode()
  return image
}

const slotPosition = (i: number, count: number) => {
  const rows = Math.ceil(count / COLUMNS)
  const row = Math.floor(i / COLUMNS)
  const inRow = row === rows - 1 ? count - row * COLUMNS : COLUMNS
  const offset = (i % COLUMNS) - (inRow - 1) / 2
  // Fan out a single row to show the weapons and faces on the larger stage.
  if (rows === 1) return [offset * Math.min(2.4, 8 / count), 1.8 - offset * 0.4] as const
  return [offset * 1.55, 1.2 + row * 1.55] as const
}

export type SceneStage = ReturnType<typeof createSceneStage>
export type StageSize = NonNullable<ReturnType<SceneStage['resize']>>

/** Places the actors, frames them in the camera and aligns the HTML targets with the stage. */
export function createSceneStage(parts: SceneParts, clock: SceneClock) {
  const { screen, overlay, foeTarget } = parts
  const offset = new Vector3(40, 34, 40)
  const shadowTexture = createShadowTexture()
  let disposed = false
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  camera.position.copy(offset)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()

  const spot = new Vector3()
  let width = 1
  let height = 1
  /** The canvas covers the whole battle screen. The actors keep to a frame inside it. */
  let screenHeight = 1
  /** How far down the screen that frame starts. */
  let headroom = 0

  let line: Actor[] = []
  let texelOnDevice = 1
  let party: readonly Unit[] = []
  let foe: Actor | null = null
  const target = new Vector3(0, 0, -0.6)
  const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
  let halfHeight = 1
  let lift = VIEW_LIFT
  let wantedLift = VIEW_LIFT
  let foeArt = ''
  /** Settles once the enemy asked for last is on stage. */
  let arrival: Promise<void> = Promise.resolve()
  const pictures = new Map<string, Promise<HTMLImageElement>>()
  const actors = new Map<string, Actor>()

  const foePlace = () => FOE_PLACE[width > height * WIDE ? 'wide' : 'tall']

  const partyRows = () => Math.max(1, Math.ceil(party.length / COLUMNS))

  // Shrink a crowd to keep faces visible. Snap to device pixels when there's room.
  const allySize = () => {
    const wanted = party.length > 12 ? 1.5 : party.length > 8 ? 1.75 : UNIT_PIXEL
    const pixels = wanted * texelOnDevice
    return (pixels < 1 ? pixels : Math.ceil(pixels - 0.25)) / texelOnDevice / UNIT_PIXEL
  }

  /** Keep whoever stays; the rest walk on or leave. A flash of insight moves nobody. */
  function setLine(next: readonly Unit[]) {
    const ids = next.map(({ id }) => rootOf(id))
    const before = party.map(({ id }) => rootOf(id))
    party = next
    if (ids.join() === before.join()) return
    const wanted = new Set(ids)
    for (const [id, actor] of actors) {
      if (!wanted.has(id)) {
        actor.dispose()
        actors.delete(id)
      }
    }
    const size = allySize()
    line = next.map((unit, i) => {
      const [x, z] = slotPosition(i, next.length)
      const actor = actors.get(ids[i])
      if (!actor) {
        const entrant = new Actor(
          textureOf(paintUnit(unit)),
          shadowTexture,
          camera,
          UNIT_PIXEL,
          0.5
        )
        actors.set(ids[i], entrant)
        scene.add(entrant.group)
        entrant.place(x, z)
        entrant.size = size
        entrant.group.scale.setScalar(0.01)
        void clock.tween(
          0.22,
          (t) => entrant.group.scale.setScalar(entrant.size * Math.max(0.01, ease(t))),
          'real'
        )
        return entrant
      }
      actor.size = size
      const from = actor.group.position.clone()
      const destination = actor.home.set(x, 0, z).clone()
      void clock.tween(
        0.2,
        (t) => {
          actor.group.position.lerpVectors(from, destination, ease(t))
          actor.group.position.y = Math.sin(t * Math.PI) * 0.35
        },
        'real'
      )
      return actor
    })
  }

  /**
   * Prefer whole device pixels and fit under the top edge. A tall enemy also moves
   * the view up, as far as the line at the front stays in sight.
   */
  function frameFoe() {
    let lift = VIEW_LIFT
    if (foe) {
      const place = foePlace()
      if (foe.home.x !== place.x) foe.place(place.x, place.z)
      const feet = foe.home.clone().sub(target).dot(up)
      // Leave space for the front row. Each additional row is 1.55 tiles closer.
      const front = 2.1 + (partyRows() - 1) * 1.55 * -up.z
      const limit = Math.min(MAX_LIFT, halfHeight - front)
      const available = halfHeight + limit - feet - 0.4
      const fit = (available * texelOnDevice) / (foe.height / foe.size)
      const wanted = Math.max(1, Math.ceil(place.pixel * texelOnDevice - 0.25))
      // Keep tall bosses legible when rounding down would halve their size.
      const fitted = Math.floor(fit) < fit * 0.75 ? fit : Math.floor(fit)
      foe.size = Math.min(wanted, fitted) / texelOnDevice
      lift = Math.max(VIEW_LIFT, feet + foe.height + 0.4 - halfHeight)
    }
    wantedLift = lift
  }

  function loadFoe(art: string) {
    let picture = pictures.get(art)
    if (!picture) {
      picture = pictureOf(art)
      pictures.set(art, picture)
      // A dropped connection may be back by the next battle.
      picture.catch(() => pictures.delete(art))
    }
    return picture
  }

  function removeFoe() {
    // Replacing the promise also invalidates a pending image decode.
    arrival = Promise.resolve()
    foeArt = ''
    foe?.dispose()
    foe = null
  }

  function setFoe(art: string) {
    if (art === foeArt) {
      if (foe) {
        foe.melt = 0
        foe.dim = 0
      }
      return arrival
    }
    removeFoe()
    foeArt = art
    // A → B → A can share one decoded image. Only the most recent request owns a sprite.
    const requested: Promise<void> = loadFoe(art).then(
      (image) => {
        if (disposed || arrival !== requested) return
        foe = new Actor(textureOfImage(image), shadowTexture, camera, 1, 0.8)
        frameFoe()
        sizeFoeTarget()
        scene.add(foe.group)
      },
      () => {
        if (arrival === requested) foeArt = ''
      }
    )
    arrival = requested
    return arrival
  }

  /** A point of the stage in the pixels of the battle screen, before any shaking. */
  function toScreen(at: Vector3) {
    const { x, y } = at.clone().project(camera)
    return { x: ((x + 1) * width) / 2, y: ((1 - y) * screenHeight) / 2 }
  }

  function sizeFoeTarget() {
    if (!foe) return
    const scale = height / (2 * halfHeight)
    foeTarget.style.width = `${foe.body.geometry.parameters.width * foe.size * scale}px`
    foeTarget.style.height = `${foe.height * scale}px`
  }

  // The sprite faces the camera and is anchored at its feet. Follow its actual
  // position during attacks, camera shake and form changes.
  let targetPosition = ''
  function placeFoeTarget() {
    let position = ''
    if (foe && foe.melt < 1) {
      spot.copy(foe.group.position).project(camera)
      const x = Math.round(((spot.x + 1) / 2) * width)
      const y = Math.round(((1 - spot.y) / 2) * screenHeight - headroom)
      position = `translate(${x}px, ${y}px)`
    }
    if (position === targetPosition) return
    targetPosition = position
    foeTarget.style.transform = position
    foeTarget.style.visibility = position ? 'visible' : 'hidden'
  }

  function look() {
    // Frame the actors above the lineup, but draw the sky over them and the ground behind it.
    const tiles = (2 * halfHeight) / height
    camera.top = halfHeight + lift + headroom * tiles
    camera.bottom = camera.top - screenHeight * tiles
    camera.updateProjectionMatrix()
    sizeFoeTarget()
  }

  function resize() {
    // Measure the screen at rest, not in the middle of a shake.
    screen.style.transform = ''
    const box = overlay.getBoundingClientRect()
    if (!box.width || !box.height) return
    width = box.width
    height = box.height
    const whole = screen.getBoundingClientRect()
    screenHeight = whole.height
    headroom = box.top - whole.top
    const ratio = Math.min(window.devicePixelRatio || 1, 3)
    // Crop the outer tiles on phones. The sprites still snap to whole device pixels.
    const rows = partyRows()
    const perTile = Math.min(width / (rows === 4 ? 16.5 : 13.5), height / (8.6 + rows * 0.6))
    const texel = perTile / TEXELS
    texelOnDevice = texel * ratio
    const size = allySize()
    for (const actor of line) actor.size = size
    halfHeight = height / 2 / perTile
    frameFoe()
    lift = wantedLift
    camera.left = -width / 2 / perTile
    camera.right = width / 2 / perTile
    look()
    return { width, screenHeight, headroom, ratio, perTile }
  }

  function aim(dt: number) {
    if (lift !== wantedLift) {
      const near = Math.abs(wantedLift - lift) < 0.02
      lift = near ? wantedLift : lift + (wantedLift - lift) * Math.min(1, dt * 6)
      look()
    }
    camera.position.copy(offset).add(target)
  }

  function reset() {
    for (const actor of line) actor.reset()
    foe?.reset()
  }

  function dispose() {
    disposed = true
    for (const actor of actors.values()) actor.dispose()
    removeFoe()
    shadowTexture.dispose()
    pictures.clear()
  }

  return {
    scene,
    camera,
    up,
    right,
    get width() {
      return width
    },
    get screenHeight() {
      return screenHeight
    },
    get line() {
      return line
    },
    get party() {
      return party
    },
    get foe() {
      return foe
    },
    get foeArt() {
      return foeArt
    },
    get arrival() {
      return arrival
    },
    actorAt: (team: Team, slot: number) => (team === US ? line[slot] : foe),
    middle: (actor: Actor) => actor.group.position.clone().addScaledVector(up, actor.torso),
    toScreen,
    partyRows,
    setLine,
    setFoe,
    removeFoe,
    /** Fetch the later forms before they are needed. */
    preload: (arts: string[]) => {
      for (const art of arts) loadFoe(art).catch(() => {})
    },
    aim,
    placeFoeTarget,
    resize,
    reset,
    dispose
  }
}
