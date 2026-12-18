import { Group, InstancedMesh, Matrix4, MeshLambertMaterial, Scene, ShaderMaterial } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { createDecor } from '../src/lib/island-decor.client'
import { decorModel } from '../src/lib/island-models'
import { createTerrain } from '../src/lib/island-terrain.client'
import { createReef } from '../src/lib/island-underwater.client'
import { voxelSurface } from '../src/lib/island-voxels'
import type { VoxelRequest, VoxelResult } from '../src/lib/island-voxels.worker'
import { createIsland, DECK, decorCode, GRASS, TILE_SIZE, WATER } from '../src/lib/island-world'

describe('island mesh lifetime', () => {
  it('rebuilds the submerged shoreline and pier posts from the current island', () => {
    const world = createIsland(8, 8)
    const reef = createReef(world, { value: 0 }, '')
    const group = new Group()
    group.add(reef.group)
    const matrix = new Matrix4()
    try {
      reef.rebuild()
      expect(reef.mesh.count).toBe(0)
      world.ground[27] = GRASS
      world.ground[28] = DECK
      const before = world.ground.slice()
      reef.rebuild()
      expect(reef.mesh.count).toBe(2)
      reef.mesh.getMatrixAt(0, matrix)
      expect(matrix.elements[0]).toBe(TILE_SIZE)
      expect(matrix.elements[14] + matrix.elements[10] / 2).toBe(0)
      reef.mesh.getMatrixAt(1, matrix)
      expect(matrix.elements[0]).toBeLessThan(TILE_SIZE)
      expect(matrix.elements[14]).toBeLessThan(0)
      expect(world.ground).toEqual(before)
      world.ground.fill(WATER)
      reef.rebuild()
      expect(reef.mesh.count).toBe(0)
    } finally {
      reef.dispose()
    }
    expect(group.children).toHaveLength(0)
  })

  it('adds and removes terrain patches as the last land disappears', () => {
    const world = createIsland(16, 8)
    const scene = new Group()
    const light = new ShaderMaterial()
    const terrain = createTerrain(world, scene, { value: 0 }, new Scene(), light)
    try {
      expect(scene.children).toHaveLength(0)
      world.ground[7] = GRASS
      expect(terrain.update([7])).toEqual(new Set([0, 1]))
      expect(scene.children).toHaveLength(1)
      const patch = terrain.patches.get(0)
      expect(patch).toBeDefined()
      const disposed = vi.fn()
      patch?.geometry.addEventListener('dispose', disposed)
      world.ground[7] = WATER
      terrain.update([7])
      expect(disposed).toHaveBeenCalledOnce()
      expect(terrain.patches.size).toBe(0)
      expect(scene.children).toHaveLength(0)
    } finally {
      terrain.dispose()
      light.dispose()
    }
  })

  it('shares a tree mesh between tones while preserving each color buffer across edits', async () => {
    const world = createIsland(8, 1)
    world.ground.fill(GRASS)
    const tree = decorCode('tree', 0)
    world.decor.fill(tree)
    const scene = new Group()
    const material = new MeshLambertMaterial()
    const light = new ShaderMaterial()
    class Worker {
      onmessage!: (event: { data: VoxelResult }) => void
      postMessage({ kind, look }: VoxelRequest) {
        const model = decorModel(kind, look)
        this.onmessage({
          data: {
            kind,
            look,
            surface: voxelSurface(model),
            emitters: [],
            sway: model.sway,
            bob: model.bob
          }
        })
      }
      terminate() {}
    }
    vi.stubGlobal('Worker', Worker)
    const decor = createDecor(
      world,
      scene,
      material,
      { value: 0 },
      { particles: light, firelight: light, projector: light },
      () => {},
      (error) => {
        throw error
      }
    )
    try {
      await decor.ready
      const meshes = scene.children.filter((child) => child instanceof InstancedMesh)
      expect(meshes.length).toBeGreaterThan(1)
      const [a, b] = meshes.map((mesh) => mesh.geometry)
      expect(a.index).toBe(b.index)
      expect(a.attributes.position).toBe(b.attributes.position)
      expect(a.attributes.normal).toBe(b.attributes.normal)
      expect(a.attributes.color).not.toBe(b.attributes.color)
      world.decor.fill(0)
      decor.update(world.decor.keys())
      expect(scene.children).toHaveLength(0)
      world.decor.fill(tree)
      decor.update(world.decor.keys())
      expect(
        scene.children
          .filter((child) => child instanceof InstancedMesh)
          .map((mesh) => mesh.geometry)
      ).toEqual(meshes.map((mesh) => mesh.geometry))
    } finally {
      vi.unstubAllGlobals()
      decor.dispose()
      material.dispose()
      light.dispose()
    }
  })
})
