import { enemyWeapon, weapon } from './attack-style.ts'
import { ease, impact, inks, shockwave, sparks, spell, statusInk, strike } from './battle-art.ts'
import { type BattleEvent, FOE, type Team, US } from './engine.ts'
import { BIG, forceOf, HUGE } from './juice.ts'
import type { Actor } from './scene-actor.client.ts'
import type { SceneClock } from './scene-clock.ts'
import type { Blow, SceneEffects } from './scene-effects.client.ts'
import type { SceneStage } from './scene-stage.client.ts'
import { type StatusId, statuses } from './statuses.ts'
import { readLook } from './unit-art.ts'

type Hit = Extract<BattleEvent, { type: 'hit' }>
type Hurt = Extract<BattleEvent, { type: 'hurt' }>
type Aim = {
  side: Team
  slot: number
  reverse: boolean
  maxHp: number
  blow: Blow
}

/** Play the travel and the impact separately so the log advances at contact. */
export function createSceneDamage(
  stage: SceneStage,
  effects: SceneEffects,
  clock: SceneClock,
  calm: boolean
) {
  const { middle, right, actorAt } = stage
  const { paint, pop, flash, crash, fly, showStatus } = effects
  const { tween, wait } = clock

  function damage(actor: Actor, event: Hit | Hurt, force: number, big: boolean, icon?: StatusId) {
    const tick = event.type === 'hurt' ? ' is-tick' : ''
    const size = big ? ' is-big' : ''
    const huge = force >= HUGE ? ' is-huge' : ''
    const ours = event.team === US ? ' is-ours' : ''
    pop(actor, String(event.amount), `is-damage${tick}${size}${huge}${ours}`, icon, force)
  }

  function miss(event: Hit, target: Actor, caster: Actor | null) {
    const by = event.by
    const affected = by && statuses[by].kind === 'debuff' && caster ? caster : target
    if (by) showStatus(affected, by, 0.36, affected.effectScale * 0.8)
    pop(affected, by === 'blind' ? 'ミス' : event.terms[0], 'is-word', by)
    if (calm || by !== 'evade') return wait(0.22)
    const origin = target.group.position.clone()
    return tween(0.22, (t) =>
      target.group.position
        .copy(origin)
        .addScaledVector(right, Math.sin(t * Math.PI) * (target === stage.foe ? 1 : -1))
    )
  }

  async function lunge(caster: Actor, target: Actor, reachScale: number, signal: AbortSignal) {
    const origin = caster.group.position.clone()
    const reach = target.group.position.clone().sub(origin).multiplyScalar(reachScale)
    await tween(0.08, (t) => caster.group.position.copy(origin).addScaledVector(reach, t * t))
    if (signal.aborted) return
    void tween(0.12, (t) => caster.group.position.copy(origin).addScaledVector(reach, 1 - ease(t)))
  }

  type Shot = NonNullable<Awaited<ReturnType<typeof approach>>>

  /** Capture the target before it moves or changes appearance at contact. */
  async function approach(event: Hit, aim: Aim, signal: AbortSignal) {
    const { side, slot, maxHp, blow } = aim
    const target = actorAt(event.team, slot)
    if (!target) return
    const caster = actorAt(side, slot)
    const mirror = event.result === 'reflected' ? actorAt(event.team === US ? FOE : US, slot) : null
    const style =
      side === FOE ? enemyWeapon(stage.foeArt) : weapon(readLook(stage.party[slot].look).gear)
    const ink = event.element ? inks[event.element] : side === FOE ? inks.foe : inks.blade
    // Each further hit of a combo lands a little harder and comes a little sooner.
    const lethal = event.hp === 0 && event.amount > 0
    const force = lethal
      ? 1
      : event.amount && Math.min(1, forceOf(event.amount, maxHp) + blow.chain * 0.035)
    const scale = target.effectScale * (1 + force * 0.75)
    const at = middle(target)
    if (mirror) {
      if (caster && caster !== mirror) await fly(caster, mirror, ink, 26)
      if (signal.aborted) return
      pop(mirror, '反射', 'is-word', 'reflect')
      showStatus(mirror, 'reflect', 0.44)
      await fly(mirror, target, ink, -18)
    } else if (caster && caster !== target) {
      if (!event.physical || style === 'shot')
        await fly(caster, target, ink, event.physical ? 0 : 32)
      else if (!calm) {
        const reach = side === FOE ? 0.24 + force * 0.24 : 0.5 + force * 0.32
        await lunge(caster, target, reach, signal)
      }
    }
    return { event, target, caster, style, ink, force, lethal, scale, at, aim } as const
  }

  /** The flash gate decides which layers may light up on this hit. */
  function drawStrike(shot: Shot, big: boolean) {
    const { event, target, style, ink, force, at, scale } = shot
    const { side, reverse, blow } = shot.aim
    const { element, physical } = event
    const lit = crash(target, ink, force, {
      ...blow,
      element,
      slash: physical && (style === 'slash' || style === 'claw'),
      reverse
    })
    if (lit && (big || side === FOE))
      void paint(at, 0.43, (c, t) => shockwave(c, t, ink), 1 + force * 0.6)
    void paint(
      at,
      big ? 0.6 : 0.43,
      (c, t) => {
        if (element) spell(c, t, element)
        if (physical) {
          strike(c, t, ink, style, reverse)
          if (lit && big && style === 'slash') strike(c, t, ink, style, !reverse)
        }
      },
      lit ? scale : target.effectScale * 0.8
    )
    if (lit)
      void paint(
        at,
        big ? 0.32 : 0.21,
        (c, t) => impact(c, t, ink, big),
        scale * (element ? 0.62 : 0.82)
      )
    flash(target, ink, lit ? 0.54 + force * 0.4 : 0.2, 0.16 + force * 0.5)
    if (event.team === FOE) effects.tally(event.amount)
    return lit
  }

  function land(shot: Shot) {
    const { event, target, caster, ink, force, at, scale } = shot
    if (event.result === 'miss') return miss(event, target, caster)
    const big = force >= BIG
    const guarded = event.by === 'barrier'
    if (guarded) showStatus(target, 'barrier', 0.38)
    // Even a fully absorbed hit throws sparks and keeps the combo going.
    const lit = event.amount > 0 && drawStrike(shot, big)
    void paint(
      at,
      big ? 0.74 : 0.53,
      (c, t) => sparks(c, t, guarded ? inks.ice : ink, big ? 48 : 26, big ? 158 : 129),
      lit ? scale : scale * 0.7
    )
    damage(target, event, force, big, guarded ? 'barrier' : undefined)
    const rest = big ? 0.3 + force * 0.16 : event.element ? 0.24 : 0.17
    return wait(Math.max(0.08, rest * 0.88 ** shot.aim.blow.chain))
  }

  function hurt(event: Hurt, actor: Actor, maxHp: number, blow: Blow) {
    const at = middle(actor)
    const scale = actor.effectScale
    const lethal = event.hp === 0
    const blown = event.by === 'bomb' || event.by === 'doom'
    const force = lethal ? 1 : Math.min(1, forceOf(event.amount, maxHp) * (blown ? 1.3 : 0.8))
    const heavy = blown || force >= BIG
    const ink = event.by === 'pay' ? inks.foe : statusInk(event.by)
    if (event.by !== 'pay')
      showStatus(actor, event.by, heavy ? 0.65 : 0.42, scale * (heavy ? 1 : 0.74))
    if (blown || event.by === 'pay')
      void paint(
        at,
        blown ? 0.56 : 0.35,
        (c, t) => {
          if (blown) spell(c, t, event.by === 'bomb' ? 'fire' : 'dark')
          sparks(c, t, ink, blown ? 28 : 10, blown ? 105 : 50)
        },
        scale
      )
    flash(actor, ink, 0.5, 0.07 + force * 0.4)
    crash(actor, ink, force, {
      ...blow,
      element: ink === inks.fire ? 'fire' : ink === inks.dark ? 'dark' : undefined
    })
    if (event.team === FOE) effects.tally(event.amount)
    damage(actor, event, force, heavy, event.by === 'pay' ? undefined : event.by)
    return wait(heavy ? 0.4 : 0.2)
  }

  return { approach, land, hurt }
}
