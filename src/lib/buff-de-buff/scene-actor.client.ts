import {
  type DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  type OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3
} from 'three'

import { textureOf } from './pixel-texture.client.ts'
import { Pixels, rgb } from './pixels.ts'
import { statusLook } from './status-effects.ts'
import type { StatusId } from './statuses.ts'

/** Sprite pixels per tile. */
export const TEXELS = 16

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

export function textureOfImage(image: HTMLImageElement) {
  const texture = new Texture(image)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

export function createShadowTexture() {
  const shadowPixels = new Pixels(24, 24)
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++)
      if (((x - 11.5) / 11) ** 2 + ((y - 11.5) / 11) ** 2 < 1)
        shadowPixels.set(x, y, [16, 18, 40], 90)
  return textureOf(shadowPixels)
}

type ActorPicture = Texture<{ width: number; height: number }>

export const clearLook = statusLook({})

export class Actor {
  readonly group = new Group()
  readonly body: Mesh<PlaneGeometry, ShaderMaterial>
  readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>
  private readonly fullHeight: number
  look = clearLook
  readonly applying = new Map<StatusId, number>()
  private zoom = 1
  readonly phase = Math.random() * 6
  readonly home = new Vector3()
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
    this.shadow.material.opacity = 1 - value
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

  // The body is a billboard. Measure along the camera's up axis, not world Y.
  get torso() {
    return this.height * this.look.scale * 0.42
  }
  get effectScale() {
    return Math.min(1.4, Math.max(1.1, this.height / 3.5))
  }

  reset() {
    this.look = clearLook
    this.applying.clear()
    this.active = false
    this.dim = this.melt = this.flash = 0
    this.kick = this.hop = this.squash = 0
    this.group.scale.setScalar(this.size)
    this.group.position.copy(this.home)
  }
  dispose() {
    this.group.removeFromParent()
    this.body.geometry.dispose()
    this.picture.dispose()
    this.body.material.dispose()
    this.shadow.geometry.dispose()
    this.shadow.material.dispose()
  }
}
