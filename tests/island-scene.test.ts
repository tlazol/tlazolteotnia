import { Group, InstancedMesh, MeshLambertMaterial, Scene, ShaderMaterial } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { createDecor } from '../src/lib/island-decor.client'
import { decorModel } from '../src/lib/island-models'
import { createTerrain } from '../src/lib/island-terrain.client'
import { voxelSurface } from '../src/lib/island-voxels'
import type { VoxelRequest, VoxelResult } from '../src/lib/island-voxels.worker'
import { createIsland, decorCode, GRASS, WATER } from '../src/lib/island-world'

describe('island mesh lifetime', () => {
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
