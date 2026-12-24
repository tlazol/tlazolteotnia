import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture
} from 'three'

const vertexShader = `
attribute vec2 cell;
attribute vec3 chance;
uniform vec2 grid;
uniform vec2 size;
uniform float time;
varying vec2 vUv;
void main() {
  vUv = (cell + uv) / grid;
  vec2 home = ((cell + 0.5) / grid - vec2(0.5, 0.0)) * size;
  vec2 away = normalize(home - vec2(0.0, size.y * 0.38) + 0.001);
  vec2 speed = away * (3.0 + 15.0 * chance.x * chance.x) + vec2(chance.y * 4.0 - 2.0, 3.0 + 5.0 * chance.z);
  vec2 spot = home + speed * (1.0 - exp(-2.4 * time)) / 2.4 - vec2(0.0, 5.0 * time * time);
  float left = 1.0 - smoothstep(0.35 + 0.35 * chance.z, 0.75 + 0.5 * chance.y, time);
  spot += position.xy * size / grid * left * (1.0 + 0.9 * chance.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 0.0, 1.0);
}`
const fragmentShader = `
uniform sampler2D map;
uniform float time;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.93, 0.6), 0.85 * exp(-5.0 * time)), 1.0);
  #include <colorspace_fragment>
}`

/** Seconds until the last piece is gone. */
export const SHATTER = 1.25

/** A picture blown apart into its own pixels. The GPU moves the pieces; `time` drives them. */
export function shatter(
  picture: Texture<{ width: number; height: number }>,
  width: number,
  height: number
) {
  const { width: across, height: down } = picture.image
  // Shares the uploaded image, but can be disposed of on its own.
  const map = picture.clone()
  const block = Math.max(2, Math.ceil(Math.sqrt((across * down) / 3200)))
  const columns = Math.ceil(across / block)
  const rows = Math.ceil(down / block)
  const count = columns * rows
  const cells = new Float32Array(count * 2)
  const chances = new Float32Array(count * 3).map(() => Math.random())
  for (let i = 0; i < count; i++) cells.set([i % columns, Math.floor(i / columns)], i * 2)
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.getAttribute('position'))
  geometry.setAttribute('uv', plane.getAttribute('uv'))
  geometry.setAttribute('cell', new InstancedBufferAttribute(cells, 2))
  geometry.setAttribute('chance', new InstancedBufferAttribute(chances, 3))
  geometry.instanceCount = count
  const time = { value: 0 }
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      map: { value: map },
      grid: { value: [columns, rows] },
      size: { value: [width, height] },
      time
    },
    depthTest: false
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return {
    mesh,
    time,
    dispose() {
      mesh.removeFromParent()
      map.dispose()
      geometry.dispose()
      material.dispose()
    }
  }
}
