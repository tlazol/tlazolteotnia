import { afterEach, describe, expect, it, vi } from 'vitest'
import { statusInk } from '#/lib/buff-de-buff/battle-art'
import { buffArt } from '#/lib/buff-de-buff/buff-art'
import { debuffArt } from '#/lib/buff-de-buff/debuff-art'
import { FOE, finalStrike, previewEffects, US } from '#/lib/buff-de-buff/engine'
import { allySkills, foeSkills, skillArt } from '#/lib/buff-de-buff/skill-art'
import { stages } from '#/lib/buff-de-buff/stages'
import { statusArt, statusLook } from '#/lib/buff-de-buff/status-effects'
import { statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { hit, inflict, units } from '#/lib/buff-de-buff/units'

afterEach(() => vi.unstubAllGlobals())

// Compare the actual paths and motion, ignoring colors and even the contents of
// the HUD stamps. Swapping one icon on an otherwise identical aura is not enough.
function trace(draw: (c: CanvasRenderingContext2D, t: number) => void) {
  const commands: unknown[] = []
  let depth = 0
  const pen = new Proxy(
    { globalAlpha: 1 },
    {
      get(target, key) {
        if (key in target) return Reflect.get(target, key)
        return (...args: unknown[]) => {
          if (key === 'save') depth++
          if (key === 'restore') depth--
          if (depth < 0 || args.some((n) => typeof n === 'number' && !Number.isFinite(n)))
            throw Error(`Invalid canvas operation: ${String(key)}`)
          commands.push([key, ...args])
          return { addColorStop() {} }
        }
      }
    }
  ) as CanvasRenderingContext2D
  for (const t of [0.2, 0.45, 0.73]) {
    draw(pen, t)
    expect(depth).toBe(0)
  }
  expect(commands.length).toBeGreaterThan(0)
  return JSON.stringify(commands)
}

describe('buff-de-buff battle artwork', () => {
  it('gives every buff and debuff a distinct animation, including at the same scale', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) })
    for (const [kind, art] of [
      ['buff', buffArt],
      ['debuff', debuffArt]
    ] as const) {
      expect(new Set(Object.keys(art))).toEqual(
        new Set(statusIds.filter((id) => statuses[id].kind === kind))
      )
    }
    const shapes = statusIds.map((id) => trace((c, t) => statusArt[id](c, t, statusInk(id), 36)))
    expect(new Set(shapes).size).toBe(statusIds.length)
  })

  it('gives each ally and named enemy skill a different wind-up, even without color', () => {
    vi.stubGlobal(
      'Path2D',
      class {
        constructor(readonly path: string) {}
      }
    )
    const enemies = new Set(
      stages.flatMap((s) => s.battle.forms.flatMap((f) => f.acts.map((a) => a.name)))
    )
    enemies.add(finalStrike.name)
    // The toll of the trek belongs to no stage.
    enemies.add('重い一撃')
    expect(new Set(Object.keys(foeSkills))).toEqual(enemies)
    expect(new Set(Object.keys(allySkills))).toEqual(new Set(units.map((u) => u.id)))
    const shapes = [
      ...units.map((u) => trace((c, t) => skillArt(c, t, u.id, false, 36))),
      ...Array.from(enemies, (name) => trace((c, t) => skillArt(c, t, name, true, 36)))
    ]
    expect(new Set(shapes).size).toBe(shapes.length)
  })

  it('removes spent conditions on contact, including between hits on the same turn', () => {
    const battle = {
      hp: 100,
      rounds: 1,
      start: { charge: 1 },
      forms: [
        { name: '的', art: 'slime', hp: 500, acts: [], start: { evade: 1, sleep: 2, freeze: 1 } }
      ]
    }
    const [turn] = previewEffects(battle, [
      { spell: false, ops: [hit(2, { times: 2 }), inflict('poison', 3)] }
    ])
    const [start, miss, impact, poison] = turn.events
    expect(start.statuses[US]).toEqual({ charge: 1 })
    expect(miss).toMatchObject({ type: 'hit', by: 'evade' })
    expect(miss.statuses).toEqual([{}, { sleep: 2, freeze: 1 }])
    expect(statusLook(miss.statuses[FOE]).still).toBe(true)
    expect(impact.statuses).toEqual([{}, {}])
    expect(statusLook(impact.statuses[FOE]).visible).toBe(false)
    expect(poison.statuses[FOE]).toEqual({ poison: 3 })
  })

  it('shows a resisted effect only on its source and resets the enemy on transformation', () => {
    const foe = { name: '的', art: 'slime', hp: 10, acts: [] }
    const battle = {
      hp: 100,
      rounds: 1,
      forms: [
        { ...foe, start: { immunity: 1, burn: 2 } },
        { ...foe, start: { guard: 2 } }
      ]
    }
    const [turn] = previewEffects(battle, [{ spell: false, ops: [inflict('stun', 1), hit(12)] }])
    const [, resisted, , form] = turn.events
    expect(resisted).toMatchObject({ type: 'resist', by: 'immunity' })
    expect(resisted.statuses[FOE]).toEqual({ burn: 2 })
    expect(form.type).toBe('form')
    expect(form.statuses[FOE]).toEqual({ guard: 2 })
  })
})
