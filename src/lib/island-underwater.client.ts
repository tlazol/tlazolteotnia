import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  ShaderMaterial
} from 'three'
import { tileHeight } from './island-relief'
import {
  DECK,
  groundAt,
  hash2,
  type IslandWorld,
  TILE_SIZE,
  valueNoise,
  WATER
} from './island-world'

// The coast tapers in steps toward the deeper rock under the interior.
// Two passes give each solid tile its distance from the nearest open water.
function rockDepths(world: IslandWorld) {
  const { columns, rows, ground } = world
  const distance = new Uint8Array(ground.length)
  for (let i = 0; i < ground.length; i++) {
    if (ground[i] === WATER || ground[i] === DECK) continue
    const left = i % columns ? distance[i - 1] : 0
    const up = i >= columns ? distance[i - columns] : 0
    distance[i] = 1 + Math.min(left, up)
  }
  for (let i = ground.length - 1; i >= 0; i--) {
    const right = (i + 1) % columns ? distance[i + 1] : 0
    const down = i < columns * (rows - 1) ? distance[i + columns] : 0
    distance[i] = Math.min(distance[i], right + 1, down + 1)
  }
  return distance
}

// One draw call each for the submerged columns and coral. Both are derived
// from the current map, including edits made while the camera is underwater.
export function createReef(world: IslandWorld, time: { value: number }, noise: string) {
  const material = new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      varying vec3 vRock;
      varying float vLight;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        vRock = p.xyz;
        vLight = 0.82 + dot(normal, vec3(0.13, -0.16, 0.38));
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vRock;
      varying float vLight;
      ${noise}
      void main() {
        vec2 p = floor(vec2(vRock.x + vRock.y, vRock.z));
        float z = max(0.0, -p.y);
        float seam = floor((z + 8.0 * vnoise(p / 34.0)) / 7.0);
        float stone = hash(vec2(floor(p.x / 16.0), seam));
        float grain = vnoise(p / 4.0) + 0.32 * hash(p);
        float tone = floor(5.0 * (stone * 0.32 + grain * 0.45)) / 5.0;
        vec3 rock = mix(vec3(0.12, 0.16, 0.32), vec3(0.30, 0.60, 0.61), tone);
        vec2 q = p + floor(vRock.xy / 8.0);
        float light = vnoise(q * vec2(0.035, 0.08) + uTime * 0.14);
        if (abs(light - 0.5) < 0.047) rock += vec3(0.12, 0.26, 0.25);
        if (z < 8.0 + 12.0 * grain) rock = mix(rock, vec3(0.19, 0.62, 0.45), grain * 0.7);
        rock *= vLight * (1.12 - 0.58 * smoothstep(0.0, 145.0, z));
        gl_FragColor = vec4(rock, 1.0);
      }
    `
  })
  const group = new Group()
  const mesh = new InstancedMesh(new BoxGeometry(), material, world.ground.length)
  const coral = new InstancedMesh(mesh.geometry, new MeshBasicMaterial(), 1024)
  group.add(mesh, coral)
  const matrix = new Matrix4()
  const color = new Color()
  // A short ledge and a fan of branches growing out from a submerged wall.
  function placeCoral(x: number, y: number, depth: number) {
    if (hash2(x, y, 881) > 0.18 || coral.count + 12 > coral.instanceMatrix.count) return
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1]
    ]) {
      if (groundAt(world, x + dx, y + dy) !== WATER) continue
      const cx = (x + 0.5) * TILE_SIZE + dx * 12
      const cy = (y + 0.5) * TILE_SIZE + dy * 12
      const z = -Math.floor(22 + hash2(x, y, 882) * (depth - 28))
      const pink = hash2(x, y, 883) > 0.5
      const block = (side: number, up: number, w: number, h: number) => {
        matrix.makeScale(dx ? 2 : w, dy ? 2 : w, h)
        matrix.setPosition(cx - dy * side, cy + dx * side, z + up)
        coral.setMatrixAt(coral.count, matrix)
        coral.setColorAt(coral.count++, color)
      }
      color.setRGB(0.12, 0.27, 0.35)
      matrix.makeScale(11, 11, 3).setPosition(cx, cy, z)
      coral.setMatrixAt(coral.count, matrix)
      coral.setColorAt(coral.count++, color)
      color.setRGB(0.92, pink ? 0.27 : 0.52, pink ? 0.49 : 0.15)
      block(0, 4, 3, 7)
      block(0, 7, 14, 2)
      for (let j = -1; j <= 1; j++) {
        const h = 3 + Math.floor(hash2(x, y, 885 + j) * 8)
        block(j * 6, 7 + h / 2, 2, h)
        color.setRGB(1, pink ? 0.62 : 0.87, pink ? 0.74 : 0.37)
        block(j * 6, 8 + h, 2, 2)
        color.setRGB(0.92, pink ? 0.27 : 0.52, pink ? 0.49 : 0.15)
      }
      return
    }
  }
  function rebuild() {
    const distances = rockDepths(world)
    mesh.count = 0
    coral.count = 0
    for (const [i, kind] of world.ground.entries()) {
      if (kind === WATER) continue
      const x = i % world.columns
      const y = Math.floor(i / world.columns)
      const pier = kind === DECK
      const width = pier ? 3 : TILE_SIZE
      const top = pier ? Math.max(0, tileHeight(world, x, y) - 3) : 0
      const depth = pier
        ? 44
        : 4 *
          Math.floor(
            10 +
              Math.min(20, distances[i] * 2) +
              14 * valueNoise(x / 4, y / 4, 872) +
              6 * hash2(x, y, 873)
          )
      matrix.makeScale(width, width, depth + top)
      matrix.setPosition((x + 0.5) * TILE_SIZE, (y + 0.5) * TILE_SIZE, (top - depth) / 2)
      mesh.setMatrixAt(mesh.count++, matrix)
      if (distances[i] === 1) placeCoral(x, y, depth)
    }
    for (const layer of [mesh, coral]) {
      layer.instanceMatrix.needsUpdate = true
      if (layer.instanceColor) layer.instanceColor.needsUpdate = true
      layer.computeBoundingSphere()
    }
  }
  return {
    group,
    mesh,
    rebuild,
    dispose() {
      group.removeFromParent()
      coral.material.dispose()
      coral.dispose()
      mesh.dispose()
      mesh.geometry.dispose()
      material.dispose()
    }
  }
}

// Composited at the island's art resolution before the final pixel upscale.
export const underwaterGlsl = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uDive, uTime, uCenterDepth;
  vec3 underwaterColor(vec3 color, vec2 uv) {
    float depth = texture2D(uDepth, uv).r;
    vec2 p = floor(gl_FragCoord.xy);
    float t = uTime * 0.36;
    float sun = 1.0 - abs(uv.x - 0.62);
    float light = uv.y * (0.68 + 0.32 * sun);
    vec3 sea = mix(vec3(0.035, 0.09, 0.27), vec3(0.02, 0.48, 0.65), smoothstep(0.02, 0.70, light));
    sea = mix(sea, vec3(0.39, 0.96, 0.89), smoothstep(0.57, 1.0, light));
    float ripple = vnoise(p * vec2(0.014, 0.12) + vec2(t * 0.35, t * 0.16));
    float wave = vnoise(p * vec2(0.033, 0.19) - vec2(t * 0.48, 0.0));
    float ceiling = smoothstep(0.60, 0.97, uv.y + (ripple - 0.5) * 0.12);
    float crest = smoothstep(0.96, 1.16, ripple + wave);
    vec3 surface = mix(sea, vec3(0.86, 1.0, 0.94), ceiling * (0.1 + 0.88 * crest));
    if (depth >= 1.0) {
      float line = 0.5 + 0.46 * smoothstep(0.0, 0.8, uDive) + 0.02 * (ripple - 0.5);
      float below = 1.0 - smoothstep(line - 0.012, line + 0.012, uv.y);
      color = mix(color, surface, max(below, smoothstep(0.0, 0.7, uDive)));
    } else {
      // The actual island, including its trees and residents, stays visible through the water.
      float haze = smoothstep(-0.18, 0.13, depth - uCenterDepth);
      color = mix(color, color * vec3(0.84, 0.97, 1.06) + sea * 0.09, uDive);
      color = mix(color, sea, haze * 0.56 * uDive);
    }
    // Fade the foreground water away as the lens crosses the surface.
    float reveal = smoothstep(0.0, 0.19, uDive);
    float edge = 1.0 - smoothstep(0.49, 0.51, uv.y + 0.01 * (wave - 0.5));
    color = mix(color, vec3(0.06, 0.42, 0.66), edge * (1.0 - reveal));
    // The broad and narrow shafts meet at the same patch of surface light.
    float ray = (uv.x - 0.62) / (1.54 - uv.y);
    float beam = vnoise(vec2(ray * 35.0 + t * 0.12, t * 0.15));
    beam = beam * beam * (0.5 + 0.5 * vnoise(vec2(ray * 110.0, t * 0.18)));
    color += vec3(0.49, 0.95, 0.86) * beam * (0.10 + light * 0.35) * uDive;
    // Air bubbles drift upward in small, staggered columns.
    vec2 cell = floor(p / vec2(53.0, 64.0));
    float seed = hash(vec2(cell.x, 9.0));
    vec2 q = vec2(p.x - 5.0 * sin(t + p.y * 0.025), p.y - t * (18.0 + seed * 22.0));
    vec2 id = floor(q / vec2(53.0, 64.0));
    vec2 center = vec2(8.0 + 37.0 * seed, 7.0 + 50.0 * hash(id));
    vec2 d = mod(q, vec2(53.0, 64.0)) - center;
    float r = 1.0 + floor(3.0 * hash(id + 0.5));
    if (length(d) < r && hash(id + 7.0) > 0.52) {
      float rim = step(r - 1.0, length(d));
      color = mix(color, vec3(0.76, 1.0, 1.0), uDive * (1.0 - ceiling) * (0.08 + rim * (0.36 + 0.26 * d.y / r)));
    }
    return color;
  }
`
