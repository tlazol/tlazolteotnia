import { Vector3, type WebGLRenderer } from 'three'
import { type Ink, type Look, PIXELS, statusInk, trail } from './battle-art.ts'
import { createBattleLayer } from './battle-layer.client.ts'
import { cleave, glory, halo, nova, rush, storm } from './burst-art.ts'
import { createBurstLayer } from './burst-layer.client.ts'
import { FOE, type Nature, type Team, US } from './engine.ts'
import { createGround } from './ground.client.ts'
import { BIG, createShaker, HUGE } from './juice.ts'
import { createLens } from './lens.client.ts'
import type { Actor } from './scene-actor.client.ts'
import type { FrameTime, SceneClock } from './scene-clock.ts'
import type { SceneParts, SceneStage, StageSize } from './scene-stage.client.ts'
import { SHATTER, shatter } from './shatter.client.ts'
import { statusArt } from './status-effects.ts'
import { emblem } from './status-motion.ts'
import type { StatusId } from './statuses.ts'
import { createTally } from './tally.client.ts'

export type Blow = {
  chain: number
  reserveFlash: boolean
  look?: Look
  slash?: boolean
  reverse?: boolean
}

export type SceneEffects = ReturnType<typeof createSceneEffects>

/** Owns the drawing layers and applies one motion and flash policy across all of them. */
export function createSceneEffects(
  parts: SceneParts,
  renderer: WebGLRenderer,
  stage: SceneStage,
  clock: SceneClock,
  calm: boolean
) {
  const { screen, overlay, fx, partyHud, foeHud } = parts
  const { scene, camera, right, up, middle, toScreen } = stage
  const { tween, wait } = clock
  const ground = createGround(scene)

  // What the whole screen does when a blow lands.
  const gloom = document.createElement('div')
  gloom.className = 'bdb-gloom'
  fx.appendChild(gloom)
  const burst = createBurstLayer(fx, tween, calm)
  const layer = createBattleLayer(fx, overlay, camera, tween, calm)
  const { paint } = layer
  const tally = createTally(fx, calm)
  const lens = createLens(renderer)
  const shaker = createShaker()
  /** How dark the world behind the fighters is, and where that is heading. */
  let dark = 0
  let dusk = 0
  let blast: ReturnType<typeof shatter> | null = null
  const spot = new Vector3()

  function pop(
    actor: Actor,
    text: string,
    kind: string,
    icon?: StatusId,
    force = 0,
    natures?: readonly Nature[]
  ) {
    layer.pop(middle(actor), actor === stage.foe, text, kind, icon, force, natures)
  }

  function flash(actor: Actor, ink: Ink, strength: number, recoil = 0) {
    if (calm) return
    actor.tint(ink[2].slice(1))
    void tween(0.19 + recoil * 0.14, (t) => {
      actor.flash = (1 - t) * strength
      actor.kick = Math.sin(t * Math.PI) * (1 - t) * recoil * (actor === stage.foe ? 4 : -4)
      actor.squash = Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t) * Math.min(1, recoil * 2)
    })
  }

  const lensHit = (at: Vector3, force: number, inward = false) => {
    const { x, y } = at.clone().project(camera)
    lens.hit((x + 1) / 2, (y + 1) / 2, force, inward)
  }

  function jolt(team: Team, force: number) {
    const plate = team === FOE ? foeHud : partyHud
    void tween(0.3, (t) => {
      const swing = Math.sin(t * Math.PI * 7) * (1 - t) ** 2 * (4 + force * 16)
      plate.style.transform =
        t < 1 ? `translate(${swing}px, ${-swing * 0.4}px) scale(${1 + force * 0.16 * (1 - t)})` : ''
    })
  }

  /**
   * The whole screen answers a blow: freeze frame, shake, sparks, a wave in the ground. Bright
   * light also has to pass the flash gate, so a fast combo cannot strobe. In between, the hits
   * feed a steady ball of light. Returns whether this blow may light up.
   */
  function crash(
    target: Actor,
    ink: Ink,
    force: number,
    { chain, reserveFlash, look, slash, reverse = false }: Blow
  ) {
    if (calm) return false
    const at = middle(target)
    const point = toScreen(at)
    const ours = target !== stage.foe
    const lean = ours ? -1 : 1
    shaker.hit(force, lean, -0.5)
    clock.freeze(force, chain)
    dusk = Math.max(dusk, Math.min(1, force * 1.5))
    lensHit(at, force, look === 'dark' || look === 'mind')
    ground.strike(target.group.position, force)
    burst.splash(point, ink, force, look, lean)
    jolt(ours ? US : FOE, force)
    if (chain) burst.feed(point, ink, Math.min(0.85, 0.22 + chain * 0.07 + force * 0.4))
    // Nothing may use up the light just before the winning blow.
    if ((reserveFlash && !ours && force < 1) || !clock.allowFlash()) return false
    burst.paint(point, 0.4, (c, t, reach) => halo(c, t, ink, reach * (0.1 + 0.42 * force)))
    if (ours) burst.rim('#ff1230', 0.25 + force * 0.75)
    else burst.rim(ink[1], force * 0.7)
    if (force < BIG) return true
    burst.paint(point, 0.5, (c, t, reach) => nova(c, t, ink, reach * (0.16 + 0.42 * force)))
    burst.paint(point, 0.42, (c, t, reach) => rush(c, t, ink, reach))
    if (look === 'bolt') burst.paint(point, 0.5, (c, t, reach) => storm(c, t, ink, reach))
    if (look === 'holy' || look === 'magic')
      burst.paint(point, 0.7, (c, t, reach) => glory(c, t, [ink[1], ink[2]], reach))
    const angle = reverse ? 0.62 : -0.62
    if (slash) burst.paint(point, 0.46, (c, t, reach) => cleave(c, t, ink, reach, angle))
    if (force < HUGE) return true
    burst.flash(ink[2], 0.5)
    lens.rush(force)
    lens.burnOut(0.07)
    if (slash) lens.sever(angle, force)
    return true
  }

  function fly(from: Actor, to: Actor, ink: Ink, arc: number, id?: StatusId) {
    const start = middle(from)
    const delta = middle(to).sub(start)
    const dx = delta.dot(right) * PIXELS
    const dy = -delta.dot(up) * PIXELS
    return paint(start, 0.14, (c, t) => {
      trail(c, t, ink, dx, dy, arc)
      if (id) emblem(c, id, dx * t, dy * t - arc * Math.sin(t * Math.PI), 36)
    })
  }

  function showStatus(actor: Actor, id: StatusId, span: number, scale = actor.effectScale) {
    const floor = (actor.torso * PIXELS) / scale
    const draw = statusArt[id]
    const ink = statusInk(id)
    void paint(
      () => middle(actor),
      span,
      (c, t) => {
        // Crossfade into the resting mark instead of stacking two ice cages, etc.
        actor.applying.set(id, Math.max(0, 1 - (1 - t) * 2.6))
        draw(c, t, ink, floor)
      },
      scale
    )
  }

  /** Burst a beaten enemy into its own pixels. */
  function explode(actor: Actor, ink: Ink, force: number, blow: Blow) {
    if (calm)
      return tween(0.45, (t) => {
        actor.melt = t
      })
    const { width: wide, height: tall } = actor.body.geometry.parameters
    blast?.dispose()
    // The pieces outlive the actor when the next form takes its place.
    const pieces = shatter(actor.picture, wide, tall)
    blast = pieces
    pieces.mesh.position.copy(actor.group.position)
    pieces.mesh.quaternion.copy(camera.quaternion)
    pieces.mesh.scale.setScalar(actor.size)
    scene.add(pieces.mesh)
    actor.melt = 1
    crash(actor, ink, force, blow)
    void tween(SHATTER, (t) => {
      pieces.time.value = t * SHATTER
      if (t < 1 || blast !== pieces) return
      pieces.dispose()
      blast = null
    })
    return wait(0.32)
  }

  function enchant(actor: Actor, ink: Ink, debuff: boolean) {
    if (calm) return
    flash(actor, ink, 0.22)
    if (debuff) lensHit(middle(actor), 0.15, true)
    else {
      burst.rise(toScreen(actor.group.position), ink, 16, Math.max(14, stage.width * 0.035), 0.32)
      ground.strike(actor.group.position, 0.1)
    }
  }

  function defeat() {
    if (calm) return wait(0.48)
    burst.rim('#ff1230', 1)
    dusk = 1.6
    return tween(0.8, (t) => {
      lens.gray = Math.min(0.9, t * 1.4)
    })
  }

  /** Shake the island and the whole screen around it, and dim the world for a heavy blow. */
  let shaken = false
  function sway(dt: number, scaled: number) {
    const { width, screenHeight } = stage
    const { x, y, roll, zoom } = shaker.step(dt)
    const still = !x && !y && !roll && !zoom
    if (!still || shaken) {
      const swing = Math.min(30, Math.max(13, width * 0.026))
      // Grow just enough to keep the edges of the screen out of sight.
      const cover =
        1 +
        2 * swing * Math.max(Math.abs(x) / width, Math.abs(y) / screenHeight) +
        Math.abs(roll) * 0.034 +
        zoom * 0.018
      screen.style.transform = still
        ? ''
        : `translate3d(${x * swing}px, ${y * swing}px, 0) rotate(${roll * 0.016}rad) scale(${cover})`
      camera.position.addScaledVector(right, -x * 0.32).addScaledVector(up, y * 0.32)
      camera.zoom = 1 + zoom * 0.13
      camera.updateProjectionMatrix()
      shaken = !still
    }
    // Night falls at once and lifts slowly, so a combo keeps it dark instead of flickering.
    dusk = Math.max(0, dusk - Math.min(scaled, dt * 2) * 1.5)
    const wanted = Math.min(1, dusk)
    dark += (wanted - dark) * Math.min(1, dt * (wanted > dark ? 14 : 4))
    if (dark < 0.004) dark = 0
    const shade = (dark * 0.72).toFixed(2)
    if (gloom.style.opacity !== shade) {
      gloom.style.opacity = shade
      ground.dim = dark * 0.62
    }
  }

  // Stay attached during a lunge, knockback, ground wave or camera move. The
  // resting pose is also legible without motion or light.
  function showSigns(actor: Actor | null) {
    if (!actor?.look.visible || actor.melt) return
    const floor = actor.torso * PIXELS
    const radius =
      actor.body.geometry.parameters.width * actor.size * actor.look.scale * PIXELS * 0.42
    spot.copy(actor.body.position)
    actor.group.localToWorld(spot).addScaledVector(up, actor.torso)
    layer.drawAt(
      spot,
      (c, time) => actor.look.draw(c, time, floor, radius, actor === stage.foe, actor.applying),
      calm ? 0 : clock.elapsed,
      camera.zoom
    )
  }

  function prepareFrame({ real, scaled }: FrameTime) {
    const { line, foe } = stage
    if (!calm) sway(real, scaled)
    // Every sheet needs this frame's camera, including the shake.
    camera.updateMatrixWorld()
    layer.clear()
    burst.clear()
    foe?.applying.clear()
    for (const actor of line) actor.applying.clear()
  }

  function render(time: FrameTime, now: number, acting: number) {
    const { line, foe } = stage
    tally.step(time.scaled)
    if (!calm) {
      ground.step(time.drift)
      lens.step(time.lens)
      burst.step(time.drift, time.real)
    }
    for (const actor of line) {
      if (!calm) actor.hop = ground.liftAt(actor.group.position.x, actor.group.position.z)
      const sway = calm || Math.sin(now / 260 + actor.phase) > 0.2 ? 0 : -1 / 36
      actor.pose(right, 1 + sway)
    }
    if (foe) {
      if (!calm) foe.hop = ground.liftAt(foe.group.position.x, foe.group.position.z) * 0.6
      foe.pose(right, 1 + (calm ? 0 : Math.sin(now / 520) * 0.018))
    }
    showSigns(foe)
    showSigns(line[acting])
    lens.render(scene, camera)
  }

  function reset() {
    layer.reset()
    burst.reset()
    tally.reset()
    lens.reset()
    shaker.reset()
    ground.reset()
    blast?.dispose()
    blast = null
    dark = dusk = 0
    screen.style.transform = ''
    foeHud.style.transform = partyHud.style.transform = ''
  }

  return {
    setTheme: ground.setTheme,
    resize(size: StageSize) {
      burst.resize(size.width, size.screenHeight)
      layer.resize(size)
    },
    prepareFrame,
    render,
    reset,
    dispose() {
      ground.dispose()
      lens.dispose()
      overlay.replaceChildren()
      fx.replaceChildren()
    },
    tally: tally.hit,
    restTally: tally.rest,
    set alarm(value: boolean) {
      burst.alarm = value
    },
    set dusk(value: number) {
      dusk = value
    },
    gather: burst.gather,
    paint,
    pop,
    flash,
    crash,
    fly,
    showStatus,
    explode,
    enchant,
    defeat
  }
}
