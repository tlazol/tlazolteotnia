import {
  type DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer
} from 'three'
import {
  enemyWeapon,
  finale,
  type Ink,
  impact,
  inks,
  PIXELS,
  prepare,
  recovery,
  shockwave,
  sparks,
  spell,
  statusInk,
  strike,
  trail,
  weapon
} from './battle-art.ts'
import { createBattleLayer } from './battle-layer.client.ts'
import { cleave, glory, halo, nova, rush, storm } from './burst-art.ts'
import { createBurstLayer } from './burst-layer.client.ts'
import { enemyUrl } from './enemy-art.ts'
import {
  type Battle,
  type BattleEvent,
  type Element,
  FOE,
  type Snapshot,
  type Team,
  US
} from './engine.ts'
import { createGround } from './ground.client.ts'
import { BIG, createFlashGate, createShaker, forceOf, HUGE } from './juice.ts'
import { createLens } from './lens.client.ts'
import { textureOf } from './pixel-texture.client.ts'
import { Pixels, rgb } from './pixels.ts'
import { SHATTER, shatter } from './shatter.client.ts'
import { skillArt } from './skill-art.ts'
import { statusArt, statusLook } from './status-effects.ts'
import { emblem } from './status-motion.ts'
import { type StatusId, statuses } from './statuses.ts'
import { createTally } from './tally.client.ts'
import { paintUnit, readLook, UNIT_PIXEL } from './unit-art.ts'
import type { Unit } from './units.ts'

/** Sprite pixels per tile. */
const TEXELS = 16
/** Stage pixels one pixel of an enemy covers, before rounding to whole device pixels. */
const FOE_PIXEL = 0.56
/** How far above the middle of the ground the view is centered, in tiles. */
const VIEW_LIFT = 1.5
const MAX_LIFT = 3
const COLUMNS = 5

export type Speed = { value: number }

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const fragmentShader = `
uniform sampler2D map;
uniform vec3 tint;
uniform vec4 condition;
uniform float flash;
uniform float dim;
uniform float melt;
uniform bool activeAlly;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) {
    if (!activeAlly) discard;
    vec2 dx = vec2(1.0 / float(textureSize(map, 0).x), 0.0);
    vec2 dy = vec2(0.0, 1.0 / float(textureSize(map, 0).y));
    if (texture2D(map, vUv + dx).a + texture2D(map, vUv - dx).a +
        texture2D(map, vUv + dy).a + texture2D(map, vUv - dy).a < 0.5) discard;
    c.rgb = vec3(1.0, 0.84, 0.3);
  }
  if (melt > 0.0 && hash(floor(vUv * 64.0)) < melt) discard;
  float brightness = dot(c.rgb, vec3(0.3, 0.59, 0.11));
  vec3 dyed = mix(c.rgb, condition.rgb * brightness, condition.a);
  vec3 color = mix(dyed, tint, flash);
  gl_FragColor = vec4(mix(color, vec3(0.09, 0.16, 0.16), dim), 1.0);
  #include <colorspace_fragment>
}`

/** A baked picture. The browser keeps the file; each actor owns its texture. */
async function pictureOf(art: string) {
  const image = new Image()
  image.src = enemyUrl(art)
  await image.decode()
  return image
}
function textureOfImage(image: HTMLImageElement) {
  const texture = new Texture(image)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

const ease = (t: number) => 1 - (1 - t) ** 3

type ActorPicture = Texture<{ width: number; height: number }>

const clearLook = statusLook({})

class Actor {
  readonly group = new Group()
  readonly body: Mesh<PlaneGeometry, ShaderMaterial>
  readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly fullHeight: number
  look = clearLook
  readonly applying = new Map<StatusId, number>()
  private zoom = 1
  readonly phase = Math.random() * 6
  home = new Vector3()
  /** Knocked back along the camera's right, in tiles. */
  kick = 0
  /** Lifted off its spot by the ground, in tiles. */
  hop = 0
  /** Flattened by a blow, 0 to 1. */
  squash = 0
  constructor(
    readonly picture: ActorPicture,
    shadowTexture: DataTexture,
    camera: OrthographicCamera,
    /** How many of the stage's pixels one pixel of the picture covers. */
    pixel: number,
    /** The shadow's width, as a share of the picture's. */
    shade: number
  ) {
    const width = (picture.image.width * pixel) / TEXELS
    this.fullHeight = (picture.image.height * pixel) / TEXELS
    const geometry = new PlaneGeometry(width, this.fullHeight)
    geometry.translate(0, this.fullHeight / 2, 0)
    this.body = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          map: { value: picture },
          tint: { value: [1, 1, 1] },
          condition: { value: clearLook.tint },
          flash: { value: 0 },
          dim: { value: 0 },
          melt: { value: 0 },
          activeAlly: { value: false }
        }
      })
    )
    this.body.quaternion.copy(camera.quaternion)
    this.shadow = new Mesh(
      new PlaneGeometry(width * shade, width * shade),
      new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.position.y = 0.02
    this.group.add(this.shadow, this.body)
  }
  get height() {
    return this.fullHeight * this.zoom
  }
  get size() {
    return this.zoom
  }
  set size(value: number) {
    this.zoom = value
    this.group.scale.setScalar(value)
  }
  set active(value: boolean) {
    // Keep the acting ally in front of the waiting rows.
    this.body.renderOrder = value ? 1 : 0
    this.body.material.depthTest = !value
    this.body.material.uniforms.activeAlly.value = value
  }
  set flash(value: number) {
    this.body.material.uniforms.flash.value = value
  }
  tint(color: string) {
    this.body.material.uniforms.tint.value = rgb(color).map((v) => (v / 255) ** 2.2)
  }
  set dim(value: number) {
    this.body.material.uniforms.dim.value = value
  }
  get melt(): number {
    return this.body.material.uniforms.melt.value
  }
  set melt(value: number) {
    this.body.material.uniforms.melt.value = value
  }
  /** `breath` is the idle stretch of the body. */
  pose(right: Vector3, breath: number) {
    this.body.position.copy(right).multiplyScalar(this.kick / this.zoom)
    this.body.position.y += this.hop / this.zoom
    this.shadow.position.y = 0.02 + this.hop / this.zoom
    const { tint, scale, still } = this.look
    this.body.material.uniforms.condition.value = tint
    this.body.scale.set(
      scale * (1 + this.squash * 0.35),
      scale * (still ? 1 : breath) * (1 - this.squash * 0.3),
      1
    )
  }
  place(x: number, z: number) {
    this.home.set(x, 0, z)
    this.group.position.copy(this.home)
  }
  dispose() {
    this.group.removeFromParent()
    this.body.geometry.dispose()
    this.body.material.uniforms.map.value.dispose()
    this.body.material.dispose()
    this.shadow.geometry.dispose()
    this.shadow.material.dispose()
  }
}

export type BattleScene = ReturnType<typeof createBattleScene>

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

export function createBattleScene(parts: SceneParts, speed: Speed) {
  const { screen, canvas, fx, overlay, foeHud, partyHud, foeTarget } = parts
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  camera.position.set(40, 34, 40)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const shadowPixels = new Pixels(24, 24)
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++)
      if (((x - 11.5) / 11) ** 2 + ((y - 11.5) / 11) ** 2 < 1)
        shadowPixels.set(x, y, [16, 18, 40], 90)
  const shadowTexture = textureOf(shadowPixels)

  const ground = createGround(scene)

  // ---- Actors ----------------------------------------------------------------
  let line: Actor[] = []
  let texelOnDevice = 1
  let ids: string[] = []
  let party: Unit[] = []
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

  const partyRows = () => Math.max(1, Math.ceil(ids.length / COLUMNS))

  const slotPosition = (i: number, count: number) => {
    const rows = Math.ceil(count / COLUMNS)
    const row = Math.floor(i / COLUMNS)
    const inRow = row === rows - 1 ? count - row * COLUMNS : COLUMNS
    const offset = (i % COLUMNS) - (inRow - 1) / 2
    // Fan out a single row to show the weapons and faces on the larger stage.
    if (rows === 1) return [offset * Math.min(2.4, 8 / count), 1.8 - offset * 0.4] as const
    return [offset * 1.55, 1.2 + row * 1.55] as const
  }

  // Shrink a crowd to keep faces visible. Snap to device pixels when there's room.
  const allySize = () => {
    const wanted = ids.length > 12 ? 1.5 : ids.length > 8 ? 1.75 : UNIT_PIXEL
    const pixels = wanted * texelOnDevice
    return (pixels < 1 ? pixels : Math.ceil(pixels - 0.25)) / texelOnDevice / UNIT_PIXEL
  }

  /** Keep whoever stays; the rest walk on or leave. */
  function setLine(next: Unit[]) {
    const wanted = next.map((unit) => unit.id)
    if (wanted.join() === ids.join()) return
    const rows = partyRows()
    ids = wanted
    party = next
    if (rows !== partyRows()) resize()
    for (const [id, actor] of actors)
      if (!wanted.includes(id)) {
        actor.dispose()
        actors.delete(id)
      }
    line = next.map((unit, i) => {
      const [x, z] = slotPosition(i, next.length)
      let actor = actors.get(unit.id)
      if (!actor) {
        actor = new Actor(textureOf(paintUnit(unit)), shadowTexture, camera, UNIT_PIXEL, 0.5)
        actors.set(unit.id, actor)
        scene.add(actor.group)
        actor.place(x, z)
        actor.size = allySize()
        actor.group.scale.setScalar(0.01)
        const grown = actor
        tween(0.22, (t) => grown.group.scale.setScalar(grown.size * Math.max(0.01, ease(t))), true)
      } else {
        actor.size = allySize()
        const from = actor.group.position.clone()
        actor.home.set(x, 0, z)
        const moving = actor
        const target = actor.home.clone()
        tween(
          0.2,
          (t) => {
            moving.group.position.lerpVectors(from, target, ease(t))
            moving.group.position.y = Math.sin(t * Math.PI) * 0.35
          },
          true
        )
      }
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
      const feet = foe.home.clone().sub(target).dot(up)
      // Leave space for the front row. Each additional row is 1.55 tiles closer.
      const front = 2.1 + (partyRows() - 1) * 1.55 * -up.z
      const limit = Math.min(MAX_LIFT, halfHeight - front)
      const available = halfHeight + limit - feet - 0.4
      const fit = (available * texelOnDevice) / (foe.height / foe.size)
      const wanted = Math.max(1, Math.ceil(FOE_PIXEL * texelOnDevice - 0.25))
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

  function setFoe(art: string) {
    if (art === foeArt) {
      if (foe) {
        foe.melt = 0
        foe.dim = 0
      }
      return arrival
    }
    foe?.dispose()
    foe = null
    foeArt = art
    arrival = loadFoe(art).then(
      (image) => {
        if (disposed || foeArt !== art) return
        foe = new Actor(textureOfImage(image), shadowTexture, camera, 1, 0.8)
        foe.place(0, -4.4)
        frameFoe()
        placeHud()
        scene.add(foe.group)
      },
      () => {
        if (foeArt === art) foeArt = ''
      }
    )
    return arrival
  }

  // ---- Combat playback ---------------------------------------------------------
  let generation = 0
  let acting = 0
  let side: Team = 0
  let shot = 0
  const spot = new Vector3()
  let width = 1
  let height = 1
  let canvasHeight = 1
  /** Where the canvas starts on the battle screen. */
  let canvasTop = 0
  let screenHeight = 1

  type Tween = {
    at: number
    span: number
    run: (t: number) => void
    done: () => void
    own: boolean
  }
  let tweens: Tween[] = []
  /** Seconds at normal speed; lineup moves ignore the battle speed. */
  function tween(span: number, run: (t: number) => void, own = false) {
    return new Promise<void>((done) => tweens.push({ at: 0, span, run, done, own }))
  }
  const wait = (span: number) => tween(span, () => {})
  const layer = createBattleLayer(overlay, camera, tween, calm)
  const { paint } = layer

  // What the whole screen does when a blow lands.
  const gloom = document.createElement('div')
  gloom.className = 'hi-gloom'
  fx.appendChild(gloom)
  const burst = createBurstLayer(fx, tween, calm)
  const tally = createTally(fx, calm)
  const lens = createLens(renderer)
  const shaker = createShaker()
  const flashes = createFlashGate()
  let clock = 0
  /** Seconds left of a freeze frame, and of slow motion. */
  let hold = 0
  let slow = 0
  /** The winning blow and what follows play at 2× at most, so their lights stay apart. */
  let closing = false
  /** How dark the world behind the fighters is, and where that is heading. */
  let dark = 0
  let dusk = 0
  let most: [number, number] = [1, 1]
  let formHp: number[] = []
  /** Whether this turn wins the battle. */
  let deciding = false
  let chain = 0
  // The party shares its conditions. Dye the whole line, but draw the moving
  // signs only once, on the ally at the front.
  function carry(amounts?: Snapshot['statuses']) {
    const allies = amounts ? statusLook(amounts[US]) : clearLook
    const caster = line[acting]
    if (caster && allies.combo > 1 && allies.combo > caster.look.combo)
      showStatus(caster, 'combo', 0.32, 0.58)
    for (const actor of line) actor.look = allies
    if (foe) foe.look = amounts ? statusLook(amounts[FOE]) : clearLook
  }
  let blast: ReturnType<typeof shatter> | null = null
  const actorOf = (team: Team) => (team === 0 ? line[acting] : foe)
  // The bodies are billboards. Measure along the camera's up axis, not world Y.
  const torso = (actor: Actor) => actor.height * actor.look.scale * 0.42
  const middle = (actor: Actor) => actor.group.position.clone().addScaledVector(up, torso(actor))
  const sizeOf = (actor: Actor) => Math.min(1.4, Math.max(1.1, actor.height / 3.5))

  function reset() {
    // Skip can land in a flight, a form change, or the victory animation.
    generation++
    for (const item of tweens) item.done()
    tweens = []
    layer.reset()
    burst.reset()
    tally.reset()
    lens.reset()
    shaker.reset()
    ground.reset()
    blast?.dispose()
    blast = null
    hold = slow = dark = dusk = chain = 0
    closing = deciding = false
    carry()
    screen.style.transform = ''
    foeHud.style.transform = partyHud.style.transform = ''
    for (const actor of [...line, foe]) {
      if (!actor) continue
      actor.active = false
      actor.dim = 0
      actor.melt = 0
      actor.flash = 0
      actor.kick = actor.hop = actor.squash = 0
      actor.group.scale.setScalar(actor.size)
      actor.group.position.copy(actor.home)
    }
  }

  function pop(actor: Actor, text: string, kind: string, icon?: StatusId, force = 0) {
    layer.pop(middle(actor), actor === foe, text, kind, icon, force)
  }

  function flash(actor: Actor, ink: Ink, strength: number, recoil = 0) {
    if (calm) return
    actor.tint(ink[2].slice(1))
    void tween(0.19 + recoil * 0.14, (t) => {
      actor.flash = (1 - t) * strength
      actor.kick = Math.sin(t * Math.PI) * (1 - t) * recoil * (actor === foe ? 4 : -4)
      actor.squash = Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t) * Math.min(1, recoil * 2)
    })
  }

  /** A point of the stage in the pixels of the battle screen, before any shaking. */
  function toScreen(at: Vector3) {
    const { x, y } = at.clone().project(camera)
    return { x: ((x + 1) * width) / 2, y: canvasTop + ((1 - y) * canvasHeight) / 2 }
  }
  const lensHit = (at: Vector3, force: number, inward = false) => {
    const { x, y } = at.clone().project(camera)
    lens.hit((x + 1) / 2, (y + 1) / 2, force, inward)
  }

  function jolt(team: Team, force: number) {
    const plate = team === FOE ? foeHud : partyHud
    void tween(0.3, (t) => {
      const swing = Math.sin(t * Math.PI * 7) * (1 - t) ** 2 * (4 + force * 16)
      plate.style.transform =
        t < 1 ? `translate(${swing}px, ${-swing * 0.4}px) scale(${1 + force * 0.16 * (1 - t)})` : ''
    })
  }

  /**
   * The whole screen answers a blow: freeze frame, shake, sparks, a wave in the ground. Bright
   * light also has to pass the flash gate, so a fast combo cannot strobe. In between, the hits
   * feed a steady ball of light. Returns whether this blow may light up.
   */
  function crash(
    target: Actor,
    ink: Ink,
    force: number,
    { element, slash, reverse = false }: { element?: Element; slash?: boolean; reverse?: boolean }
  ) {
    if (calm) return false
    const at = middle(target)
    const point = toScreen(at)
    const ours = target !== foe
    const lean = ours ? -1 : 1
    shaker.hit(force, lean, -0.5)
    hold = Math.max(hold, (0.025 + 0.13 * force) / (1 + chain * 0.25))
    dusk = Math.max(dusk, Math.min(1, force * 1.5))
    lensHit(at, force, element === 'dark')
    ground.strike(target.group.position, force)
    burst.splash(point, ink, force, element, lean)
    jolt(ours ? US : FOE, force)
    if (chain) burst.feed(point, ink, Math.min(0.85, 0.22 + chain * 0.07 + force * 0.4))
    // Nothing may use up the light just before the winning blow.
    const saving = deciding && side === US && !ours && force < 1
    if (saving || !flashes(clock, closing)) return false
    burst.paint(point, 0.4, (c, t, reach) => halo(c, t, ink, reach * (0.1 + 0.42 * force)))
    if (ours) burst.rim('#ff1230', 0.25 + force * 0.75)
    else burst.rim(ink[1], force * 0.7)
    if (force < BIG) return true
    burst.paint(point, 0.5, (c, t, reach) => nova(c, t, ink, reach * (0.16 + 0.42 * force)))
    burst.paint(point, 0.42, (c, t, reach) => rush(c, t, ink, reach))
    if (element === 'bolt') burst.paint(point, 0.5, (c, t, reach) => storm(c, t, ink, reach))
    if (element === 'holy')
      burst.paint(point, 0.7, (c, t, reach) => glory(c, t, [ink[1], ink[2]], reach))
    const angle = reverse ? 0.62 : -0.62
    if (slash) burst.paint(point, 0.46, (c, t, reach) => cleave(c, t, ink, reach, angle))
    if (force < HUGE) return true
    burst.flash(ink[2], 0.5)
    lens.rush(force)
    lens.burnOut(0.07)
    if (slash) lens.sever(angle, force)
    return true
  }

  function fly(from: Actor, to: Actor, ink: Ink, arc: number, id?: StatusId) {
    const start = middle(from)
    const delta = middle(to).sub(start)
    const dx = delta.dot(right) * PIXELS
    const dy = -delta.dot(up) * PIXELS
    return paint(start, 0.14, (c, t) => {
      trail(c, t, ink, dx, dy, arc)
      if (id) emblem(c, id, dx * t, dy * t - arc * Math.sin(t * Math.PI), 36)
    })
  }

  function showStatus(actor: Actor, id: StatusId, span: number, scale = sizeOf(actor)) {
    const floor = (torso(actor) * PIXELS) / scale
    const draw = statusArt[id]
    const ink = statusInk(id)
    void paint(
      () => middle(actor),
      span,
      (c, t) => {
        // Crossfade into the resting mark instead of stacking two ice cages, etc.
        actor.applying.set(id, Math.max(0, 1 - (1 - t) * 2.6))
        draw(c, t, ink, floor)
      },
      scale
    )
  }

  async function attack(
    event: Extract<BattleEvent, { type: 'hit' }>,
    land: () => void,
    mine: number
  ) {
    const target = actorOf(event.team)
    if (!target) return land()
    const caster = actorOf(side)
    const mirror = event.result === 'reflected' ? actorOf(event.team === 0 ? 1 : 0) : null
    const style = side === 1 ? enemyWeapon(foeArt) : weapon(readLook(party[acting].look).gear)
    const ink = event.element ? inks[event.element] : side === 1 ? inks.foe : inks.blade
    const reverse = shot++ % 2 === 1
    // Each further hit of a combo lands a little harder and comes a little sooner.
    const lethal = event.hp === 0 && event.amount > 0
    const force = lethal
      ? 1
      : event.amount && Math.min(1, forceOf(event.amount, most[event.team]) + chain * 0.035)
    const big = force >= BIG
    const scale = sizeOf(target) * (1 + force * 0.75)
    const at = middle(target)
    if (mirror) {
      if (caster && caster !== mirror) await fly(caster, mirror, ink, 26)
      if (mine !== generation) return
      pop(mirror, '反射', 'is-word', 'reflect')
      showStatus(mirror, 'reflect', 0.44)
      await fly(mirror, target, ink, -18)
    } else if (caster && caster !== target) {
      if (!event.physical || style === 'shot')
        await fly(caster, target, ink, event.physical ? 0 : 32)
      else if (!calm) {
        const origin = caster.group.position.clone()
        const lunge = target.group.position
          .clone()
          .sub(origin)
          .multiplyScalar(side === 1 ? 0.24 + force * 0.24 : 0.5 + force * 0.32)
        await tween(0.08, (t) => caster.group.position.copy(origin).addScaledVector(lunge, t * t))
        if (mine !== generation) return
        void tween(0.12, (t) =>
          caster.group.position.copy(origin).addScaledVector(lunge, 1 - ease(t))
        )
      }
    }
    if (mine !== generation) return
    land()
    if (event.result === 'miss') {
      const by = event.by
      const affected = by && statuses[by].kind === 'debuff' && caster ? caster : target
      if (by) showStatus(affected, by, 0.36, sizeOf(affected) * 0.8)
      pop(affected, by === 'blind' ? 'ミス' : event.terms[0], 'is-word', by)
      if (calm || by !== 'evade') return wait(0.22)
      const origin = target.group.position.clone()
      return tween(0.22, (t) =>
        target.group.position
          .copy(origin)
          .addScaledVector(right, Math.sin(t * Math.PI) * (target === foe ? 1 : -1))
      )
    }
    const guarded = event.by === 'barrier'
    const element = event.element
    if (guarded) showStatus(target, 'barrier', 0.38)
    let lit = false
    if (lethal) decide()
    if (event.amount) {
      lit = crash(target, ink, force, {
        element,
        slash: event.physical && (style === 'slash' || style === 'claw'),
        reverse
      })
      if (lit && (big || side === 1))
        void paint(at, 0.43, (c, t) => shockwave(c, t, ink), 1 + force * 0.6)
      void paint(
        at,
        big ? 0.6 : 0.43,
        (c, t) => {
          if (element) spell(c, t, element)
          if (event.physical) {
            strike(c, t, ink, style, reverse)
            if (lit && big && style === 'slash') strike(c, t, ink, style, !reverse)
          }
        },
        lit ? scale : sizeOf(target) * 0.8
      )
      if (lit)
        void paint(
          at,
          big ? 0.32 : 0.21,
          (c, t) => impact(c, t, ink, big),
          scale * (element ? 0.62 : 0.82)
        )
      flash(target, ink, lit ? 0.54 + force * 0.4 : 0.2, 0.16 + force * 0.5)
      if (event.team === FOE) tally.hit(event.amount)
    }
    void paint(
      at,
      big ? 0.74 : 0.53,
      (c, t) => sparks(c, t, guarded ? inks.ice : ink, big ? 48 : 26, big ? 158 : 129),
      lit ? scale : scale * 0.7
    )
    pop(
      target,
      String(event.amount),
      `is-damage${big ? ' is-big' : ''}${force >= HUGE ? ' is-huge' : ''}${event.team === 0 ? ' is-ours' : ''}`,
      guarded ? 'barrier' : undefined,
      force
    )
    const rest = big ? 0.3 + force * 0.16 : element ? 0.24 : 0.17
    return wait(Math.max(0.08, rest * 0.88 ** chain++))
  }

  /** Resolve when the next event may start. HP and sound follow contact. */
  async function show(
    event: BattleEvent,
    art: (form: number) => string,
    contact: () => void,
    following?: BattleEvent
  ) {
    const land = () => {
      if (event.type !== 'form') carry(event.statuses)
      contact()
    }
    const mine = generation
    await arrival
    if (mine !== generation) return
    if (event.type === 'hit') return attack(event, land, mine)
    if (
      event.type === 'status' &&
      !event.by &&
      event.team !== side &&
      statuses[event.status].kind === 'debuff'
    ) {
      const caster = actorOf(side)
      const victim = actorOf(event.team)
      if (caster && victim) await fly(caster, victim, statusInk(event.status), 22, event.status)
      if (mine !== generation) return
      if (victim) burst.gather(toScreen(middle(victim)), statusInk(event.status), 12)
    }
    land()
    if (event.type === 'form') {
      const old = foe
      if (old) {
        void paint(middle(old), 0.69, (c, t) => finale(c, t, inks.dark))
        await explode(old, inks.dark, 0.55)
      }
      if (mine !== generation) return
      await setFoe(art(event.form))
      const next = foe as Actor | null
      if (!next || mine !== generation) return
      carry(event.statuses)
      await tween(0.35, (t) => {
        next.group.position.y = calm ? 0 : (1 - t * t) * 7
      })
      if (mine !== generation) return
      most[FOE] = formHp[event.form] ?? most[FOE]
      flash(next, inks.holy, 0.5, 0.36)
      crash(next, inks.foe, 0.8, {})
      void paint(next.home, 0.58, (c, t) => {
        prepare(c, t, true)
        sparks(c, t, inks.foe, 36, 155)
      })
      return wait(0.32)
    }
    if (event.type === 'act') {
      acting = event.slot
      side = event.team
      shot = chain = 0
    }
    const actor = actorOf(event.team)
    if (!actor) return
    const at = middle(actor)
    const scale = sizeOf(actor)
    switch (event.type) {
      case 'act': {
        const enemy = event.team === 1
        if (!enemy) actor.active = true
        const from = actor.home
        const to = enemy ? from.clone().add(new Vector3(0, 0, 1.1)) : new Vector3(-1.55, 0, -0.85)
        const interrupted =
          following?.type === 'blocked' || (following?.type === 'note' && following.by === 'frog')
        const move = tween(enemy ? 0.25 : 0.2, (t) => {
          actor.group.position.lerpVectors(from, to, calm ? 1 : ease(t))
          if (!calm && !interrupted)
            actor.group.position.y = Math.sin(t * Math.PI) * (enemy ? 0.32 : 0.95)
        })
        if (!interrupted) {
          const skill = enemy ? event.name : party[acting].id
          const floor = (torso(actor) * PIXELS) / scale
          if (skill)
            void paint(
              () => middle(actor),
              enemy ? 0.55 : 0.45,
              (c, t) => skillArt(c, t, skill, enemy, floor),
              scale
            )
        }
        await move
        if (mine !== generation) return
        if (enemy && event.name) pop(actor, event.name, 'is-name')
        if (enemy && !interrupted) flash(actor, inks.foe, 0.24)
        return wait(enemy ? 0.18 : 0.1)
      }
      case 'hurt': {
        const lethal = event.hp === 0
        const blown = event.by === 'bomb' || event.by === 'doom'
        const force = lethal
          ? 1
          : Math.min(1, forceOf(event.amount, most[event.team]) * (blown ? 1.3 : 0.8))
        const heavy = blown || force >= BIG
        const ink = event.by === 'pay' ? inks.foe : statusInk(event.by)
        if (event.by !== 'pay')
          showStatus(actor, event.by, heavy ? 0.65 : 0.42, scale * (heavy ? 1 : 0.74))
        if (blown || event.by === 'pay')
          void paint(
            at,
            blown ? 0.56 : 0.35,
            (c, t) => {
              if (blown) spell(c, t, event.by === 'bomb' ? 'fire' : 'dark')
              sparks(c, t, ink, blown ? 28 : 10, blown ? 105 : 50)
            },
            scale
          )
        flash(actor, ink, 0.5, 0.07 + force * 0.4)
        if (lethal) decide()
        crash(actor, ink, force, {
          element: ink === inks.fire ? 'fire' : ink === inks.dark ? 'dark' : undefined
        })
        if (event.team === FOE) tally.hit(event.amount)
        pop(
          actor,
          String(event.amount),
          `is-damage is-tick${heavy ? ' is-big' : ''}${force >= HUGE ? ' is-huge' : ''}${event.team === 0 ? ' is-ours' : ''}`,
          event.by === 'pay' ? undefined : event.by,
          force
        )
        return wait(heavy ? 0.4 : 0.2)
      }
      case 'heal':
      case 'status': {
        const id = event.by ?? (event.type === 'status' ? event.status : undefined)
        const ink = id ? statusInk(id) : inks.heal
        if (id) showStatus(actor, id, 0.59)
        else {
          const floor = (torso(actor) * PIXELS) / scale
          void paint(at, 0.59, (c, t) => recovery(c, t, floor), scale)
        }
        if (!calm) {
          flash(actor, ink, 0.22)
          if (id && statuses[id].kind === 'debuff') lensHit(at, 0.15, true)
          else {
            const foot = toScreen(actor.group.position)
            burst.rise(foot, ink, 16, Math.max(14, width * 0.035), 0.32)
            ground.strike(actor.group.position, 0.1)
          }
        }
        if (event.type === 'heal') pop(actor, `+${event.amount}`, 'is-heal', event.by)
        else {
          const spec = statuses[event.status]
          const text = event.by ? `${spec.name}減少` : spec.name
          pop(actor, text, `is-mark is-${event.by ? 'debuff' : spec.kind}`, id)
        }
        return wait(0.3)
      }
      case 'resist':
        showStatus(actor, event.by, 0.46)
        pop(actor, `${statuses[event.by].name}で無効`, 'is-word', event.by)
        return wait(0.28)
      case 'blocked':
        showStatus(actor, event.by, 0.56)
        pop(actor, `${statuses[event.by].name}で行動不可`, 'is-word', event.by)
        return wait(0.4)
      case 'note':
        if (event.by) showStatus(actor, event.by, 0.48)
        else void paint(at, 0.48, (c, t) => sparks(c, t, inks.holy, 18, 82), scale)
        pop(actor, event.text, 'is-word', event.by)
        return wait(0.32)
    }
  }

  /** Burst a beaten enemy into its own pixels. */
  function explode(actor: Actor, ink: Ink, force: number) {
    if (calm)
      return tween(0.45, (t) => {
        actor.melt = t
      })
    const { width: wide, height: tall } = actor.body.geometry.parameters
    blast?.dispose()
    // The pieces outlive the actor when the next form takes its place.
    const pieces = shatter(actor.picture, wide, tall)
    blast = pieces
    pieces.mesh.position.copy(actor.group.position)
    pieces.mesh.quaternion.copy(camera.quaternion)
    pieces.mesh.scale.setScalar(actor.size)
    scene.add(pieces.mesh)
    actor.melt = 1
    crash(actor, ink, force, {})
    void tween(SHATTER, (t) => {
      pieces.time.value = t * SHATTER
      if (t < 1 || blast !== pieces) return
      pieces.dispose()
      blast = null
    })
    return wait(0.32)
  }

  /** Learn how much HP each side has, to tell a scratch from a heavy blow. */
  function begin(battle: Battle) {
    formHp = battle.forms.map((form) => form.hp)
    most = [battle.hp, formHp[0]]
  }
  function startTurn(wins: boolean) {
    deciding = wins
  }
  /** Slow motion for the blow that wins, but not for one that only ends a form. */
  function decide() {
    if (!deciding || calm) return
    slow = 0.28
    closing = true
  }

  /** Whoever has acted steps back into the line. */
  async function endTurn(slot: number, after: Snapshot) {
    carry(after.statuses)
    burst.alarm = after.hp[US] > 0 && after.hp[US] <= most[US] * 0.3
    const moves: Promise<void>[] = []
    for (const [who, dim] of [
      [line[slot], 0.45],
      [foe, 0]
    ] as const) {
      if (!who) continue
      const from = who.group.position.clone()
      if (from.distanceTo(who.home) < 0.01) continue
      moves.push(
        tween(0.16, (t) => {
          who.group.position.lerpVectors(from, who.home, calm ? 1 : t)
          who.dim = dim * t
          if (t === 1) who.active = false
        })
      )
    }
    await Promise.all(moves)
  }
  function newRound() {
    for (const actor of line) actor.dim = 0
  }

  /** `land` marks the moment the outcome is seen: the explosion, or the party going down. */
  async function finish(won: boolean, skip: boolean, land: () => void) {
    const mine = generation
    await arrival
    if (mine !== generation) return
    if (skip) {
      land()
      if (won && foe) foe.melt = 1
      for (const actor of line) actor.dim = won ? 0 : 0.6
      return
    }
    burst.alarm = false
    carry()
    if (won && foe) {
      const fallen = foe
      const at = middle(fallen)
      if (!calm) {
        // It holds together for a moment, shaking harder and harder as light leaks out.
        dusk = 1.5
        fallen.tint(inks.holy[2].slice(1))
        burst.gather(toScreen(at), inks.holy, 56, 0.42)
        await tween(0.44, (t) => {
          fallen.kick = Math.sin(t * 95) * 0.34 * t
          fallen.flash = t * t
          fallen.squash = -0.5 * t * t
        })
        if (mine !== generation) return
        fallen.flash = fallen.kick = fallen.squash = 0
      }
      land()
      void paint(at, 0.45, (c, t) => finale(c, t, inks.holy), 1.2)
      await explode(fallen, inks.holy, 1)
      if (mine !== generation) return
      for (const [i, actor] of line.entries()) {
        actor.dim = 0
        if (!calm)
          void tween(0.9, (t) => {
            actor.group.position.y = Math.abs(Math.sin(t * Math.PI * 3 + i)) * 0.8 * (1 - t)
          })
      }
      await wait(0.6)
    } else {
      land()
      for (const actor of line) actor.dim = 0.6
      if (foe) void paint(foe.home, 0.48, (c, t) => prepare(c, t, true))
      if (calm) return wait(0.48)
      // The color drains out of the world.
      burst.rim('#ff1230', 1)
      dusk = 1.6
      await tween(0.8, (t) => {
        lens.gray = Math.min(0.9, t * 1.4)
      })
    }
  }

  // ---- The frame -------------------------------------------------------------
  const offset = new Vector3(40, 34, 40)
  // Anchor the gauge to the resting sprite, independent of attacks and camera shake.
  function placeHud() {
    if (!foe) return
    const home = foe.home.clone().sub(target)
    const scale = height / (2 * halfHeight)
    const top = home.dot(up) + foe.height + 0.3
    foeHud.style.setProperty('--foe-x', `${width / 2 + home.dot(right) * scale}px`)
    foeHud.style.setProperty('--foe-y', `${Math.min(height, height / 2 + (top - lift) * scale)}px`)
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
      const y = Math.round(((1 - spot.y) / 2) * canvasHeight)
      position = `translate(${x}px, ${y}px)`
    }
    if (position === targetPosition) return
    targetPosition = position
    foeTarget.style.transform = position
    foeTarget.style.visibility = position ? 'visible' : 'hidden'
  }

  function look() {
    camera.top = halfHeight + lift
    // Frame the actors above the lineup, but draw the ground behind it.
    camera.bottom = camera.top - 2 * halfHeight * (canvasHeight / height)
    camera.updateProjectionMatrix()
    placeHud()
  }
  function resize() {
    // Measure the screen at rest, not in the middle of a shake.
    screen.style.transform = ''
    const box = overlay.getBoundingClientRect()
    if (!box.width || !box.height) return
    width = box.width
    height = box.height
    const sheet = canvas.getBoundingClientRect()
    const whole = screen.getBoundingClientRect()
    canvasHeight = sheet.height
    canvasTop = sheet.top - whole.top
    screenHeight = whole.height
    burst.resize(whole.width, whole.height)
    const ratio = Math.min(window.devicePixelRatio || 1, 3)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, canvasHeight, false)
    // Crop the outer tiles on phones. The sprites still snap to whole device pixels.
    const rows = partyRows()
    const perTile = Math.min(width / (rows === 4 ? 16.5 : 13.5), height / (8.6 + rows * 0.6))
    const texel = perTile / TEXELS
    texelOnDevice = texel * ratio
    for (const actor of line) actor.size = allySize()
    halfHeight = height / 2 / perTile
    frameFoe()
    lift = wantedLift
    camera.left = -width / 2 / perTile
    camera.right = width / 2 / perTile
    look()
    layer.resize(perTile, canvasHeight)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(overlay)
  resize()

  let disposed = false
  let frame = 0
  let before = performance.now()
  function step(dt: number, now: number) {
    const fast = dt * (closing ? Math.min(2, speed.value) : speed.value)
    clock += dt
    // A freeze frame stops the fighters but never the shaking.
    hold = Math.max(0, hold - fast)
    slow = Math.max(0, slow - fast * 0.35)
    const pace = hold ? 0.03 : slow ? 0.3 : 1
    if (lift !== wantedLift) {
      const near = Math.abs(wantedLift - lift) < 0.02
      lift = near ? wantedLift : lift + (wantedLift - lift) * Math.min(1, dt * 6)
      look()
    }
    camera.position.copy(offset).add(target)
    if (!calm) sway(dt, fast)
    // Every sheet needs this frame's camera, including the shake.
    camera.updateMatrixWorld()
    layer.clear()
    burst.clear()
    foe?.applying.clear()
    for (const actor of line) actor.applying.clear()
    const live = tweens
    tweens = []
    for (const item of live) {
      item.at += item.own ? dt : fast * pace
      const t = Math.min(1, item.at / item.span)
      item.run(t)
      if (t < 1) tweens.push(item)
      else item.done()
    }
    tally.step(fast)
    if (!calm) {
      const drift = fast * Math.max(pace, 0.12)
      ground.step(drift)
      lens.step(dt * Math.max(1, speed.value * 0.6))
      burst.step(drift, dt)
    }
    for (const actor of line) {
      if (!calm) actor.hop = ground.liftAt(actor.group.position.x, actor.group.position.z)
      const sway = calm || Math.sin(now / 260 + actor.phase) > 0.2 ? 0 : -1 / 36
      actor.pose(right, 1 + sway)
    }
    if (foe) {
      if (!calm) foe.hop = ground.liftAt(foe.group.position.x, foe.group.position.z) * 0.6
      foe.pose(right, 1 + (calm ? 0 : Math.sin(now / 520) * 0.018))
    }
    showSigns(foe)
    showSigns(line[acting])
    lens.render(scene, camera)
    placeFoeTarget()
  }

  /** Shake the island and the whole screen around it, and dim the world for a heavy blow. */
  let shaken = false
  function sway(dt: number, fast: number) {
    const { x, y, roll, zoom } = shaker.step(dt)
    const still = !x && !y && !roll && !zoom
    if (!still || shaken) {
      const swing = Math.min(30, Math.max(13, width * 0.026))
      // Grow just enough to keep the edges of the screen out of sight.
      const cover =
        1 +
        2 * swing * Math.max(Math.abs(x) / width, Math.abs(y) / screenHeight) +
        Math.abs(roll) * 0.034 +
        zoom * 0.018
      screen.style.transform = still
        ? ''
        : `translate3d(${x * swing}px, ${y * swing}px, 0) rotate(${roll * 0.016}rad) scale(${cover})`
      camera.position.addScaledVector(right, -x * 0.32).addScaledVector(up, y * 0.32)
      camera.zoom = 1 + zoom * 0.13
      camera.updateProjectionMatrix()
      shaken = !still
    }
    // Night falls at once and lifts slowly, so a combo keeps it dark instead of flickering.
    dusk = Math.max(0, dusk - Math.min(fast, dt * 2) * 1.5)
    const wanted = Math.min(1, dusk)
    dark += (wanted - dark) * Math.min(1, dt * (wanted > dark ? 14 : 4))
    if (dark < 0.004) dark = 0
    const shade = (dark * 0.72).toFixed(2)
    if (gloom.style.opacity !== shade) {
      gloom.style.opacity = shade
      ground.dim = dark * 0.62
    }
  }

  // Stay attached during a lunge, knockback, ground wave or camera move. The
  // resting pose is also legible without motion or light.
  function showSigns(actor: Actor | null) {
    if (!actor?.look.visible || actor.melt) return
    const floor = torso(actor) * PIXELS
    const radius =
      actor.body.geometry.parameters.width * actor.size * actor.look.scale * PIXELS * 0.42
    spot.copy(actor.body.position)
    actor.group.localToWorld(spot).addScaledVector(up, torso(actor))
    layer.drawAt(
      spot,
      (c, time) => actor.look.draw(c, time, floor, radius, actor === foe, actor.applying),
      calm ? 0 : clock,
      camera.zoom
    )
  }

  function loop(now: number) {
    if (disposed) return
    frame = requestAnimationFrame(loop)
    step(Math.min(0.05, (now - before) / 1000), now)
    before = now
  }
  frame = requestAnimationFrame(loop)

  return {
    setTheme: ground.setTheme,
    setLine,
    begin,
    startTurn,
    /** Fetch the later forms before they are needed. */
    preload: (arts: string[]) => {
      for (const art of arts) loadFoe(art).catch(() => {})
    },
    setFoe,
    reset,
    show,
    endTurn,
    newRound,
    finish,
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      reset()
      for (const actor of actors.values()) actor.dispose()
      foe?.dispose()
      shadowTexture.dispose()
      ground.dispose()
      lens.dispose()
      overlay.replaceChildren()
      fx.replaceChildren()
      renderer.dispose()
      // Each stage owns its canvas. Release its WebGL slot on unmount, even
      // when the next battle starts before the browser collects this one.
      if (!canvas.isConnected) renderer.forceContextLoss()
    }
  }
}
