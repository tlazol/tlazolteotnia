import { Vector3 } from 'three'
import {
  bulb,
  ease,
  finale,
  inks,
  PIXELS,
  prepare,
  recovery,
  sparks,
  statusInk
} from './battle-art.ts'
import { type Battle, type BattleEvent, FOE, type Snapshot, type Team, US } from './engine.ts'
import { rootOf } from './growth.ts'
import { type Actor, clearLook } from './scene-actor.client.ts'
import type { SceneClock } from './scene-clock.ts'
import { createSceneDamage } from './scene-damage.client.ts'
import type { SceneEffects } from './scene-effects.client.ts'
import type { SceneStage } from './scene-stage.client.ts'
import { skillArt } from './skill-art.ts'
import { statusLook } from './status-effects.ts'
import { statuses } from './statuses.ts'

type EventOf<T extends BattleEvent['type']> = Extract<BattleEvent, { type: T }>

/** How long a flash of insight is on the screen, in real seconds. */
const INSIGHT = 1

/** Whoever acts does not get to use their skill. */
const interrupts = (event?: BattleEvent) =>
  event?.type === 'blocked' || (event?.type === 'note' && event.by === 'frog')

/** Directs one event at a time. Only the contact callback advances the HUD and sound. */
export function createSceneEvents(
  stage: SceneStage,
  effects: SceneEffects,
  clock: SceneClock,
  calm: boolean
) {
  const { middle, toScreen } = stage
  const { paint, pop, flash, crash, explode, fly, showStatus } = effects
  const { tween, wait } = clock
  const damage = createSceneDamage(stage, effects, clock, calm)
  let run = new AbortController()
  let acting = 0
  let side: Team = US
  /** Where the attacker returns to between blows. */
  let stand = new Vector3()
  // A miss alternates the weapon direction without advancing the combo.
  let shots = 0
  let chain = 0
  let maxHp: [number, number] = [1, 1]
  let formHp: number[] = []
  /** Whether this turn wins the battle. */
  let deciding = false

  const actorOf = (team: Team) => stage.actorAt(team, acting)
  const blow = () => ({ chain, reserveFlash: deciding && side === US })

  const aimAt = (event: EventOf<'hit'>) => ({
    side,
    slot: acting,
    stand,
    reverse: shots % 2 === 1,
    maxHp: maxHp[event.team],
    blow: blow()
  })

  function reset() {
    // Skip can interrupt a flight, a form change or the victory animation.
    run.abort()
    run = new AbortController()
    acting = shots = chain = 0
    side = US
    deciding = false
  }

  /** Learn how much HP each side has, to tell a scratch from a heavy blow. */
  function begin(battle: Battle, form = 0) {
    formHp = battle.forms.map((item) => item.hp)
    maxHp = [battle.hp, formHp[form]]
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

  async function changeForm(
    event: EventOf<'form'>,
    art: (form: number) => string,
    signal: AbortSignal
  ) {
    const old = stage.foe
    if (old) {
      void paint(middle(old), 0.69, (c, t) => finale(c, t, inks.dark))
      await explode(old, inks.dark, 0.55, blow())
    }
    if (signal.aborted) return
    await stage.setFoe(art(event.form))
    const next = stage.foe
    if (!next || signal.aborted) return
    carry(event.statuses)
    await tween(0.35, (t) => {
      next.group.position.y = calm ? 0 : (1 - t * t) * 7
    })
    if (signal.aborted) return
    maxHp[FOE] = formHp[event.form] ?? maxHp[FOE]
    flash(next, inks.holy, 0.5, 0.36)
    crash(next, inks.foe, 0.8, blow())
    void paint(next.home, 0.58, (c, t) => {
      prepare(c, t, true)
      sparks(c, t, inks.foe, 36, 155)
    })
    return wait(0.32)
  }

  async function act(event: EventOf<'act'>, signal: AbortSignal, following?: BattleEvent) {
    acting = event.slot
    side = event.team
    shots = chain = 0
    const actor = actorOf(event.team)
    if (!actor) return
    const enemy = event.team === FOE
    if (enemy) effects.restTally()
    else actor.active = true
    // An enemy acting twice may still be up close from its last blow.
    const from = actor.group.position.clone()
    const to = enemy ? actor.home.clone().add(new Vector3(0, 0, 1.1)) : new Vector3(-1.55, 0, -0.85)
    stand = to
    const interrupted = interrupts(following)
    const move = tween(enemy ? 0.25 : 0.2, (t) => {
      actor.group.position.lerpVectors(from, to, calm ? 1 : ease(t))
      if (!calm && !interrupted)
        actor.group.position.y = Math.sin(t * Math.PI) * (enemy ? 0.32 : 0.95)
    })
    // First the idea, then the skill.
    if (!interrupted && following?.type !== 'spark') cast(actor, event.name)
    await move
    if (signal.aborted) return
    if (enemy && !interrupted) flash(actor, inks.foe, 0.24)
    return prepareFor(following, enemy ? 0.18 : 0.1)
  }

  const prepareFor = (following: BattleEvent | undefined, pause: number) =>
    following?.type === 'hit' ? damage.windUp(following, aimAt(following), pause) : wait(pause)

  /** The enemy is told by the name of its move. */
  function cast(actor: Actor, move?: string) {
    const enemy = side === FOE
    const skill = enemy ? move : rootOf(stage.party[acting].id)
    if (!skill) return
    const scale = actor.effectScale
    const floor = (actor.torso * PIXELS) / scale
    void paint(
      () => middle(actor),
      enemy ? 0.55 : 0.45,
      (c, t) => skillArt(c, t, skill, enemy, floor),
      scale
    )
  }

  /** A flash of insight, and then the better skill. */
  async function inspire(actor: Actor, signal: AbortSignal, following?: BattleEvent) {
    clock.linger(INSIGHT)
    const scale = actor.effectScale
    const top = ((actor.height * actor.look.scale - actor.torso) * PIXELS) / scale
    void paint(
      () => middle(actor),
      INSIGHT,
      (c, t) => bulb(c, t, top),
      scale
    )
    effects.enchant(actor, inks.holy, false)
    pop(actor, 'ひらめいた！', 'is-word is-spark')
    await wait(INSIGHT * 0.9)
    if (signal.aborted || interrupts(following)) return
    cast(actor)
    return prepareFor(following, 0.1)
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

  async function travel(event: EventOf<'hit' | 'status'>, signal: AbortSignal) {
    if (event.type === 'hit') {
      return damage.approach(event, aimAt(event), signal)
    }
    if (event.by || event.team === side || statuses[event.status].kind !== 'debuff') return
    const victim = actorOf(event.team)
    if (!victim) return
    const caster = actorOf(side)
    const ink = statusInk(event.status)
    if (caster) await fly(caster, victim, ink, 22, event.status)
    if (!signal.aborted) effects.gather(toScreen(middle(victim)), ink, 12)
  }

  /** Resolve when the next event may start. HP and sound follow contact. */
  async function show(
    event: BattleEvent,
    art: (form: number) => string,
    contact: () => void,
    following?: BattleEvent
  ) {
    const { signal } = run
    await stage.arrival
    if (signal.aborted) return

    const shot =
      event.type === 'hit' || event.type === 'status' ? await travel(event, signal) : undefined
    if (signal.aborted) return
    if (event.type !== 'form') carry(event.statuses)
    contact()
    if (signal.aborted) return

    if (event.type === 'hit') {
      if (!shot) return
      if (shot.lethal) decide()
      shots++
      if (event.result !== 'miss') chain++
      return damage.land(shot, following?.type !== 'hit')
    }
    if (event.type === 'form') return changeForm(event, art, signal)
    if (event.type === 'act') return act(event, signal, following)
    const actor = actorOf(event.team)
    if (!actor) return
    return event.type === 'spark' ? inspire(actor, signal, following) : react(event, actor)
  }

  function react(
    event: EventOf<'hurt' | 'heal' | 'status' | 'resist' | 'blocked' | 'note'>,
    actor: Actor
  ) {
    switch (event.type) {
      case 'hurt':
        if (event.hp === 0) decide()
        return damage.hurt(event, actor, maxHp[event.team], blow())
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
    const { signal } = run
    await stage.arrival
    if (signal.aborted) return
    const { line, foe } = stage
    effects.alarm = false
    carry()
    if (!won) {
      land()
      for (const actor of line) actor.dim = 0.6
      if (foe) void paint(foe.home, 0.48, (c, t) => prepare(c, t, true))
      return effects.defeat()
    }
    // A failed download must never play a defeat animation for a win.
    if (!foe) return land()
    const at = middle(foe)
    if (!calm) {
      // It holds together for a moment, shaking harder and harder as light leaks out.
      effects.dusk = 1.5
      foe.tint(inks.holy[2].slice(1))
      effects.gather(toScreen(at), inks.holy, 56, 0.42)
      await tween(0.44, (t) => {
        foe.kick = Math.sin(t * 95) * 0.34 * t
        foe.flash = t * t
        foe.squash = -0.5 * t * t
      })
      if (signal.aborted) return
      foe.flash = foe.kick = foe.squash = 0
    }
    land()
    void paint(at, 0.45, (c, t) => finale(c, t, inks.holy), 1.2)
    await explode(foe, inks.holy, 1, blow())
    if (signal.aborted) return
    for (const [i, actor] of line.entries()) {
      actor.dim = 0
      if (!calm)
        void tween(0.9, (t) => {
          actor.group.position.y = Math.abs(Math.sin(t * Math.PI * 3 + i)) * 0.8 * (1 - t)
        })
    }
    await wait(0.6)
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
