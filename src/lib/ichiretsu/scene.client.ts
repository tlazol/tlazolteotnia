import {
  BoxGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer
} from 'three'
import {
  aura,
  enemyWeapon,
  finale,
  type Ink,
  impact,
  inks,
  lock,
  PIXELS,
  prepare,
  shield,
  shockwave,
  sparks,
  spell,
  statusInk,
  strike,
  tick,
  trail,
  weapon
} from './battle-art.ts'
import { createBattleLayer } from './battle-layer.client.ts'
import { enemyUrl } from './enemy-art.ts'
import type { BattleEvent, Team } from './engine.ts'
import { mix, Pixels, type Rgb, ramp, rgb } from './pixels.ts'
import { type StatusId, statuses } from './statuses.ts'
import { type Look, paintUnit, readLook, UNIT_PIXEL } from './unit-art.ts'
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

type Tile = { top: string; side: string; accent: string; edge: string }
// Meadow, mossy forest, underground labyrinth, dragon keep, celestial throne.
const themes: Tile[] = [
  { top: '7fae56', side: '8a6440', accent: '96c264', edge: '5f8f48' },
  { top: '8a917c', side: '5d6358', accent: '74805f', edge: '667a50' },
  { top: '54799b', side: '29405b', accent: '6b9ec3', edge: '345779' },
  { top: '746782', side: '393156', accent: '967785', edge: '594062' },
  { top: '957ec6', side: '4b4181', accent: 'd9cbfc', edge: 'd9ac55' }
]

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const fragmentShader = `
uniform sampler2D map;
uniform vec3 tint;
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
  vec3 color = mix(c.rgb, tint, flash);
  gl_FragColor = vec4(mix(color, vec3(0.09, 0.16, 0.16), dim), 1.0);
  #include <colorspace_fragment>
}`

function textureOf(p: Pixels) {
  // Textures start at the bottom row; paintings start at the top.
  const flipped = new Uint8Array(p.data.length)
  const row = p.width * 4
  for (let y = 0; y < p.height; y++)
    flipped.set(p.data.subarray(y * row, (y + 1) * row), (p.height - 1 - y) * row)
  const texture = new DataTexture(flipped, p.width, p.height, RGBAFormat)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.needsUpdate = true
  return texture
}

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

class Actor {
  readonly group = new Group()
  readonly body: Mesh<PlaneGeometry, ShaderMaterial>
  readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly fullHeight: number
  private zoom = 1
  readonly phase = Math.random() * 6
  home = new Vector3()
  constructor(
    picture: Texture<{ width: number; height: number }>,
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

export function createBattleScene(
  canvas: HTMLCanvasElement,
  overlay: HTMLElement,
  foeHud: HTMLElement,
  foeTarget: HTMLButtonElement,
  speed: Speed
) {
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

  // ---- The ground ------------------------------------------------------------
  let ground: Group | null = null
  function setTheme(index: number) {
    if (ground) {
      ground.removeFromParent()
      ground.traverse((item) => {
        if (item instanceof Mesh) {
          item.geometry.dispose()
          for (const material of [item.material].flat()) {
            material.map?.dispose()
            material.dispose()
          }
        }
      })
    }
    ground = new Group()
    const theme = themes[index]
    const box = new BoxGeometry(1, 3, 1)
    const spots: [number, number, number, boolean][] = []
    for (let x = -4; x <= 4; x++)
      for (let z = -8; z <= 7; z++) {
        const edge = Math.max(Math.abs(x) - 3, Math.abs(z + 0.5) - 6.5)
        const roll = noise(x, z)
        if (edge > 0 && roll < 0.3) continue
        spots.push([x, z, edge > 0 ? (roll > 0.8 ? 0.25 : -0.25) : 0, edge > 0])
      }
    for (const rim of [false, true])
      for (const variant of [0, 1]) {
        const chosen = spots.filter(
          ([x, z, , edge]) => edge === rim && (noise(z, x) > 0.72 ? 1 : 0) === variant
        )
        if (!chosen.length) continue
        const top = new MeshBasicMaterial({
          map: textureOf(paintTile(rim ? theme.edge : theme.top, theme.accent, index, variant))
        })
        const lit = new MeshBasicMaterial({ map: textureOf(paintSide(theme.side, 0)) })
        const shade = new MeshBasicMaterial({ map: textureOf(paintSide(theme.side, 0.35)) })
        const mesh = new InstancedMesh(box, [shade, shade, top, top, lit, lit], chosen.length)
        const dummy = new Object3D()
        chosen.forEach(([x, z, y], i) => {
          dummy.position.set(x, y - 1.5, z)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
        })
        ground?.add(mesh)
      }
    scene.add(ground)
  }

  // ---- Actors ----------------------------------------------------------------
  let line: Actor[] = []
  let texelOnDevice = 1
  let ids: string[] = []
  let gear: Look['gear'][] = []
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
    gear = next.map((unit) => readLook(unit.look).gear)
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
  let shake = 0
  let acting = 0
  let side: Team = 0
  let shot = 0
  const spot = new Vector3()
  let width = 1
  let height = 1
  let canvasHeight = 1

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
  const actorOf = (team: Team) => (team === 0 ? line[acting] : foe)
  // The bodies are billboards. Measure along the camera's up axis, not world Y.
  const middle = (actor: Actor) =>
    actor.group.position.clone().addScaledVector(up, actor.height * 0.42)
  const sizeOf = (actor: Actor) => Math.min(1.4, Math.max(1.1, actor.height / 3.5))

  function reset() {
    // Skip can land in a flight, a form change, or the victory animation.
    generation++
    for (const item of tweens) item.done()
    tweens = []
    layer.reset()
    shake = 0
    for (const actor of [...line, foe]) {
      if (!actor) continue
      actor.active = false
      actor.dim = 0
      actor.melt = 0
      actor.flash = 0
      actor.body.position.set(0, 0, 0)
      actor.group.scale.setScalar(actor.size)
      actor.group.position.copy(actor.home)
    }
  }

  function pop(actor: Actor, text: string, kind: string, icon?: StatusId) {
    layer.pop(middle(actor), actor === foe, text, kind, icon)
  }

  function flash(actor: Actor, ink: Ink, strength: number, recoil = 0) {
    if (calm) return
    actor.tint(ink[2].slice(1))
    if (recoil) shake = Math.max(shake, recoil)
    void tween(0.19, (t) => {
      actor.flash = (1 - t) * strength
      const kick = (Math.sin(t * Math.PI) * (1 - t) * recoil * 3) / actor.size
      actor.body.position.copy(right).multiplyScalar(actor === foe ? kick : -kick)
    })
  }

  function fly(from: Actor, to: Actor, ink: Ink, arc: number) {
    const start = middle(from)
    const delta = middle(to).sub(start)
    const dx = delta.dot(right) * PIXELS
    const dy = -delta.dot(up) * PIXELS
    return paint(start, 0.14, (c, t) => trail(c, t, ink, dx, dy, arc))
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
    const style = side === 1 ? enemyWeapon(foeArt) : weapon(gear[acting])
    const ink = event.element ? inks[event.element] : side === 1 ? inks.foe : inks.blade
    const reverse = shot++ % 2 === 1
    const big = event.amount >= 60 || event.hp === 0
    const scale = sizeOf(target) * (big ? 1.22 : 1)
    const at = middle(target)
    if (mirror) {
      if (caster && caster !== mirror) await fly(caster, mirror, ink, 26)
      if (mine !== generation) return
      pop(mirror, '反射', 'is-word', 'reflect')
      void paint(middle(mirror), 0.44, (c, t) => shield(c, t, inks.ice))
      await fly(mirror, target, ink, -18)
    } else if (caster && caster !== target) {
      if (!event.physical || style === 'shot')
        await fly(caster, target, ink, event.physical ? 0 : 32)
      else if (!calm) {
        const origin = caster.group.position.clone()
        const lunge = target.group.position
          .clone()
          .sub(origin)
          .multiplyScalar(side === 1 ? 0.24 : 0.42)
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
      pop(target, event.terms[0] === '暗闇' ? 'ミス' : event.terms[0], 'is-word')
      void paint(at, 0.23, (c, t) => strike(c, t, inks.ice, 'thrust', reverse), 0.6)
      if (calm) return wait(0.2)
      const origin = target.group.position.clone()
      return tween(0.22, (t) =>
        target.group.position
          .copy(origin)
          .addScaledVector(right, Math.sin(t * Math.PI) * (target === foe ? 1 : -1))
      )
    }
    const guarded = event.terms.some((term) => term.startsWith('障壁－'))
    const element = event.element
    if (guarded) void paint(at, 0.38, (c, t) => shield(c, t, inks.ice), scale)
    if (event.amount) {
      if (big || side === 1) void paint(at, 0.43, (c, t) => shockwave(c, t, ink))
      void paint(
        at,
        big ? 0.6 : 0.43,
        (c, t) => {
          if (element) spell(c, t, element)
          if (event.physical) {
            strike(c, t, ink, style, reverse)
            if (big && style === 'slash') strike(c, t, ink, style, !reverse)
          }
        },
        scale
      )
      void paint(
        at,
        big ? 0.32 : 0.21,
        (c, t) => impact(c, t, ink, big),
        scale * (element ? 0.62 : 0.82)
      )
      flash(target, ink, big ? 0.8 : 0.54, big ? 0.38 : side === 1 ? 0.26 : 0.14)
    }
    void paint(
      at,
      big ? 0.74 : 0.53,
      (c, t) => sparks(c, t, guarded ? inks.ice : ink, big ? 48 : 26, big ? 158 : 129),
      scale
    )
    pop(
      target,
      String(event.amount),
      `is-damage${big ? ' is-big' : ''}${event.team === 0 ? ' is-ours' : ''}`,
      guarded ? 'barrier' : undefined
    )
    return wait(big ? 0.4 : element ? 0.26 : 0.18)
  }

  /** Resolve when the next event may start. HP and sound follow contact. */
  async function show(event: BattleEvent, art: (form: number) => string, land: () => void) {
    const mine = generation
    await arrival
    if (mine !== generation) return
    if (event.type === 'hit') return attack(event, land, mine)
    if (
      (event.type === 'status' || event.type === 'resist') &&
      event.team !== side &&
      statuses[event.status].kind === 'debuff'
    ) {
      const caster = actorOf(side)
      const victim = actorOf(event.team)
      if (caster && victim) await fly(caster, victim, statusInk(event.status), 22)
      if (mine !== generation) return
    }
    land()
    if (event.type === 'form') {
      const old = foe
      if (old) {
        void paint(middle(old), 0.69, (c, t) => finale(c, t, inks.dark))
        await tween(0.45, (t) => {
          old.melt = t
        })
      }
      if (mine !== generation) return
      await setFoe(art(event.form))
      const next = foe as Actor | null
      if (!next || mine !== generation) return
      await tween(0.35, (t) => {
        next.group.position.y = calm ? 0 : (1 - t * t) * 7
      })
      if (mine !== generation) return
      flash(next, inks.holy, 0.5, 0.36)
      void paint(next.home, 0.58, (c, t) => {
        prepare(c, t, true)
        sparks(c, t, inks.foe, 36, 155)
      })
      return wait(0.32)
    }
    if (event.type === 'act') {
      acting = event.slot
      side = event.team
      shot = 0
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
        void paint(to, enemy ? 0.49 : 0.38, (c, t) => prepare(c, t, enemy), scale)
        await tween(enemy ? 0.25 : 0.2, (t) => {
          actor.group.position.lerpVectors(from, to, calm ? 1 : ease(t))
          if (!calm) actor.group.position.y = Math.sin(t * Math.PI) * (enemy ? 0.32 : 0.95)
        })
        if (mine !== generation) return
        if (enemy && event.name) pop(actor, event.name, 'is-name')
        if (enemy) flash(actor, inks.foe, 0.36)
        return wait(enemy ? 0.18 : 0.1)
      }
      case 'hurt': {
        const heavy = event.by === 'bomb' || event.by === 'doom' || event.hp === 0
        const ink = event.by === 'pay' ? inks.foe : statusInk(event.by)
        void paint(at, heavy ? 0.65 : 0.4, (c, t) => tick(c, t, event.by), scale)
        flash(actor, ink, 0.5, heavy ? 0.35 : 0.07)
        pop(
          actor,
          String(event.amount),
          `is-damage is-tick${heavy ? ' is-big' : ''}${event.team === 0 ? ' is-ours' : ''}`,
          event.by === 'pay' ? undefined : event.by
        )
        return wait(heavy ? 0.36 : 0.2)
      }
      case 'heal':
      case 'status': {
        const id = event.type === 'heal' ? 'heal' : event.status
        const ink = id === 'heal' ? inks.heal : statusInk(id)
        const floor = (actor.height * 0.42 * PIXELS) / scale
        void paint(at, 0.61, (c, t) => aura(c, t, id, floor), scale)
        flash(actor, ink, 0.36)
        if (event.type === 'heal') pop(actor, `+${event.amount}`, 'is-heal')
        else {
          const spec = statuses[event.status]
          pop(actor, spec.name, `is-mark is-${spec.kind}`, event.status)
        }
        return wait(0.3)
      }
      case 'resist':
        void paint(at, 0.46, (c, t) => shield(c, t, inks.ice), scale)
        pop(actor, `${statuses[event.by].name}で無効`, 'is-word', event.by)
        return wait(0.28)
      case 'blocked':
        void paint(at, 0.56, lock, scale)
        pop(actor, `${statuses[event.by].name}で行動不可`, 'is-word', event.by)
        return wait(0.4)
      case 'note':
        void paint(
          at,
          0.48,
          (c, t) => {
            strike(c, t, inks.ice, 'smash', false)
            sparks(c, t, inks.holy, 18, 82)
          },
          scale
        )
        pop(actor, event.text, 'is-word')
        return wait(0.32)
    }
  }

  /** Whoever has acted steps back into the line. */
  async function endTurn(slot: number) {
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

  async function finish(won: boolean, skip: boolean) {
    const mine = generation
    await arrival
    if (mine !== generation) return
    if (skip) {
      if (won && foe) foe.melt = 1
      for (const actor of line) actor.dim = won ? 0 : 0.6
      return
    }
    if (won && foe) {
      const fallen = foe
      void paint(middle(fallen), 1, (c, t) => finale(c, t, inks.holy), 1.2)
      flash(fallen, inks.holy, 0.95, 0.42)
      await tween(0.7, (t) => {
        fallen.melt = t
      })
      if (mine !== generation) return
      for (const [i, actor] of line.entries()) {
        actor.dim = 0
        if (!calm)
          void tween(0.9, (t) => {
            actor.group.position.y = Math.abs(Math.sin(t * Math.PI * 3 + i)) * 0.5 * (1 - t)
          })
      }
    } else {
      for (const actor of line) actor.dim = 0.6
      if (foe) void paint(foe.home, 0.48, (c, t) => prepare(c, t, true))
    }
    await wait(won ? 0.36 : 0.48)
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
    const box = overlay.getBoundingClientRect()
    if (!box.width || !box.height) return
    width = box.width
    height = box.height
    canvasHeight = canvas.getBoundingClientRect().height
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
    const fast = dt * speed.value
    if (lift !== wantedLift) {
      const near = Math.abs(wantedLift - lift) < 0.02
      lift = near ? wantedLift : lift + (wantedLift - lift) * Math.min(1, dt * 6)
      look()
    }
    shake = Math.max(0, shake - fast * 1.3)
    camera.position.copy(offset).add(target)
    if (shake) {
      camera.position.x += (Math.random() - 0.5) * shake
      camera.position.y += (Math.random() - 0.5) * shake
    }
    // Both renderers need this frame's camera, including the shake.
    camera.updateMatrixWorld()
    layer.clear()
    const live = tweens
    tweens = []
    for (const item of live) {
      item.at += item.own ? dt : fast
      const t = Math.min(1, item.at / item.span)
      item.run(t)
      if (t < 1) tweens.push(item)
      else item.done()
    }
    if (!calm) {
      for (const actor of line)
        actor.body.scale.y = 1 + (Math.sin(now / 260 + actor.phase) > 0.2 ? 0 : -1 / 36)
      if (foe) foe.body.scale.y = 1 + Math.sin(now / 520) * 0.018
    }
    renderer.render(scene, camera)
    placeFoeTarget()
  }
  function loop(now: number) {
    if (disposed) return
    frame = requestAnimationFrame(loop)
    step(Math.min(0.05, (now - before) / 1000), now)
    before = now
  }
  frame = requestAnimationFrame(loop)

  return {
    setTheme,
    setLine,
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
      overlay.replaceChildren()
      renderer.dispose()
      // Each stage owns its canvas. Release its WebGL slot on unmount, even
      // when the next battle starts before the browser collects this one.
      if (!canvas.isConnected) renderer.forceContextLoss()
    }
  }
}

function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

function paintTile(top: string, accent: string, theme: number, variant: number) {
  const p = new Pixels(16, 16)
  const r = ramp(top)
  const a = ramp(accent)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const n = noise(x + variant * 31, y + theme * 17)
      let c: Rgb = n > 0.86 ? a[2] : n < 0.1 ? mix(r[2], r[1], 0.5) : r[2]
      if (theme === 0 && variant && n > 0.94) c = rgb('f7e27a')
      if (theme === 4) c = mix(r[2], a[3], n * 0.35)
      if (theme !== 0 && (x === 0 || y === 0)) c = mix(r[1], r[2], 0.35)
      p.set(x, y, c)
    }
  return p
}

function paintSide(color: string, shade: number) {
  const p = new Pixels(16, 48)
  const r = ramp(color)
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 16; x++) {
      const n = noise(x, y + 5)
      const depth = Math.min(1, (y / 44) ** 1.5)
      const base =
        n > 0.82 ? r[3] : (x + Math.floor(y / 6) * 5) % 16 === 0 || y % 6 === 5 ? r[1] : r[2]
      p.set(x, y, mix(mix(base, [16, 30, 44], shade), [15, 46, 39], depth))
    }
  return p
}
