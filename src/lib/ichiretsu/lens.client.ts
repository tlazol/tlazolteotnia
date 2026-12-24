import {
  type Camera,
  Mesh,
  NearestFilter,
  NoBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget
} from 'three'

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`
// The canvas is transparent around the island, so every tap carries its alpha along.
const fragmentShader = `
uniform sampler2D map;
uniform vec2 center;
uniform float aspect;
uniform float split;
uniform float blur;
uniform float wave;
uniform float radius;
uniform vec2 slash;
uniform float cut;
uniform float gray;
uniform float stark;
varying vec2 vUv;
vec4 at(vec2 uv) {
  return uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ? vec4(0.0) : texture2D(map, uv);
}
void main() {
  vec2 stretch = vec2(aspect, 1.0);
  vec2 from = (vUv - center) * stretch;
  float far = length(from);
  vec2 away = from / max(far, 0.0001) / stretch;
  vec2 uv = vUv;
  float ring = (far - radius) * 9.0;
  uv -= away * wave * exp(-ring * ring);
  // Both halves of the picture slide along the cut.
  uv += slash / stretch * cut * sign(dot(from, vec2(-slash.y, slash.x)));
  vec4 sum = vec4(0.0);
  float taps = blur > 0.001 ? 7.0 : 1.0;
  for (float i = 0.0; i < taps; i++) {
    vec2 p = uv - away * far * blur * i / taps;
    vec2 shift = away * split * (0.35 + far);
    vec4 middle = at(p);
    if (split > 0.0002) {
      vec4 outer = at(p + shift);
      vec4 inner = at(p - shift);
      middle = vec4(outer.r, middle.g, inner.b, max(middle.a, max(outer.a, inner.a)));
    }
    sum += middle;
  }
  sum /= taps;
  float light = dot(sum.rgb, vec3(0.3, 0.6, 0.1));
  sum.rgb = mix(sum.rgb, vec3(light) * vec3(0.72, 0.76, 1.0), gray);
  sum.rgb = mix(sum.rgb, vec3(smoothstep(0.3, 0.36, light)) * sum.a, stark);
  gl_FragColor = sum;
  #include <colorspace_fragment>
}`

/** Bends the finished picture of the stage. Costs nothing while nothing is bent. */
export function createLens(renderer: WebGLRenderer) {
  const size = new Vector2()
  let sheet: WebGLRenderTarget | null = null
  const uniforms = {
    map: { value: null as WebGLRenderTarget['texture'] | null },
    center: { value: new Vector2(0.5, 0.5) },
    aspect: { value: 1 },
    split: { value: 0 },
    blur: { value: 0 },
    wave: { value: 0 },
    radius: { value: 0 },
    slash: { value: new Vector2(1, 0) },
    cut: { value: 0 },
    gray: { value: 0 },
    stark: { value: 0 }
  }
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const film = new Scene()
  film.add(quad)
  let starkFor = 0

  /** Around a point of the picture, 0 to 1 from the bottom left. */
  function hit(x: number, y: number, force: number, inward = false) {
    uniforms.center.value.set(x, y)
    uniforms.split.value = Math.max(uniforms.split.value, 0.034 * force)
    uniforms.wave.value = (inward ? -0.075 : 0.075) * force
    uniforms.radius.value = 0
  }
  function rush(force: number) {
    uniforms.blur.value = Math.max(uniforms.blur.value, 0.3 * force)
  }
  function sever(angle: number, force: number) {
    uniforms.slash.value.set(Math.cos(angle), -Math.sin(angle))
    uniforms.cut.value = 0.05 * force
  }
  /** Pure black and white for a moment, like a panel in a comic. */
  function burnOut(span: number) {
    starkFor = Math.max(starkFor, span)
  }

  function step(dt: number) {
    const fade = (value: number, rate: number) => {
      const next = value * Math.exp(-dt * rate)
      return Math.abs(next) < 0.0004 ? 0 : next
    }
    uniforms.split.value = fade(uniforms.split.value, 6.5)
    uniforms.blur.value = fade(uniforms.blur.value, 9)
    uniforms.wave.value = fade(uniforms.wave.value, 4)
    uniforms.cut.value = fade(uniforms.cut.value, 7)
    uniforms.radius.value += dt * 1.7
    uniforms.stark.value = starkFor > 0 ? 1 : 0
    starkFor = Math.max(0, starkFor - dt)
  }

  function render(scene: Scene, camera: Camera) {
    const { split, blur, wave, cut, gray, stark } = uniforms
    const bent = [split, blur, wave, cut, gray, stark].some(({ value }) => value !== 0)
    if (!bent) return renderer.render(scene, camera)
    renderer.getDrawingBufferSize(size)
    if (!sheet)
      sheet = new WebGLRenderTarget(size.x, size.y, {
        magFilter: NearestFilter,
        minFilter: NearestFilter,
        colorSpace: SRGBColorSpace
      })
    else if (sheet.width !== size.x || sheet.height !== size.y) sheet.setSize(size.x, size.y)
    uniforms.map.value = sheet.texture
    uniforms.aspect.value = size.x / size.y
    renderer.setRenderTarget(sheet)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(film, camera)
  }

  function reset() {
    for (const item of [
      uniforms.split,
      uniforms.blur,
      uniforms.wave,
      uniforms.cut,
      uniforms.gray,
      uniforms.stark
    ])
      item.value = 0
    starkFor = 0
  }

  function dispose() {
    sheet?.dispose()
    quad.geometry.dispose()
    material.dispose()
  }

  return {
    hit,
    rush,
    sever,
    burnOut,
    step,
    render,
    reset,
    dispose,
    set gray(value: number) {
      uniforms.gray.value = value
    }
  }
}
