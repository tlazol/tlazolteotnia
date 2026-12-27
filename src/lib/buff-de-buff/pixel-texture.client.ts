import { DataTexture, NearestFilter, RGBAFormat, SRGBColorSpace } from 'three'
import type { Pixels } from './pixels.ts'

export function textureOf(p: Pixels) {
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
