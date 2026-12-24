import { Vector3 } from 'three'
import {
  ease,
  enemyWeapon,
  finale,
  impact,
  inks,
  PIXELS,
  prepare,
  recovery,
  shockwave,
  sparks,
  spell,
  statusInk,
  strike,
  weapon
} from './battle-art.ts'
import { type Battle, type BattleEvent, FOE, type Snapshot, type Team, US } from './engine.ts'
import { BIG, forceOf, HUGE } from './juice.ts'
import { type Actor, clearLook } from './scene-actor.client.ts'
import type { SceneClock } from './scene-clock.ts'
import type { SceneEffects } from './scene-effects.client.ts'
import type { SceneStage } from './scene-stage.client.ts'
import { skillArt } from './skill-art.ts'
import { statusLook } from './status-effects.ts'
import { type StatusId, statuses } from './statuses.ts'
import { readLook } from './unit-art.ts'

type EventOf<T extends BattleEvent['type']> = Extract<BattleEvent, { type: T }>

/** Directs one event at a time. Only the contact callback advances the HUD and sound. */
export function createSceneEvents(
  stage: SceneStage,
  effects: SceneEffects,
  clock: SceneClock,
  calm: boolean
) {
  const { middle, right, toScreen } = stage
  const { paint, pop, flash, crash, explode, fly, showStatus } = effects
  const { tween, wait } = clock
  let generation = 0
  let acting = 0
  let side: Team = US
  let shot = 0
  let maxHp: [number, number] = [1, 1]
  let formHp: number[] = []
  /** Whether this turn wins the battle. */
  let deciding = false
  let chain = 0

  const actorOf = (team: Team) => (team === US ? stage.line[acting] : stage.foe)
  const blow = () => ({ chain, reserveFlash: deciding && side === US })

  function reset() {
    // Skip can interrupt a flight, a form change or the victory animation.
    generation++
    acting = shot = chain = 0
    side = US
    deciding = false
  }

  /** Learn how much HP each side has, to tell a scratch from a heavy blow. */
  function begin(battle: Battle) {
    formHp = battle.forms.map((form) => form.hp)
    maxHp = [battle.hp, formHp[0]]
  }

  function startTurn(wins: boolean) {
    deciding = wins
  }

  /** Slow motion for the blow that wins, but not for one that only ends a form. */
  function decide() {
    if (!deciding || calm) return
    clock.slowFinale()
  }

  // The party shares its conditions. Dye the whole line, but draw the moving
  // signs only once, on the ally at the front.
  function carry(amounts?: Snapshot['statuses']) {
    const { line, foe } = stage
    const allies = amounts ? statusLook(amounts[US]) : clearLook
    const caster = line[acting]
    if (caster && allies.combo > 1 && allies.combo > caster.look.combo)
      showStatus(caster, 'combo', 0.32, 0.58)
    for (const actor of line) actor.look = allies
    if (foe) foe.look = amounts ? statusLook(amounts[FOE]) : clearLook
  }

  function damage(
    actor: Actor,
    event: EventOf<'hit' | 'hurt'>,
    force: number,
    big: boolean,
    icon?: StatusId
  ) {
    const tick = event.type === 'hurt' ? ' is-tick' : ''
    const size = big ? ' is-big' : ''
    const huge = force >= HUGE ? ' is-huge' : ''
    const ours = event.team === US ? ' is-ours' : ''
    pop(actor, String(event.amount), `is-damage${tick}${size}${huge}${ours}`, icon, force)
  }

  function miss(event: EventOf<'hit'>, target: Actor, caster: Actor | null) {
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

  async function lunge(caster: Actor, target: Actor, force: number, mine: number) {
    const origin = caster.group.position.clone()
    const reach = target.group.position
      .clone()
      .sub(origin)
      .multiplyScalar(side === FOE ? 0.24 + force * 0.24 : 0.5 + force * 0.32)
    await tween(0.08, (t) => caster.group.position.copy(origin).addScaledVector(reach, t * t))
    if (mine !== generation) return
    void tween(0.12, (t) => caster.group.position.copy(origin).addScaledVector(reach, 1 - ease(t)))
  }

  async function attack(event: EventOf<'hit'>, land: () => void, mine: number) {
    const target = actorOf(event.team)
    if (!target) return land()
    const caster = actorOf(side)
    const mirror = event.result === 'reflected' ? actorOf(event.team === US ? FOE : US) : null
    const style =
      side === FOE ? enemyWeapon(stage.foeArt) : weapon(readLook(stage.party[acting].look).gear)
    const ink = event.element ? inks[event.element] : side === FOE ? inks.foe : inks.blade
    const reverse = shot++ % 2 === 1
    // Each further hit of a combo lands a little harder and comes a little sooner.
    const lethal = event.hp === 0 && event.amount > 0
    const force = lethal
      ? 1
      : event.amount && Math.min(1, forceOf(event.amount, maxHp[event.team]) + chain * 0.035)
    const big = force >= BIG
    const scale = target.effectScale * (1 + force * 0.75)
    const at = middle(target)
    if (mirror) {
      if (caster && caster !== mirror) await fly(caster, mirror, ink, 26)
      if (mine !== generation) return
      pop(mirror, '反射', 'is-word', 'reflect')
      showStatus(mirror, 'reflect', 0.44)
      await fly(mirror, target, ink, -18)
    } else if (caster && caster !== target) {
      if (!event.physical || style === 'shot')
        await fly(caster, target, ink, event.physical ? 0 : 32)
      else if (!calm) await lunge(caster, target, force, mine)
    }
    if (mine !== generation) return
    land()

    if (event.result === 'miss') return miss(event, target, caster)
    const guarded = event.by === 'barrier'
    const element = event.element
    if (guarded) showStatus(target, 'barrier', 0.38)
    let lit = false
    if (lethal) decide()
    if (event.amount) {
      lit = crash(target, ink, force, {
        ...blow(),
        element,
        slash: event.physical && (style === 'slash' || style === 'claw'),
        reverse
      })
      if (lit && (big || side === FOE))
        void paint(at, 0.43, (c, t) => shockwave(c, t, ink), 1 + force * 0.6)
      void paint(
        at,
        big ? 0.6 : 0.43,
        (c, t) => {
          if (element) spell(c, t, element)
          if (event.physical) {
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
    }
    void paint(
      at,
      big ? 0.74 : 0.53,
      (c, t) => sparks(c, t, guarded ? inks.ice : ink, big ? 48 : 26, big ? 158 : 129),
      lit ? scale : scale * 0.7
    )
    damage(target, event, force, big, guarded ? 'barrier' : undefined)
    const rest = big ? 0.3 + force * 0.16 : element ? 0.24 : 0.17
    return wait(Math.max(0.08, rest * 0.88 ** chain++))
  }

  async function changeForm(event: EventOf<'form'>, art: (form: number) => string, mine: number) {
    const old = stage.foe
    if (old) {
      void paint(middle(old), 0.69, (c, t) => finale(c, t, inks.dark))
      await explode(old, inks.dark, 0.55, blow())
    }
    if (mine !== generation) return
    await stage.setFoe(art(event.form))
    const next = stage.foe
    if (!next || mine !== generation) return
    carry(event.statuses)
    await tween(0.35, (t) => {
      next.group.position.y = calm ? 0 : (1 - t * t) * 7
    })
    if (mine !== generation) return
    maxHp[FOE] = formHp[event.form] ?? maxHp[FOE]
    flash(next, inks.holy, 0.5, 0.36)
    crash(next, inks.foe, 0.8, blow())
    void paint(next.home, 0.58, (c, t) => {
      prepare(c, t, true)
      sparks(c, t, inks.foe, 36, 155)
    })
    return wait(0.32)
  }

  async function act(event: EventOf<'act'>, mine: number, following?: BattleEvent) {
    acting = event.slot
    side = event.team
    shot = chain = 0
    const actor = actorOf(event.team)
    if (!actor) return
    const scale = actor.effectScale
    const enemy = event.team === FOE
    if (!enemy) actor.active = true
    const from = actor.home
    const to = enemy ? from.clone().add(new Vector3(0, 0, 1.1)) : new Vector3(-1.55, 0, -0.85)
    const interrupted =
      following?.type === 'blocked' || (following?.type === 'note' && following.by === 'frog')
    const move = tween(enemy ? 0.25 : 0.2, (t) => {
      actor.group.position.lerpVectors(from, to, calm ? 1 : ease(t))
      if (!calm && !interrupted)
        actor.group.position.y = Math.sin(t * Math.PI) * (enemy ? 0.32 : 0.95)
    })
    if (!interrupted) {
      const skill = enemy ? event.name : stage.party[acting].id
      const floor = (actor.torso * PIXELS) / scale
      if (skill)
        void paint(
          () => middle(actor),
          enemy ? 0.55 : 0.45,
          (c, t) => skillArt(c, t, skill, enemy, floor),
          scale
        )
    }
    await move
    if (mine !== generation) return
    if (enemy && event.name) pop(actor, event.name, 'is-name')
    if (enemy && !interrupted) flash(actor, inks.foe, 0.24)
    return wait(enemy ? 0.18 : 0.1)
  }

  function hurt(event: EventOf<'hurt'>, actor: Actor) {
    const at = middle(actor)
    const scale = actor.effectScale
    const lethal = event.hp === 0
    const blown = event.by === 'bomb' || event.by === 'doom'
    const force = lethal
      ? 1
      : Math.min(1, forceOf(event.amount, maxHp[event.team]) * (blown ? 1.3 : 0.8))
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
    if (lethal) decide()
    crash(actor, ink, force, {
      ...blow(),
      element: ink === inks.fire ? 'fire' : ink === inks.dark ? 'dark' : undefined
    })
    if (event.team === FOE) effects.tally(event.amount)
    damage(actor, event, force, heavy, event.by === 'pay' ? undefined : event.by)
    return wait(heavy ? 0.4 : 0.2)
  }

  function restoreOrMark(event: EventOf<'heal' | 'status'>, actor: Actor) {
    const id = event.by ?? (event.type === 'status' ? event.status : undefined)
    const ink = id ? statusInk(id) : inks.heal
    if (id) showStatus(actor, id, 0.59)
    else {
      const scale = actor.effectScale
      const floor = (actor.torso * PIXELS) / scale
      void paint(middle(actor), 0.59, (c, t) => recovery(c, t, floor), scale)
    }
    effects.enchant(actor, ink, !!id && statuses[id].kind === 'debuff')
    if (event.type === 'heal') pop(actor, `+${event.amount}`, 'is-heal', event.by)
    else {
      const spec = statuses[event.status]
      const text = event.by ? `${spec.name}減少` : spec.name
      pop(actor, text, `is-mark is-${event.by ? 'debuff' : spec.kind}`, id)
    }
    return wait(0.3)
  }

  /** Resolve when the next event may start. HP and sound follow contact. */
  async function show(
    event: BattleEvent,
    art: (form: number) => string,
    contact: () => void,
    following?: BattleEvent
  ) {
    const land = () => {
      if (event.type !== 'form') carry(event.statuses)
      contact()
    }
    const mine = generation
    await stage.arrival
    if (mine !== generation) return
    if (event.type === 'hit') return attack(event, land, mine)
    if (
      event.type === 'status' &&
      !event.by &&
      event.team !== side &&
      statuses[event.status].kind === 'debuff'
    ) {
      const caster = actorOf(side)
      const victim = actorOf(event.team)
      if (caster && victim) await fly(caster, victim, statusInk(event.status), 22, event.status)
      if (mine !== generation) return
      if (victim) effects.gather(toScreen(middle(victim)), statusInk(event.status), 12)
    }
    land()

    if (event.type === 'form') return changeForm(event, art, mine)
    if (event.type === 'act') return act(event, mine, following)
    const actor = actorOf(event.team)
    if (!actor) return
    switch (event.type) {
      case 'hurt':
        return hurt(event, actor)
      case 'heal':
      case 'status':
        return restoreOrMark(event, actor)
      case 'resist':
        showStatus(actor, event.by, 0.46)
        pop(actor, `${statuses[event.by].name}で無効`, 'is-word', event.by)
        return wait(0.28)
      case 'blocked':
        showStatus(actor, event.by, 0.56)
        pop(actor, `${statuses[event.by].name}で行動不可`, 'is-word', event.by)
        return wait(0.4)
      case 'note':
        if (event.by) showStatus(actor, event.by, 0.48)
        else
          void paint(
            middle(actor),
            0.48,
            (c, t) => sparks(c, t, inks.holy, 18, 82),
            actor.effectScale
          )
        pop(actor, event.text, 'is-word', event.by)
        return wait(0.32)
    }
  }

  /** Whoever has acted steps back into the line. */
  async function endTurn(slot: number, after: Snapshot) {
    carry(after.statuses)
    effects.alarm = after.hp[US] > 0 && after.hp[US] <= maxHp[US] * 0.3
    const moves: Promise<void>[] = []
    for (const [who, dim] of [
      [stage.line[slot], 0.45],
      [stage.foe, 0]
    ] as const) {
      if (!who) continue
      const from = who.group.position.clone()
      if (from.distanceTo(who.home) < 0.01) continue
      moves.push(
        tween(0.16, (t) => {
          who.group.position.lerpVectors(from, who.home, calm ? 1 : t)
          who.dim = dim * t
          if (t === 1) who.active = false
        })
      )
    }
    await Promise.all(moves)
  }

  function newRound() {
    for (const actor of stage.line) actor.dim = 0
  }

  /** `land` marks the moment the outcome is seen: the explosion, or the party going down. */
  async function finish(won: boolean, skip: boolean, land: () => void) {
    // The result is already known, even if the final form hasn't loaded yet.
    if (skip) {
      if (won) stage.removeFoe()
      for (const actor of stage.line) actor.dim = won ? 0 : 0.6
      land()
      return
    }
    const mine = generation
    await stage.arrival
    if (mine !== generation) return
    const { line, foe } = stage
    effects.alarm = false
    carry()
    if (won) {
      // A failed download must never play a defeat animation for a win.
      if (!foe) return land()
      const fallen = foe
      const at = middle(fallen)
      if (!calm) {
        // It holds together for a moment, shaking harder and harder as light leaks out.
        effects.dusk = 1.5
        fallen.tint(inks.holy[2].slice(1))
        effects.gather(toScreen(at), inks.holy, 56, 0.42)
        await tween(0.44, (t) => {
          fallen.kick = Math.sin(t * 95) * 0.34 * t
          fallen.flash = t * t
          fallen.squash = -0.5 * t * t
        })
        if (mine !== generation) return
        fallen.flash = fallen.kick = fallen.squash = 0
      }
      land()
      void paint(at, 0.45, (c, t) => finale(c, t, inks.holy), 1.2)
      await explode(fallen, inks.holy, 1, blow())
      if (mine !== generation) return
      for (const [i, actor] of line.entries()) {
        actor.dim = 0
        if (!calm)
          void tween(0.9, (t) => {
            actor.group.position.y = Math.abs(Math.sin(t * Math.PI * 3 + i)) * 0.8 * (1 - t)
          })
      }
      await wait(0.6)
    } else {
      land()
      for (const actor of line) actor.dim = 0.6
      if (foe) void paint(foe.home, 0.48, (c, t) => prepare(c, t, true))
      return effects.defeat()
    }
  }

  return {
    begin,
    startTurn,
    show,
    endTurn,
    newRound,
    finish,
    reset,
    get acting() {
      return acting
    }
  }
}
