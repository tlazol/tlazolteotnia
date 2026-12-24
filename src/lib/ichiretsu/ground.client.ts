import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  type Scene,
  type Vector3
} from 'three'
import { textureOf } from './pixel-texture.client.ts'
import { mix, Pixels, ramp, rgb } from './pixels.ts'

type Tile = { top: string; side: string; accent: string; edge: string }
// Castle road at dusk, misty forest, candlelit crypt, dragon keep, star throne.
const themes: Tile[] = [
  { top: '686681', side: '413d53', accent: 'd98b5e', edge: '555169' },
  { top: '4d726e', side: '30434c', accent: '98b989', edge: '435e58' },
  { top: '786e69', side: '463d43', accent: 'e3a85d', edge: '5e5354' },
  { top: '805963', side: '4b313a', accent: 'ee7044', edge: '643f49' },
  { top: '736690', side: '42375b', accent: 'e7bc81', edge: '60517c' }
]

const RUBBLE = 150
/** Tiles per second. */
const WAVE_SPEED = 15

/** The island the battle stands on. Heavy blows ripple through its tiles and break pieces off. */
export function createGround(scene: Scene) {
  let island: Group | null = null
  let tiles: { mesh: InstancedMesh; index: number; x: number; y: number; z: number }[] = []
  let swells: { x: number; z: number; age: number; force: number }[] = []
  let settled = true
  const dummy = new Object3D()

  // One material for each face the camera sees, tinted per piece.
  const [shade, top, lit] = [0.5, 1, 0.75].map(
    (light) => new MeshBasicMaterial({ color: new Color(light, light, light) })
  )
  const rubble = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    [shade, shade, top, top, lit, lit],
    RUBBLE
  )
  rubble.frustumCulled = false
  rubble.count = 0
  scene.add(rubble)
  type Piece = {
    at: [number, number, number]
    speed: [number, number, number]
    size: number
    spin: number
    age: number
    color: Color
  }
  let pieces: Piece[] = []
  let tints: Color[] = []

  function clearIsland() {
    if (!island) return
    island.removeFromParent()
    island.traverse((item) => {
      if (item instanceof Mesh) {
        item.geometry.dispose()
        for (const material of [item.material].flat()) {
          material.map?.dispose()
          material.dispose()
        }
      }
    })
  }

  function setTheme(index: number) {
    clearIsland()
    island = new Group()
    tiles = []
    const theme = themes[index]
    tints = [theme.top, theme.side, theme.accent, theme.edge].map((hex) => new Color(`#${hex}`))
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
        mesh.frustumCulled = false
        for (const [i, [x, z, y]] of chosen.entries()) tiles.push({ mesh, index: i, x, y, z })
        island.add(mesh)
      }
    layTiles()
    scene.add(island)
  }

  /** How far the passing waves raise a spot. */
  function liftAt(x: number, z: number) {
    let lift = 0
    for (const { x: from, z: along, age, force } of swells) {
      const far = Math.hypot(x - from, z - along)
      const behind = far - age * WAVE_SPEED
      lift += force * Math.exp(-behind * behind * 0.42 - far * 0.09)
    }
    return lift
  }

  function layTiles() {
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(1)
    for (const { mesh, index, x, y, z } of tiles) {
      dummy.position.set(x, y - 1.5 + liftAt(x, z), z)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  function strike(at: Vector3, force: number) {
    swells.push({ x: at.x, z: at.z, age: 0, force: force * 0.95 })
    if (swells.length > 6) swells.shift()
    if (force < 0.25) return
    for (let i = 0; i < 8 + force * 46; i++) {
      const angle = Math.random() * Math.PI * 2
      const push = (1.5 + Math.random() * 6) * (0.5 + force)
      if (pieces.length >= RUBBLE) pieces.shift()
      pieces.push({
        at: [at.x + Math.cos(angle) * 0.7, 0.2, at.z + Math.sin(angle) * 0.7],
        speed: [
          Math.cos(angle) * push,
          (5 + Math.random() * 11) * (0.45 + force * 0.75),
          Math.sin(angle) * push
        ],
        size: 0.1 + Math.random() * 0.34 * (0.5 + force),
        spin: (Math.random() - 0.5) * 18,
        age: 0,
        color: tints[i % tints.length]
      })
    }
  }

  function step(dt: number) {
    if (swells.length || !settled) {
      for (const swell of swells) swell.age += dt
      swells = swells.filter(({ age }) => age < 1.1)
      settled = !swells.length
      layTiles()
    }
    if (!pieces.length && !rubble.count) return
    for (const piece of pieces) piece.age += dt
    pieces = pieces.filter(({ age, at }) => age < 1.5 && at[1] > -9)
    for (const [i, piece] of pieces.entries()) {
      const { at, speed } = piece
      speed[1] -= 30 * dt
      for (let axis = 0; axis < 3; axis++) at[axis] += speed[axis] * dt
      const grounded = Math.abs(at[0]) < 4 && Math.abs(at[2]) < 7.5
      if (grounded && at[1] < piece.size / 2 && speed[1] < 0) {
        at[1] = piece.size / 2
        speed[1] *= -0.42
        speed[0] *= 0.6
        speed[2] *= 0.6
        piece.spin *= 0.5
      }
      dummy.position.set(...at)
      dummy.rotation.set(piece.spin * piece.age, piece.spin * piece.age * 0.7, 0)
      dummy.scale.setScalar(piece.size * Math.min(1, (1.5 - piece.age) * 3))
      dummy.updateMatrix()
      rubble.setMatrixAt(i, dummy.matrix)
      rubble.setColorAt(i, piece.color)
    }
    rubble.count = pieces.length
    rubble.instanceMatrix.needsUpdate = true
    if (rubble.instanceColor) rubble.instanceColor.needsUpdate = true
  }

  function reset() {
    swells = []
    pieces = []
    rubble.count = 0
    settled = true
    layTiles()
  }

  function dispose() {
    clearIsland()
    rubble.removeFromParent()
    rubble.geometry.dispose()
    for (const material of [shade, top, lit]) material.dispose()
    rubble.dispose()
  }

  return {
    setTheme,
    liftAt,
    strike,
    step,
    reset,
    dispose,
    /** 0 leaves the island as painted, 1 is black. */
    set dim(value: number) {
      island?.traverse((item) => {
        if (item instanceof Mesh)
          for (const material of [item.material].flat()) material.color.setScalar(1 - value)
      })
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
  const light = rgb(accent)
  const stone = variant ? mix(r[2], r[1], 0.45) : r[2]
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const n = noise(x + variant * 31, y + theme * 17)
      // Chipped flagstones catch the chapter's light along their raised edges.
      let c = n < 0.12 ? r[1] : n > 0.88 ? mix(stone, r[3], 0.23) : stone
      if (x === 0 || y === 0 || (x === 1 && y === 1)) c = r[0]
      else if (x === 1 || y === 1) c = mix(stone, light, n * (variant ? 0.62 : 0.36))
      else if (theme === 1 && Math.min(x, y) < 5 && n > 0.72) c = mix(stone, light, 0.55)
      p.set(x, y, c)
    }
  if (variant && theme === 4) {
    const gold = mix(stone, light, 0.65)
    p.stamp(5, 5, ['   +', '   +', '  + +', '++   ++', '  + +', '   +', '   +'], { '+': gold })
  } else if (variant) {
    const crack = theme === 3 ? mix(stone, light, 0.8) : r[0]
    p.line(10, 1, 7, 4, crack)
    p.line(7, 4, 9, 5, crack)
    p.line(9, 5, 7, 8, crack)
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
      const joint = (x + Math.floor(y / 6) * 5) % 16 === 0 || y % 6 === 5
      const base = joint ? r[0] : n > 0.86 ? mix(r[2], r[3], 0.28) : r[2]
      p.set(x, y, mix(mix(base, [20, 17, 35], shade), [12, 12, 24], depth))
    }
  return p
}
