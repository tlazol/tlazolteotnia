import type { Model } from './island-models'
import type { DecorKind } from './island-world'

export type VoxelSurface = {
  position: Float32Array
  normal: Int8Array
  slots: Uint16Array
  indices: Uint16Array | Uint32Array
  // Per vertex, 1 where the face belongs to a luminous part. Only with `glow`.
  glow?: Uint8Array
}

// The lattice spacing a decoration is drawn at, on the island and in the palette.
// Fine brass hardware and the pore rows on the relic's shell need a finer one.
export function decorVoxelStep(kind: DecorKind) {
  return kind === 'resortLight' ? 0.72 : kind === 'relic' ? 1.25 : undefined
}

// Six faces ordered by axis, negative then positive. Use the same corner
// order for both sides, reversing the winding for negative normals.
const faces = Array.from({ length: 6 }, (_, face) => {
  const axis = Math.floor(face / 2)
  const positive = face % 2
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ].map(([u, v]) => {
    const p = [0, 0, 0]
    p[axis] = positive
    p[(axis + 1) % 3] = u
    p[(axis + 2) % 3] = v
    return p
  })
  return {
    axis,
    sign: positive ? 1 : -1,
    corners,
    winding: positive ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
  }
})

// Sample each bounded SDF part onto the same lattice. A small shell catches
// thin palm leaves and flower stems that fall between voxel centers.
// The live scene renders luminous parts as particles, so they are left out
// unless `glow` asks for them as solid blocks, as the palette shows them.
export function voxelSurface(model: Model, maxStep = 4, { glow = false } = {}): VoxelSurface {
  const extent = model.hi.map((v, i) => v - model.lo[i])
  const step = Math.min(maxStep, Math.max(1, Math.max(...extent) / 15))
  const origin = model.lo.map((v) => Math.floor(v / step - 1) * step)
  const dims = model.hi.map((v, i) => Math.ceil((v - origin[i]) / step) + 1)
  const stride = [1, dims[0], dims[0] * dims[1]]
  const cells = new Int32Array(stride[2] * dims[2]).fill(-1)
  const distance = new Float32Array(cells.length).fill(Infinity)
  const glowing = glow ? new Uint8Array(cells.length) : undefined
  for (const part of model.parts) {
    const lo = part.lo.map((v, i) => Math.max(0, Math.floor((v - origin[i]) / step - 0.25)))
    const hi = part.hi.map((v, i) => Math.min(dims[i], Math.ceil((v - origin[i]) / step + 0.25)))
    for (let z = lo[2]; z < hi[2]; z++)
      for (let y = lo[1]; y < hi[1]; y++)
        for (let x = lo[0]; x < hi[0]; x++) {
          const px = origin[0] + (x + 0.5) * step
          const py = origin[1] + (y + 0.5) * step
          const pz = origin[2] + (z + 0.5) * step
          const d = part.d(px, py, pz)
          const cell = x + y * stride[1] + z * stride[2]
          if (d > step * 0.24 || d >= distance[cell]) continue
          const material = part.paint(px, py, pz)
          if (material.glow && !glow) continue
          distance[cell] = d
          cells[cell] = material.slot
          if (glowing) glowing[cell] = material.glow ? 1 : 0
        }
  }
  // Count exposed faces first so the worker can write straight into the
  // transferable buffers without building and copying temporary JS arrays.
  const exposed = new Uint8Array(cells.length)
  let count = 0
  for (let cell = 0; cell < cells.length; cell++) {
    if (cells[cell] < 0) continue
    for (let axis = 0; axis < 3; axis++) {
      const n = stride[axis]
      const at = Math.floor(cell / n) % dims[axis]
      if (at === 0 || cells[cell - n] < 0) {
        exposed[cell] |= 1 << (2 * axis)
        count++
      }
      if (at === dims[axis] - 1 || cells[cell + n] < 0) {
        exposed[cell] |= 2 << (2 * axis)
        count++
      }
    }
  }

  const position = new Float32Array(count * 12)
  const normal = new Int8Array(count * 12)
  const slots = new Uint16Array(count * 4)
  const lit = glow ? new Uint8Array(count * 4) : undefined
  const indices = slots.length <= 65535 ? new Uint16Array(count * 6) : new Uint32Array(count * 6)
  let vertex = 0,
    index = 0
  for (let cell = 0; cell < cells.length; cell++) {
    const sides = exposed[cell]
    if (!sides) continue
    const x = cell % dims[0]
    const y = Math.floor(cell / stride[1]) % dims[1]
    const z = Math.floor(cell / stride[2])
    for (let face = 0; face < faces.length; face++) {
      if (!(sides & (1 << face))) continue
      const { axis, sign, corners, winding } = faces[face]
      for (let i = 0; i < 6; i++) indices[index++] = vertex + winding[i]
      for (let i = 0; i < 4; i++) {
        const corner = corners[i]
        const offset = vertex * 3
        position[offset] = origin[0] + (x + corner[0]) * step
        position[offset + 1] = origin[1] + (y + corner[1]) * step
        position[offset + 2] = origin[2] + (z + corner[2]) * step
        normal[offset + axis] = sign
        slots[vertex] = cells[cell]
        if (lit && glowing) lit[vertex] = glowing[cell]
        vertex++
      }
    }
  }
  return { position, normal, slots, indices, ...(lit && { glow: lit }) }
}
