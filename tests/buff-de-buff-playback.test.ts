import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Battle, type BattleEvent, FOE, simulate } from '#/lib/buff-de-buff/engine'
import { type Frame, playBattle } from '#/lib/buff-de-buff/playback'
import type { BattleScene } from '#/lib/buff-de-buff/scene.client'
import { getUnit, hit } from '#/lib/buff-de-buff/units'

const first = { name: '的', art: 'slime', hp: 1, acts: [] }
const second = { name: '次', art: 'bat', hp: 6, acts: [], start: { guard: 2 } }
const battle: Battle = { hp: 40, rounds: 2, forms: [first, second] }
const win = simulate(battle, [getUnit('swordsman')], true)

function screen() {
  return {
    scene: {
      setFoe: vi.fn(async (_art: string) => {}),
      reset: vi.fn(),
      begin: vi.fn(),
      startTurn: vi.fn(),
      newRound: vi.fn(),
      endTurn: vi.fn(async () => {}),
      show: vi.fn<BattleScene['show']>(async (_event, _art, land) => land()),
      finish: vi.fn<BattleScene['finish']>(async (_won, _skip, land) => land())
    },
    speed: { value: 1 },
    display: vi.fn<(frame: Frame) => void>(),
    cue: vi.fn<(event: BattleEvent, chain: number, before: Frame) => void>(),
    record: vi.fn(),
    cheer: vi.fn(),
    done: vi.fn()
  }
}

// Hold an animation just before or after contact, independently of wall time.
function pause() {
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  return { pending, resume }
}

afterEach(() => vi.useRealTimers())

describe('buff-de-buff playback', () => {
  it('shows contact, transformation and end-of-turn snapshots in order', async () => {
    const view = screen()
    const end = pause()
    view.done.mockImplementation(end.resume)
    playBattle(battle, win, view)
    await end.pending
    const frames = view.display.mock.calls.map(([frame]) => frame)
    const eventFrames = frames.slice(1, 1 + win.log[0].events.length)
    const form = win.log[0].events.findIndex((event) => event.type === 'form')
    expect(eventFrames[form - 1].hud).toMatchObject({ form: 0, hp: [40, 0] })
    expect(eventFrames[form].hud).toMatchObject({ form: 1, hp: [40, 6] })
    expect(eventFrames[form].hud.statuses[FOE]).toEqual({ guard: 2 })
    expect(view.scene.show.mock.calls[0][3]).toBe(win.log[0].events[1])
    expect(frames.at(-1)?.hud).toEqual(win.log.at(-1)?.after)
    expect(view.scene.startTurn.mock.calls).toEqual([[false], [true]])
    expect(view.scene.newRound).toHaveBeenCalledOnce()
    expect(view.cue.mock.calls.filter(([e]) => e.type === 'hit').map(([, n]) => n)).toEqual([
      0, 0, 1, 2
    ])
    // The sound of a hit depends on who is acting and on the enemy's current form.
    const blows = view.cue.mock.calls.filter(([event]) => event.type === 'hit')
    expect(blows.map(([, , { actor, turn, hud }]) => [actor, turn, hud.form])).toEqual([
      ['ally', 1, 0],
      ['ally', 2, 1],
      ['ally', 2, 1],
      ['ally', 2, 1]
    ])
    expect(view.record).toHaveBeenCalledOnce()
    expect(view.cheer).toHaveBeenCalledWith(false)
  })

  it('skips a pending attack once and ignores contacts from the old animation', async () => {
    const view = screen()
    const flight = pause()
    view.scene.show.mockImplementationOnce(async (_event, _art, land) => {
      await flight.pending
      land()
    })
    const run = playBattle(battle, win, view)
    await Promise.all([run.skip(), run.skip()])
    flight.resume()
    await view.scene.show.mock.results[0].value
    expect(view.cue).not.toHaveBeenCalled()
    expect(view.scene.show).toHaveBeenCalledOnce()
    expect(view.scene.setFoe).toHaveBeenLastCalledWith('bat')
    expect(view.display).toHaveBeenLastCalledWith(
      expect.objectContaining({ turn: win.turns, hud: win.log.at(-1)?.after })
    )
    expect(view.record).toHaveBeenCalledOnce()
    expect(view.cheer).toHaveBeenCalledExactlyOnceWith(true)
    expect(view.done).toHaveBeenCalledOnce()
  })

  it.each([true, false])(
    'skips a victory animation with the cheer already played = %s',
    async (played) => {
      const view = screen()
      const started = pause()
      const ending = pause()
      view.scene.finish.mockImplementationOnce(async (_won, _skip, land) => {
        if (played) land()
        started.resume()
        await ending.pending
        if (!played) land()
      })
      const run = playBattle(battle, win, view)
      await started.pending
      await run.skip()
      ending.resume()
      await view.scene.finish.mock.results[0].value
      expect(view.record).toHaveBeenCalledOnce()
      expect(view.cheer).toHaveBeenCalledExactlyOnceWith(!played)
      expect(view.done).toHaveBeenCalledOnce()
    }
  )

  it('distinguishes an enemy action and final strike without WebGL, using live speed', async () => {
    vi.useFakeTimers()
    const foe = { ...first, hp: 100, acts: [{ name: '棒', magic: false, wait: 1, ops: [hit(5)] }] }
    const fight = { hp: 40, rounds: 1, forms: [foe] }
    const loss = simulate(fight, [getUnit('warrior')], true)
    const view = screen()
    playBattle(fight, loss, { ...view, scene: null })
    view.speed.value = 4
    await vi.advanceTimersByTimeAsync(119)
    expect(view.cue).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(31)
    expect(view.cue).toHaveBeenCalledTimes(3)
    await vi.runAllTimersAsync()
    const frames = view.display.mock.calls.map(([frame]) => frame)
    expect(frames.find((f) => f.actor === 'foe')?.hud.hp).toEqual([40, 88])
    expect(frames.find((f) => f.actor === 'final')?.hud.hp).toEqual([35, 88])
    expect(frames.at(-1)?.hud.hp).toEqual([0, 88])
    expect(view.record).not.toHaveBeenCalled()
    expect(view.done).toHaveBeenCalledOnce()
  })

  it('skips an enemy move to the winning ally instead of displaying a predicted attack', async () => {
    vi.useFakeTimers()
    const foe = { ...first, hp: 24, acts: [{ name: '棒', magic: false, wait: 1, ops: [hit(5)] }] }
    const fight = { hp: 40, rounds: 2, forms: [foe] }
    const result = simulate(fight, [getUnit('warrior')], true)
    const view = screen()
    const run = playBattle(fight, result, { ...view, scene: null })
    await vi.advanceTimersByTimeAsync(240)
    expect(view.display.mock.calls.at(-1)?.[0]).toMatchObject({ turn: 1, actor: 'foe' })
    await run.skip()
    expect(vi.getTimerCount()).toBe(0)
    await vi.runAllTimersAsync()
    expect(view.display.mock.calls.at(-1)?.[0]).toMatchObject({ turn: 2, actor: 'ally' })
  })

  it('stops between two rounds and goes on from there, without an ending', async () => {
    const orders = [['swordsman'], ['priest', 'swordsman']].map((line) => line.map(getUnit))
    const forms = [first, { ...second, hp: 60, start: undefined }]
    const fight = { ...battle, rounds: Infinity, forms }
    const opening = simulate(fight, orders[0], true)
    const result = simulate(fight, orders[1], true, [orders[0]])
    expect([opening, result].map(({ end, turns }) => [end, turns])).toEqual([
      ['paused', 1],
      ['paused', 3]
    ])

    const view = screen()
    const end = pause()
    view.done.mockImplementation(end.resume)
    playBattle(fight, opening, view)
    await end.pending
    expect(view.display.mock.calls.at(-1)?.[0]).toMatchObject({ turn: 1, hud: result.log[0].after })
    expect(view.scene.finish).not.toHaveBeenCalled()
    // Whoever has acted is ready again.
    expect(view.scene.newRound).toHaveBeenCalledOnce()

    const next = screen()
    const stop = pause()
    next.done.mockImplementation(stop.resume)
    playBattle(fight, result, { ...next, held: 1 })
    await stop.pending
    expect(next.scene.setFoe.mock.calls[0]).toEqual(['bat'])
    expect(next.scene.begin).toHaveBeenCalledWith(fight, 1)
    const frames = next.display.mock.calls.map(([frame]) => frame)
    expect(frames[0]).toEqual({ turn: 2, actor: 'ally', hud: result.log[0].after })
    expect(frames.at(-1)).toMatchObject({ turn: 3, hud: result.log[2].after })
    for (const { record, cheer } of [view, next]) {
      expect(record).not.toHaveBeenCalled()
      expect(cheer).not.toHaveBeenCalled()
    }
  })

  it('skips to the pause without an ending', async () => {
    const foe = { ...second, hp: 200, start: undefined }
    const fight = { ...battle, rounds: Infinity, forms: [foe] }
    const line = ['swordsman', 'warrior'].map(getUnit)
    const result = simulate(fight, line, true)
    const view = screen()
    view.scene.show.mockImplementation(() => new Promise(() => {}))
    const run = playBattle(fight, result, view)
    await run.skip()
    expect(view.display).toHaveBeenLastCalledWith({
      turn: 2,
      actor: 'ally',
      hud: result.log[1].after
    })
    expect(view.scene.finish).not.toHaveBeenCalled()
    expect(view.cheer).not.toHaveBeenCalled()
    expect(view.done).toHaveBeenCalledOnce()
  })

  it('cancels on navigation even when a fallback timer or skip is pending', async () => {
    vi.useFakeTimers()
    const view = screen()
    const run = playBattle(battle, win, { ...view, scene: null })
    run.cancel()
    await run.skip()
    expect(vi.getTimerCount()).toBe(0)
    await vi.runAllTimersAsync()
    expect(view.cue).toHaveBeenCalledOnce()
    expect(view.record).not.toHaveBeenCalled()
    expect(view.cheer).not.toHaveBeenCalled()
    expect(view.done).not.toHaveBeenCalled()
  })
})
