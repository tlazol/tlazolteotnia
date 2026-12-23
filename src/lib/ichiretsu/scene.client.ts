import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer
} from 'three'
import { enemyUrl } from './enemy-art.ts'
import type { BattleEvent, Element, Team } from './engine.ts'
import { mix, Pixels, type Rgb, ramp, rgb } from './pixels.ts'
import { drawStatus } from './status-art.ts'
import { statuses } from './statuses.ts'
import { paintUnit, UNIT_PIXEL } from './unit-art.ts'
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

const particleColors: Record<Element | 'physical' | 'heal' | 'buff' | 'debuff', string[]> = {
  physical: ['fffbe8', 'ffd98a', 'c8c0b0'],
  fire: ['ffe070', 'ff9a2c', 'e2402c'],
  ice: ['ffffff', 'b8ecff', '5fb4e0'],
  bolt: ['ffffff', 'ffe84a', 'a888ff'],
  holy: ['ffffff', 'fff0a8', 'ffd24a'],
  dark: ['c07aff', '6a3aa8', '2a1a48'],
  heal: ['c8ffb0', '7ed957', 'ffffff'],
  buff: ['9effdb', '47eab4', 'ffffff'],
  debuff: ['d08aff', '8a4ac0', '4a2a6a']
}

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
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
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
          melt: { value: 0 }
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

  function reset() {
    for (const actor of line) {
      actor.dim = 0
      actor.melt = 0
      actor.flash = 0
      actor.group.position.copy(actor.home)
    }
    if (foe) {
      foe.melt = 0
      foe.flash = 0
      foe.group.position.copy(foe.home)
    }
  }

  // ---- Tweens ----------------------------------------------------------------
  type Tween = {
    at: number
    span: number
    run: (t: number) => void
    done: () => void
    own: boolean
  }
  let tweens: Tween[] = []
  /** Seconds at normal speed; `own` ones ignore the battle speed. */
  function tween(span: number, run: (t: number) => void, own = false) {
    return new Promise<void>((done) => tweens.push({ at: 0, span, run, done, own }))
  }
  const wait = (span: number) => tween(span, () => {})

  // ---- Particles --------------------------------------------------------------
  const MAX = 420
  const positions = new Float32Array(MAX * 3).fill(-999)
  const colors = new Float32Array(MAX * 3)
  const motion = Array.from({ length: MAX }, () => ({ vx: 0, vy: 0, vz: 0, life: 0, fall: 0 }))
  let cursor = 0
  const dust = new BufferGeometry()
  dust.setAttribute('position', new BufferAttribute(positions, 3))
  dust.setAttribute('color', new BufferAttribute(colors, 3))
  const dustMaterial = new PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true })
  const points = new Points(dust, dustMaterial)
  points.frustumCulled = false
  scene.add(points)

  function burst(
    at: Vector3,
    kind: keyof typeof particleColors,
    amount: number,
    force = 1,
    rise = false
  ) {
    for (let i = 0; i < amount; i++) {
      const k = cursor++ % MAX
      const palette = particleColors[kind]
      const c = rgb(palette[Math.floor(Math.random() * palette.length)])
      for (let j = 0; j < 3; j++) colors[k * 3 + j] = (c[j] / 255) ** 2.2
      const angle = Math.random() * Math.PI * 2
      const reach = Math.random() * (rise ? 0.9 : 0.4)
      positions[k * 3] = at.x + Math.cos(angle) * reach
      positions[k * 3 + 1] = at.y + (rise ? Math.random() * 0.4 - 0.6 : Math.random() * 0.4)
      positions[k * 3 + 2] = at.z + Math.sin(angle) * reach
      const speedy = (1 + Math.random() * 3) * force
      Object.assign(motion[k], {
        vx: rise ? 0 : Math.cos(angle) * speedy,
        vy: rise ? 1.5 + Math.random() * 2 : 1 + Math.random() * 3 * force,
        vz: rise ? 0 : Math.sin(angle) * speedy,
        life: 0.35 + Math.random() * 0.45,
        fall: rise ? 0 : 9
      })
    }
  }

  // ---- Words over heads ---------------------------------------------------------
  const spot = new Vector3()
  let width = 1
  let height = 1
  let canvasHeight = 1
  function pop(actor: Actor, content: string | HTMLCanvasElement, className: string, lift = 0.65) {
    spot.copy(actor.group.position)
    spot.y += actor.height * lift
    spot.project(camera)
    const label = document.createElement('span')
    label.className = `hi-pop ${className}`
    if (typeof content === 'string') label.textContent = content
    else label.appendChild(content)
    label.style.left = `${((spot.x + 1) / 2) * width + (Math.random() - 0.5) * 26}px`
    label.style.top = `${((1 - spot.y) / 2) * canvasHeight + (Math.random() - 0.5) * 14}px`
    label.addEventListener('animationend', () => label.remove())
    overlay.appendChild(label)
    if (overlay.childElementCount > 40) overlay.firstElementChild?.remove()
  }

  let shake = 0
  const middle = (actor: Actor) =>
    actor.group.position.clone().add(new Vector3(0, actor.height * 0.42, 0))
  let acting = 0

  const actorOf = (team: Team) => (team === 0 ? line[acting] : foe)

  /** Play one thing that happened. Resolves when the next one may start. */
  async function show(event: BattleEvent, art: (form: number) => string): Promise<void> {
    await arrival
    if (disposed) return
    switch (event.type) {
      case 'act': {
        if (event.team === 0) acting = event.slot
        const actor = actorOf(event.team)
        if (!actor) return
        const from = actor.home
        const to =
          event.team === 0 ? new Vector3(0, 0, -1.1) : from.clone().add(new Vector3(0, 0, 1.4))
        await tween(event.team === 0 ? 0.2 : 0.24, (t) => {
          actor.group.position.lerpVectors(from, to, ease(t))
          actor.group.position.y = Math.sin(t * Math.PI) * (event.team === 0 ? 1 : 0.3)
        })
        if (event.name) pop(actor, event.name, 'is-name', 1.05)
        return wait(0.1)
      }
      case 'hit': {
        const target = actorOf(event.team)
        if (!target) return
        const by = event.result === 'reflected' ? target : actorOf((1 - event.team) as Team)
        if (event.result === 'miss') {
          pop(target, event.terms[0] === '暗闇' ? 'ミス' : '回避', 'is-word')
          const x = target.group.position.x
          return tween(0.16, (t) => {
            target.group.position.x = x + Math.sin(t * Math.PI) * 0.9
          })
        }
        const kind = event.element ?? 'physical'
        const big = event.amount >= 60
        if (event.element && by) await beam(middle(by), middle(target), event.element)
        else if (by) {
          const origin = by.group.position.clone()
          const toward = target.group.position.clone().sub(origin).multiplyScalar(0.3)
          await tween(0.07, (t) => by.group.position.copy(origin).addScaledVector(toward, t))
          void tween(0.1, (t) => by.group.position.copy(origin).addScaledVector(toward, 1 - t))
        }
        burst(middle(target), kind, big ? 46 : 14, big ? 1.7 : 1)
        target.tint(event.element ? particleColors[event.element][1] : 'ffffff')
        void tween(0.16, (t) => {
          target.flash = (1 - t) * 0.6
        })
        if (!calm) shake = Math.max(shake, big ? 0.34 : event.team === 0 ? 0.2 : 0.08)
        pop(
          target,
          String(event.amount),
          `is-damage${big ? ' is-big' : ''}${event.team === 0 ? ' is-ours' : ''}`
        )
        return wait(big ? 0.34 : 0.13)
      }
      case 'hurt': {
        const target = actorOf(event.team)
        if (!target) return
        burst(
          middle(target),
          event.by === 'burn' ? 'fire' : event.by === 'pay' ? 'physical' : 'debuff',
          10
        )
        target.tint('b07aff')
        void tween(0.18, (t) => {
          target.flash = (1 - t) * 0.5
        })
        if (event.by === 'bomb' || event.by === 'doom') {
          burst(middle(target), 'fire', 70, 2)
          if (!calm) shake = 0.4
        }
        pop(target, String(event.amount), `is-damage is-tick${event.team === 0 ? ' is-ours' : ''}`)
        return wait(0.18)
      }
      case 'heal': {
        const target = actorOf(event.team)
        if (!target || !event.amount) return
        burst(middle(target), 'heal', 16, 1, true)
        pop(target, `+${event.amount}`, 'is-heal')
        return wait(0.18)
      }
      case 'status': {
        const target = actorOf(event.team)
        if (!target) return
        const { kind } = statuses[event.status]
        burst(middle(target), kind, 14, 1, true)
        const icon = document.createElement('canvas')
        icon.className = 'hi-status-icon'
        icon.dataset.kind = kind
        drawStatus(icon, event.status)
        pop(target, icon, 'is-mark', 0.9)
        return wait(0.16)
      }
      case 'resist': {
        const target = actorOf(event.team)
        if (target) pop(target, `${statuses[event.by].name}で無効`, 'is-word')
        return wait(0.2)
      }
      case 'blocked': {
        const target = actorOf(event.team)
        if (target) pop(target, `${statuses[event.by].name}で行動不可`, 'is-word')
        return wait(0.3)
      }
      case 'note': {
        const target = actorOf(event.team)
        if (target) pop(target, event.text, 'is-word', 1)
        return wait(0.26)
      }
      case 'form': {
        const old = foe
        if (old) {
          burst(middle(old), 'holy', 80, 2)
          await tween(0.45, (t) => {
            old.melt = t
          })
        }
        await setFoe(art(event.form))
        const next = foe as Actor | null
        if (!next) return
        await tween(0.35, (t) => {
          next.group.position.y = (1 - ease(t)) * 7
        })
        if (!calm) shake = 0.4
        burst(next.group.position, 'physical', 40, 1.8)
        return wait(0.3)
      }
    }
  }

  /** Whoever has acted steps back into the line. */
  async function endTurn(slot: number) {
    const actor = line[slot]
    const moves: Promise<void>[] = []
    for (const [who, dim] of [
      [actor, 0.45],
      [foe, 0]
    ] as const) {
      if (!who) continue
      const from = who.group.position.clone()
      if (from.distanceTo(who.home) < 0.01) continue
      moves.push(
        tween(0.14, (t) => {
          who.group.position.lerpVectors(from, who.home, t)
          who.dim = dim * t
        })
      )
    }
    await Promise.all(moves)
  }
  function newRound() {
    for (const actor of line) actor.dim = 0
  }

  async function finish(won: boolean) {
    await arrival
    if (won && foe) {
      const fallen = foe
      burst(middle(fallen), 'holy', 120, 2.4)
      if (!calm) shake = 0.5
      await tween(0.7, (t) => {
        fallen.melt = t
      })
      for (const [i, actor] of line.entries()) {
        actor.dim = 0
        void tween(0.9, (t) => {
          actor.group.position.y = Math.abs(Math.sin(t * Math.PI * 3 + i)) * 0.5 * (1 - t)
        })
      }
    } else for (const actor of line) actor.dim = 0.6
    await wait(0.3)
  }

  // Elements travel as a jagged ribbon of particles.
  async function beam(from: Vector3, to: Vector3, element: Element) {
    const at = new Vector3()
    if (element === 'bolt' || element === 'holy') {
      const top = to.clone().add(new Vector3(0, 6, 0))
      for (let i = 0; i <= 16; i++) {
        at.lerpVectors(top, to, i / 16)
        if (element === 'bolt') at.x += (Math.random() - 0.5) * 0.7
        burst(at, element, 2, 0.12)
      }
      return wait(0.08)
    }
    await tween(0.12, (t) => {
      at.lerpVectors(from, to, t)
      at.y += Math.sin(t * Math.PI) * 0.8
      burst(at, element, 4, 0.25)
    })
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
    dustMaterial.size = Math.max(2, Math.round(texel * 1.6)) * ratio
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
    const live = tweens
    tweens = []
    for (const item of live) {
      item.at += item.own ? dt : fast
      const t = Math.min(1, item.at / item.span)
      item.run(t)
      if (t < 1) tweens.push(item)
      else item.done()
    }
    for (let i = 0; i < MAX; i++) {
      const m = motion[i]
      if (m.life <= 0) continue
      m.life -= dt
      if (m.life <= 0) {
        positions[i * 3 + 1] = -999
        continue
      }
      m.vy -= m.fall * dt
      positions[i * 3] += m.vx * dt
      positions[i * 3 + 1] += m.vy * dt
      positions[i * 3 + 2] += m.vz * dt
    }
    dust.attributes.position.needsUpdate = true
    dust.attributes.color.needsUpdate = true
    if (!calm) {
      for (const actor of line)
        actor.body.scale.y = 1 + (Math.sin(now / 260 + actor.phase) > 0.2 ? 0 : -1 / 36)
      if (foe) foe.body.scale.y = 1 + Math.sin(now / 520) * 0.018
    }
    if (lift !== wantedLift) {
      const near = Math.abs(wantedLift - lift) < 0.02
      lift = near ? wantedLift : lift + (wantedLift - lift) * Math.min(1, dt * 6)
      look()
    }
    shake = Math.max(0, shake - dt * 1.3)
    camera.position.copy(offset).add(target)
    if (shake) {
      camera.position.x += (Math.random() - 0.5) * shake
      camera.position.y += (Math.random() - 0.5) * shake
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
      for (const item of tweens) item.done()
      tweens = []
      for (const actor of actors.values()) actor.dispose()
      foe?.dispose()
      dust.dispose()
      dustMaterial.dispose()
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
