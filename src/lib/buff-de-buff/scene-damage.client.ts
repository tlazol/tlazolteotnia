import type { Vector3 } from 'three'
import { enemyWeapon, weapon } from './attack-style.ts'
import {
  ease,
  impact,
  inks,
  lookOf,
  shockwave,
  sparks,
  spell,
  statusInk,
  strike
} from './battle-art.ts'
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
  /** The spot the attacker stepped forward to, and returns to between blows. */
  stand: Vector3
  reverse: boolean
  maxHp: number
  blow: Blow
}

/** How far an attacker draws back before a charge, in tiles. */
const DRAW_BACK = 0.8
const DRAW_BACK_HEAVY = 1.3
/** The pause before a heavy charge. A light one has to fit in the usual pause. */
const HEAVY_PAUSE = 0.32
/** How low they crouch. The enemy is far larger, and turns to rubber at an ally's depth. */
const CROUCH = [0.8, 0.45]
const CHARGE = 0.08
const STEP_BACK = 0.12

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
    // A weakness also doubles what the enemy reflects, but that hurts us.
    const weak = event.type === 'hit' && event.weak && !ours ? ' is-weak' : ''
    pop(actor, String(event.amount), `is-damage${tick}${size}${huge}${ours}${weak}`, icon, force)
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

  const styleOf = ({ side, slot }: Aim) =>
    side === FOE ? enemyWeapon(stage.foeArt) : weapon(readLook(stage.party[slot].look).gear)

  const isPhysical = ({ natures }: Hit) => natures.includes('physical')

  /** Whether the attacker runs up to the target instead of sending something across. */
  const charges = (event: Hit, aim: Aim) =>
    !calm &&
    isPhysical(event) &&
    event.result !== 'reflected' &&
    event.team !== aim.side &&
    styleOf(aim) !== 'shot'

  function inkOf(event: Hit, side: Team) {
    const look = lookOf(event)
    if (look) return inks[look]
    return side === FOE ? inks.foe : inks.blade
  }

  /** Each further hit of a combo lands a little harder and comes a little sooner. */
  const forceBehind = (event: Hit, { maxHp, blow }: Aim) =>
    event.hp === 0 && event.amount > 0
      ? 1
      : event.amount && Math.min(1, forceOf(event.amount, maxHp) + blow.chain * 0.035)

  /**
   * The pause before a blow. Someone about to charge draws back and crouches, which gives the
   * charge its weight. Only a heavy blow takes longer: it trembles and gathers light.
   */
  function windUp(event: Hit, aim: Aim, pause: number) {
    const target = actorAt(event.team, aim.slot)
    const caster = actorAt(aim.side, aim.slot)
    if (!target || !caster || !charges(event, aim)) return wait(pause)
    const heavy = forceBehind(event, aim) >= BIG
    const away = aim.stand
      .clone()
      .sub(target.group.position)
      .setLength(heavy ? DRAW_BACK_HEAVY : DRAW_BACK)
    if (heavy) {
      const at = middle(caster).add(away)
      effects.gather(stage.toScreen(at), inkOf(event, aim.side), 36, HEAVY_PAUSE)
    }
    return tween(heavy ? HEAVY_PAUSE : pause, (t) => {
      caster.group.position.copy(aim.stand).addScaledVector(away, ease(t))
      caster.squash = CROUCH[aim.side] * ease(t)
      caster.kick = heavy && t < 1 ? Math.sin(t * 60) * 0.07 * t : 0
    })
  }

  function charge(caster: Actor, target: Actor, stand: Vector3, reach: number) {
    const from = caster.group.position.clone()
    const to = stand.clone().lerp(target.group.position, reach)
    const crouch = caster.squash
    return tween(CHARGE, (t) => {
      caster.group.position.lerpVectors(from, to, t * t)
      caster.squash = crouch * (1 - t)
    })
  }

  /** Hold the pose of the blow for `stay`, then step back. */
  function stepBack(caster: Actor, stand: Vector3, stay: number) {
    const from = caster.group.position.clone()
    const span = stay + STEP_BACK
    void tween(span, (t) => {
      const back = Math.max(0, 1 - ((1 - t) * span) / STEP_BACK)
      caster.group.position.lerpVectors(from, stand, ease(back))
    })
  }

  type Shot = NonNullable<Awaited<ReturnType<typeof approach>>>

  /** Capture the target before it moves or changes appearance at contact. */
  async function approach(event: Hit, aim: Aim, signal: AbortSignal) {
    const { side, slot, stand } = aim
    const target = actorAt(event.team, slot)
    if (!target) return
    const caster = actorAt(side, slot)
    const mirror = event.result === 'reflected' ? actorAt(event.team === US ? FOE : US, slot) : null
    const style = styleOf(aim)
    const ink = inkOf(event, side)
    const lethal = event.hp === 0 && event.amount > 0
    const force = forceBehind(event, aim)
    const scale = target.effectScale * (1 + force * 0.75)
    const at = middle(target)
    const charged = charges(event, aim)
    if (mirror) {
      if (caster && caster !== mirror) await fly(caster, mirror, ink, 26)
      if (signal.aborted) return
      pop(mirror, '反射', 'is-word', 'reflect')
      showStatus(mirror, 'reflect', 0.44)
      await fly(mirror, target, ink, -18)
    } else if (caster && caster !== target) {
      if (charged) {
        const reach = side === FOE ? 0.24 + force * 0.24 : 0.5 + force * 0.32
        await charge(caster, target, stand, reach)
      } else if (!isPhysical(event) || style === 'shot')
        await fly(caster, target, ink, isPhysical(event) ? 0 : 32)
    }
    return { event, target, caster, charged, style, ink, force, lethal, scale, at, aim } as const
  }

  /** The flash gate decides which layers may light up on this hit. */
  function drawStrike(shot: Shot, big: boolean) {
    const { event, target, style, ink, force, at, scale } = shot
    const { side, reverse, blow } = shot.aim
    const look = lookOf(event)
    const physical = isPhysical(event)
    const lit = crash(target, ink, force, {
      ...blow,
      look,
      slash: physical && (style === 'slash' || style === 'claw'),
      reverse
    })
    if (lit && (big || side === FOE))
      void paint(at, 0.43, (c, t) => shockwave(c, t, ink), 1 + force * 0.6)
    void paint(
      at,
      big ? 0.6 : 0.43,
      (c, t) => {
        if (look) spell(c, t, look)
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
        scale * (look ? 0.62 : 0.82)
      )
    flash(target, ink, lit ? 0.54 + force * 0.4 : 0.2, 0.16 + force * 0.5)
    if (event.team === FOE) effects.tally(event.amount)
    return lit
  }

  /** Until the `last` blow of a combo, the attacker needs the room for another run-up. */
  function land(shot: Shot, last: boolean) {
    const { event, target, caster, charged, ink, force, at, scale, aim } = shot
    const big = force >= BIG
    const pause = big ? 0.3 + force * 0.16 : lookOf(event) ? 0.24 : 0.17
    const rest = Math.max(0.08, pause * 0.88 ** aim.blow.chain)
    // The light of a heavy blow hides the attacker. Let it fade on the pose, not on the way back.
    if (charged && caster) stepBack(caster, aim.stand, big && last ? rest : 0)
    if (event.result === 'miss') return miss(event, target, caster)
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
    return wait(rest)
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
      look: ink === inks.fire ? 'fire' : ink === inks.dark ? 'dark' : undefined
    })
    if (event.team === FOE) effects.tally(event.amount)
    damage(actor, event, force, heavy, event.by === 'pay' ? undefined : event.by)
    return wait(heavy ? 0.4 : 0.2)
  }

  return { windUp, approach, land, hurt }
}
