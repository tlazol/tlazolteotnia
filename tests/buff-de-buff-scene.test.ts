import { afterEach, describe, expect, it, vi } from 'vitest'
import { type BattleEvent, FOE, US } from '#/lib/buff-de-buff/engine'
import { createSceneClock } from '#/lib/buff-de-buff/scene-clock'
import type { SceneEffects } from '#/lib/buff-de-buff/scene-effects.client'
import { createSceneEvents } from '#/lib/buff-de-buff/scene-events.client'
import { createSceneStage, type SceneParts } from '#/lib/buff-de-buff/scene-stage.client'
import { getUnit, units } from '#/lib/buff-de-buff/units'

afterEach(() => vi.unstubAllGlobals())

describe('buff-de-buff scene clock', () => {
  it('changes speed mid-flight without speeding up the lineup', async () => {
    const clock = createSceneClock()
    const flight = vi.fn()
    const lineup = vi.fn()
    const landed = clock.tween(0.25, flight)
    const arranged = clock.tween(0.25, lineup, 'real')
    clock.animate(clock.tick(0.05, 1))
    expect(flight).toHaveBeenLastCalledWith(0.2)
    expect(lineup).toHaveBeenLastCalledWith(0.2)
    clock.animate(clock.tick(0.05, 4))
    await landed
    expect(flight).toHaveBeenLastCalledWith(1)
    expect(lineup).toHaveBeenLastCalledWith(0.4)
    clock.animate(clock.tick(0.15, 4))
    await arranged
    expect(lineup).toHaveBeenLastCalledWith(1)
    expect(flight).toHaveBeenCalledTimes(2)
  })

  it('keeps particles moving through hit stop and slows only the finale', () => {
    const clock = createSceneClock()
    clock.freeze(1, 0)
    const held = clock.tick(0.025, 4)
    expect(held.battle).toBeLessThan(held.drift)
    expect(held.drift).toBeLessThan(held.scaled)
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
    clock.slowFinale()
    const last = clock.tick(0.025, 4)
    expect(last.scaled).toBe(0.05)
    expect(last.battle).toBeLessThan(last.scaled)
    clock.reset()
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
  })

  it('slows down for a moment that must not be missed, but never speeds up for it', () => {
    const clock = createSceneClock()
    clock.linger(0.05)
    expect(clock.tick(0.025, 4).battle).toBe(0.025)
    expect(clock.tick(0.025, 0.5).battle).toBe(0.0125)
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
    clock.linger(1)
    clock.reset()
    expect(clock.tick(0.025, 4).battle).toBe(0.1)
  })

  it('releases all pending waits on skip and never draws those frames again', async () => {
    const clock = createSceneClock()
    const paint = vi.fn()
    const pending = [clock.wait(1), clock.tween(1, paint), clock.tween(1, paint, 'real')]
    clock.reset()
    await Promise.all(pending)
    clock.animate(clock.tick(0.05, 1))
    expect(paint).not.toHaveBeenCalled()
  })

  it('keeps the real-time flash gate across speed changes, skips and replays', () => {
    const clock = createSceneClock()
    expect(clock.allowFlash()).toBe(true)
    for (let i = 0; i < 6; i++) clock.tick(0.05, 4)
    clock.reset()
    expect(clock.allowFlash()).toBe(false)
    clock.slowFinale()
    expect(clock.allowFlash()).toBe(true)
    clock.reset()
    for (let i = 0; i < 13; i++) clock.tick(0.05, 1)
    expect(clock.allowFlash()).toBe(false)
    clock.tick(0.05, 1)
    expect(clock.allowFlash()).toBe(true)
  })
})

/** `above` and `below` are how far the screen reaches beyond the frame of the actors. */
function createStage(above = 0, below = 0) {
  const decode = vi.fn(async () => {})
  vi.stubGlobal(
    'Image',
    class {
      width = 64
      height = 64
      decode = decode
    }
  )
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  const box = (top: number, height: number) => ({
    getBoundingClientRect: () => ({ width: 800, height, top }),
    style: {}
  })
  const parts = {
    overlay: box(above, 480),
    screen: box(0, above + 480 + below),
    foeHud: { style: { setProperty() {} } },
    foeTarget: { style: {} }
  } as unknown as SceneParts
  const clock = createSceneClock()
  const stage = createSceneStage(parts, clock)
  stage.resize()
  return { stage, clock, decode, target: parts.foeTarget }
}

async function createFight(calm = false) {
  const { stage, clock } = createStage()
  stage.setLine([units[0]])
  await stage.setFoe('bat')
  // Keep projectile travel under manual control. Skip the pause after each impact.
  vi.spyOn(clock, 'wait').mockResolvedValue(undefined)
  const effects = {
    fly: vi.fn<SceneEffects['fly']>().mockResolvedValue(undefined),
    crash: vi.fn<SceneEffects['crash']>().mockReturnValue(false),
    showStatus: vi.fn(),
    flash: vi.fn(),
    pop: vi.fn(),
    paint: vi.fn(),
    tally: vi.fn(),
    restTally: vi.fn(),
    gather: vi.fn()
  }
  const events = createSceneEvents(stage, effects as unknown as SceneEffects, clock, calm)
  events.begin({ hp: 40, rounds: 1, forms: [{ name: '的', art: 'bat', hp: 100, acts: [] }] })
  const contact = vi.fn()
  const show = (event: BattleEvent, following?: BattleEvent) =>
    events.show(event, () => 'bat', contact, following)
  return { stage, clock, effects, events, contact, show }
}

describe('buff-de-buff scene contact', () => {
  const bolt: Extract<BattleEvent, { type: 'hit' }> = {
    type: 'hit',
    team: FOE,
    amount: 10,
    hp: 90,
    natures: ['magic'],
    element: 'bolt',
    result: 'hit',
    terms: [],
    statuses: [{}, {}]
  }

  it('lands a reflected spell only after both flights and applies the new statuses at contact', async () => {
    const { stage, clock, effects, show, contact } = await createFight()
    const ally = stage.line[0]
    effects.fly.mockImplementation(() => clock.tween(1, () => {}))
    const pending = show({
      ...bolt,
      team: US,
      hp: 30,
      result: 'reflected',
      statuses: [{ combo: 2 }, {}]
    })
    await stage.arrival
    expect(effects.fly.mock.calls[0].slice(0, 2)).toEqual([ally, stage.foe])
    clock.animate(clock.tick(1, 1))
    await Promise.resolve()
    expect(effects.fly.mock.calls[1].slice(0, 2)).toEqual([stage.foe, ally])
    expect(ally.look.combo).toBe(0)
    expect(contact).not.toHaveBeenCalled()
    clock.animate(clock.tick(1, 1))
    await pending
    expect(contact).toHaveBeenCalledOnce()
    expect(ally.look.combo).toBe(2)
    expect(effects.crash.mock.calls[0][0]).toBe(ally)
    expect(effects.tally).not.toHaveBeenCalled()
    stage.dispose()
  })

  it.each<BattleEvent>([
    { ...bolt, team: US, result: 'reflected' },
    { type: 'status', team: FOE, status: 'poison', n: 3, statuses: [{}, { poison: 3 }] }
  ])('cancels a $type in flight before contact and allows a fresh attack', async (event) => {
    const { stage, clock, effects, show, events, contact } = await createFight()
    effects.fly.mockImplementationOnce(() => clock.tween(1, () => {}))
    const pending = show(event)
    await stage.arrival
    expect(effects.fly).toHaveBeenCalledOnce()
    events.reset()
    clock.reset()
    await pending
    expect(contact).not.toHaveBeenCalled()
    expect(effects.fly).toHaveBeenCalledOnce()
    expect(effects.gather).not.toHaveBeenCalled()
    expect(effects.showStatus).not.toHaveBeenCalled()
    await show(bolt)
    expect(contact).toHaveBeenCalledOnce()
    expect(effects.tally).toHaveBeenCalledWith(10)
    stage.dispose()
  })

  it.each([true, false])(
    'distinguishes misses, absorbed hits and the finale (calm = %s)',
    async (calm) => {
      const { stage, clock, events, show, effects } = await createFight(calm)
      events.startTurn(true)
      await show({ ...bolt, result: 'miss', amount: 0, by: 'veil' })
      await show(bolt)
      await show({ ...bolt, amount: 0, by: 'barrier' })
      expect(clock.tick(0.05, 4).battle).toBe(0.2)
      await show({ ...bolt, hp: 0 })
      expect(
        effects.crash.mock.calls.map(([, , force, blow]) => ({ force, ...blow }))
      ).toMatchObject([
        { force: 0.1, chain: 0, reverse: true, reserveFlash: true },
        { force: 1, chain: 2, reverse: true, reserveFlash: true }
      ])
      expect(effects.tally).toHaveBeenCalledTimes(2)
      expect(clock.tick(0.05, 4).scaled).toBe(calm ? 0.2 : 0.1)
      stage.dispose()
    }
  )
})

describe('buff-de-buff scene insights', () => {
  const held = { statuses: [{}, {}] } satisfies Partial<BattleEvent>
  const spark = { type: 'spark', team: US, ...held } as const

  it('shows the idea before the skill, unless someone else has a say in it', async () => {
    for (const [following, paintings] of [
      [undefined, 2],
      [{ type: 'blocked', team: US, by: 'silence', ...held } as const, 1]
    ] as const) {
      const { effects, clock, contact, show } = await createFight()
      Object.assign(effects, { enchant: vi.fn() })
      const linger = vi.spyOn(clock, 'linger')
      const acted = vi.fn()
      void show({ type: 'act', team: US, slot: 0, ...held }, spark).then(acted)
      // The stage has to be ready before the tween starts, and the clock only moves by hand.
      await vi.waitFor(() => {
        clock.animate(clock.tick(0.1, 1))
        expect(acted).toHaveBeenCalledOnce()
      })
      // The skill is not cast yet.
      expect(effects.paint).not.toHaveBeenCalled()
      await show(spark, following)
      expect(contact).toHaveBeenCalledTimes(2)
      expect(linger).toHaveBeenCalledOnce()
      // The bulb says it all.
      expect(effects.pop).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('ひらめ'),
        expect.anything()
      )
      expect(effects.paint).toHaveBeenCalledTimes(paintings)
    }
  })
})

describe('buff-de-buff scene charges', () => {
  const statuses: BattleEvent['statuses'] = [{}, {}]
  const act: BattleEvent = { type: 'act', team: US, slot: 0, statuses }
  const blow: Extract<BattleEvent, { type: 'hit' }> = {
    type: 'hit',
    team: FOE,
    amount: 60,
    hp: 40,
    natures: ['physical'],
    result: 'hit',
    terms: [],
    statuses
  }

  /** A fight on a hand-cranked clock, with the distance between the two at each moment. */
  async function createDuel(calm = false) {
    const fight = await createFight(calm)
    const { stage, clock } = fight
    const [ally] = stage.line
    const { foe } = stage
    if (!foe) throw new Error('Expected the foe to arrive')
    vi.mocked(clock.wait).mockImplementation((span) => clock.tween(span, () => {}))
    // Whoever is waiting for a tween gets to start the next one before the clock moves on.
    const advance = async (seconds: number) => {
      for (let left = Math.round(seconds * 100); left > 0; left--) {
        await new Promise((resolve) => setTimeout(resolve))
        clock.animate(clock.tick(0.01, 1))
      }
      await new Promise((resolve) => setTimeout(resolve))
    }
    const gap = () => ally.group.position.distanceTo(foe.group.position)
    return { ...fight, ally, foe, advance, gap }
  }

  it.each([
    { name: 'light', amount: 10, pause: 0.1, back: 0.7, gathers: 0 },
    { name: 'heavy', amount: 60, pause: 0.32, back: 1.2, gathers: 1 }
  ])('draws back before a $name charge, and takes longer only for a heavy one', async (blowBy) => {
    const { stage, ally, effects, advance, gap, show } = await createDuel()
    const done = vi.fn()
    void show(act, { ...blow, amount: blowBy.amount }).then(done)
    await advance(0.2)
    const stood = gap()
    await advance(blowBy.pause - 0.02)
    expect(gap()).toBeGreaterThan(stood + blowBy.back)
    expect(ally.squash).toBeGreaterThan(0.7)
    expect(done).not.toHaveBeenCalled()
    await advance(0.03)
    expect(done).toHaveBeenCalledOnce()
    expect(ally.kick).toBe(0)
    expect(effects.gather).toHaveBeenCalledTimes(blowBy.gathers)
    stage.dispose()
  })

  it.each<[string, BattleEvent | undefined, boolean]>([
    ['a spell', { ...blow, natures: ['magic'], element: 'fire' }, false],
    ['a reflected blow', { ...blow, team: US, result: 'reflected' }, false],
    ['no blow', undefined, false],
    ['a blow without motion', blow, true]
  ])('stands still before %s', async (_, following, calm) => {
    const { stage, ally, advance, gap, show } = await createDuel(calm)
    void show(act, following)
    await advance(0.2)
    const stood = gap()
    await advance(0.08)
    expect(gap()).toBeCloseTo(stood)
    expect(ally.squash).toBe(0)
    stage.dispose()
  })

  it('stays on a heavy blow until the pause is over, but not between or after light ones', async () => {
    const { stage, ally, advance, gap, show } = await createDuel()
    void show(act, blow)
    await advance(0.2)
    const stood = gap()
    await advance(0.33)

    const strike = async (event: typeof blow, following?: BattleEvent) => {
      const done = vi.fn()
      void show(event, following).then(done)
      await advance(0.09)
      const close = gap()
      expect(close).toBeLessThan(stood * 0.6)
      expect(ally.squash).toBe(0)
      await advance(0.14)
      const after = gap()
      await advance(0.45)
      expect(done).toHaveBeenCalledOnce()
      // Always back where they stood, even after several blows in a row.
      expect(gap()).toBeCloseTo(stood)
      return { close, after }
    }
    const between = await strike(blow, blow)
    expect(between.after).toBeCloseTo(stood)
    const light = await strike({ ...blow, amount: 10 })
    expect(light.after).toBeCloseTo(stood)
    const heavy = await strike(blow)
    expect(heavy.after).toBeCloseTo(heavy.close)
    stage.dispose()
  })

  it('starts a second enemy action from where the last one left it', async () => {
    const { stage, foe, advance, show } = await createDuel()
    const bite = { ...blow, team: US } as const
    const turn: BattleEvent = { ...act, team: FOE }
    void show(turn, bite)
    await advance(0.58)
    void show(bite, turn)
    await advance(0.4)
    const close = foe.group.position.clone()
    expect(close.distanceTo(foe.home)).toBeGreaterThan(1.5)
    void show(turn, bite)
    await advance(0.01)
    expect(foe.group.position.distanceTo(close)).toBeLessThan(0.5)
    stage.dispose()
  })

  it('leaves nobody crouching after a skip', async () => {
    const { stage, clock, events, ally, advance, contact, show } = await createDuel()
    const pending = show(act, blow)
    await advance(0.26)
    contact.mockClear()
    events.reset()
    clock.reset()
    stage.reset()
    await pending
    expect([ally.squash, ally.kick]).toEqual([0, 0])
    expect(ally.group.position).toEqual(ally.home)
    stage.dispose()
  })
})

describe('buff-de-buff scene actors', () => {
  it.each([true, false])('skips before the last form decodes (won = %s)', async (won) => {
    const { stage, clock } = createStage()
    const events = createSceneEvents(stage, {} as SceneEffects, clock, false)
    const land = vi.fn()
    const pending = stage.setFoe('bat')
    const finished = events.finish(won, true, land)
    expect(land).toHaveBeenCalledOnce()
    await Promise.all([finished, pending])
    // A late picture can still show a surviving enemy, never a defeated one.
    expect(stage.foe !== null).toBe(!won)
    expect(land).toHaveBeenCalledOnce()
    stage.dispose()
  })

  it('does not animate a defeat when the winning blow has no sprite to shatter', async () => {
    const { stage, clock, decode } = createStage()
    decode.mockRejectedValueOnce(new Error('Offline'))
    await stage.setFoe('bat')
    const defeat = vi.fn()
    const events = createSceneEvents(stage, { defeat } as unknown as SceneEffects, clock, false)
    const land = vi.fn()
    await events.finish(true, false, land)
    expect(land).toHaveBeenCalledOnce()
    expect(defeat).not.toHaveBeenCalled()
    stage.dispose()
  })

  it('keeps one sprite when the same form is requested twice around a skip', async () => {
    const { stage, decode } = createStage()
    await Promise.all([stage.setFoe('bat'), stage.setFoe('boar'), stage.setFoe('bat')])
    expect(decode).toHaveBeenCalledTimes(2)
    expect(stage.foeArt).toBe('bat')
    expect(stage.scene.children).toEqual([stage.foe?.group])
    stage.dispose()
    expect(stage.scene.children).toHaveLength(0)
  })

  it('draws on the whole screen without moving or resizing the actors in their frame', async () => {
    async function place(above: number, below: number) {
      const { stage, target } = createStage(above, below)
      await stage.setFoe('bat')
      const foe = stage.foe
      if (!foe) throw new Error('Expected the foe to arrive')
      stage.aim(0.05)
      stage.camera.updateMatrixWorld()
      stage.placeFoeTarget()
      const { x, y } = stage.toScreen(foe.home)
      stage.dispose()
      return { x, y, size: foe.size, target: { ...target.style } }
    }
    const alone = await place(0, 0)
    const inside = await place(110, 360)
    expect(inside.x).toBeCloseTo(alone.x)
    expect(inside.y).toBeCloseTo(alone.y + 110)
    expect(inside.size).toBe(alone.size)
    // The button sits in the frame, so it stays put.
    expect(inside.target).toEqual(alone.target)
  })

  it('anchors the target to the moving sprite and hides it after the explosion', async () => {
    const { stage, target } = createStage()
    await stage.setFoe('bat')
    const foe = stage.foe
    if (!foe) throw new Error('Expected the foe to arrive')
    stage.aim(0.05)
    stage.camera.updateMatrixWorld()
    stage.placeFoeTarget()
    expect(target.style.visibility).toBe('visible')
    const origin = target.style.transform
    foe.group.position.add(stage.right)
    stage.placeFoeTarget()
    expect(target.style.transform).not.toBe(origin)
    foe.melt = 1
    stage.placeFoeTarget()
    expect(target.style.visibility).toBe('hidden')
    stage.dispose()
  })

  it('takes the shadow away with a beaten enemy and brings it back for a rematch', async () => {
    const { stage } = createStage()
    await stage.setFoe('bat')
    const foe = stage.foe
    if (!foe) throw new Error('Expected the foe to arrive')
    foe.melt = 1
    expect(foe.shadow.material.opacity).toBe(0)
    await stage.setFoe('bat')
    expect(foe.shadow.material.opacity).toBe(1)
    foe.melt = 1
    stage.reset()
    expect(foe.shadow.material.opacity).toBe(1)
    stage.dispose()
  })

  it('retries a failed preload and ignores images decoded after unmount', async () => {
    const { stage, decode } = createStage()
    decode.mockRejectedValueOnce(new Error('Offline'))
    stage.preload(['bat'])
    await stage.setFoe('bat')
    expect(stage.foe).toBeNull()
    await stage.setFoe('bat')
    expect(stage.foe).not.toBeNull()
    const pending = stage.setFoe('boar')
    stage.dispose()
    await pending
    expect(stage.scene.children).toHaveLength(0)
  })

  it('leaves everyone where they are when one has a flash of insight', () => {
    const { stage, clock } = createStage()
    stage.setLine(units.slice(0, 3))
    const before = [...stage.line]
    const move = vi.spyOn(clock, 'tween')
    const line = units.slice(0, 3).map(({ id }, i) => getUnit(i === 1 ? `${id}+` : id))
    stage.setLine(line)
    expect(stage.party).toBe(line)
    expect(stage.line).toEqual(before)
    expect(move).not.toHaveBeenCalled()
  })

  it('reuses sprites across reordering, releases only departing allies and resets a move in flight', () => {
    const { stage, clock } = createStage()
    const [first, second, third] = units
    stage.setLine([first, second, third])
    const [a, b, c] = stage.line
    const released = vi.spyOn(b.picture, 'dispose')
    stage.setLine([third, first])
    expect(stage.line[0]).toBe(c)
    expect(stage.line[1]).toBe(a)
    expect(released).toHaveBeenCalledOnce()
    clock.animate(clock.tick(0.05, 4))
    expect(a.group.position.y).toBeGreaterThan(0)
    clock.reset()
    stage.reset()
    expect(a.group.position).toEqual(a.home)
    expect(a.group.scale.x).toBe(a.size)
    stage.dispose()
    expect(released).toHaveBeenCalledOnce()
    expect(stage.scene.children).toHaveLength(0)
  })
})
