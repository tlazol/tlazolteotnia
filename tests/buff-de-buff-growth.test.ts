import { describe, expect, it } from 'vitest'
import { eventText, skillText } from '#/lib/buff-de-buff/describe'
import { attacks, type Battle, type Skill, simulate } from '#/lib/buff-de-buff/engine'
import { grownId, isGrown, rootOf } from '#/lib/buff-de-buff/growth'
import { battleTimeline } from '#/lib/buff-de-buff/timeline'
import { getUnit, isUnit, natureOf, type Unit, units } from '#/lib/buff-de-buff/units'

const grown = (id: string) => getUnit(grownId(id))
const inspired = (id: string): Skill => ({ ...getUnit(id), becomes: grown(id) })
const target = { name: '的', art: 'slime', hp: 1e6, acts: [] }
const battle: Battle = { hp: 100, rounds: 1, forms: [target] }

describe('buff-de-buff growth', () => {
  it('makes someone better at the same skill, by the kind of skill it is', () => {
    const better = (id: string) => skillText(grown(id).ops)
    // One blow becomes two, and a combo half as long again.
    expect(better('warrior')).toBe('12ダメージ×2回（物理）')
    expect(better('swordsman')).toBe('5ダメージ×5回（物理）')
    // Nothing to pay any more.
    expect(better('berserker')).toBe('42ダメージ（物理）')
    // No need to wait for the chance.
    expect(better('samurai')).toBe('26ダメージ（物理）')
    // Where the chance only added something, the attack that comes in any case gets better too.
    expect(better('beartamer')).toBe('味方の装甲を3増やす（永続）。10ダメージ×2回（物理・魔法）')
    expect(better('pilgrim')).toBe('味方のHPを14回復。4ダメージ×3回（精神）')
    // Help comes with haste, and protection with a barrier.
    const extra = (id: string) => better(id).replace(skillText(getUnit(id).ops), '')
    expect(extra('sage')).toBe('。味方に「加速」を1回分付与')
    expect(extra('poisoner')).toBe('。味方に「加速」を1回分付与')
    expect(extra('healer')).toBe('。味方の障壁を10増やす')
    expect(better('shieldbearer').match(/障壁/g)).toHaveLength(1)
  })

  it('gives everyone something, and leaves everyone else as they were', () => {
    for (const unit of units) {
      const { id, name, role, look, ops, spell } = unit
      const better = grown(id)
      expect(better).toMatchObject({ id: `${id}+`, name, role, look, spell })
      expect(better.ops, name).not.toEqual(ops)
      expect(getUnit(id)).toBe(unit)
      // Lists tell people apart by identity.
      expect(grown(id)).toBe(better)
      expect([isGrown(id), isGrown(better.id), rootOf(better.id)]).toEqual([false, true, id])
    }
    expect([isUnit('warrior+'), isUnit('nobody+'), isUnit('warrior++')]).toEqual([
      true,
      false,
      false
    ])
    expect(() => getUnit('nobody+')).toThrow()
  })

  it('never makes an attack weaker, nor changes its nature', () => {
    const start = { poison: 5, burn: 3, shock: 3, bleed: 3, blind: 2 }
    const scenes: Battle[] = [
      battle,
      { ...battle, hurt: 60, start: { charge: 2, combo: 3, barrier: 8 } },
      { ...battle, forms: [{ ...target, start }] }
    ]
    const dealt = (unit: Unit, scene: Battle) => simulate(scene, [unit]).dealt
    for (const unit of units) {
      if (!attacks(unit.ops)) continue
      const better = grown(unit.id)
      expect(natureOf(better), unit.name).toBe(natureOf(unit))
      for (const scene of scenes)
        expect(dealt(better, scene), unit.name).toBeGreaterThanOrEqual(dealt(unit, scene))
    }
  })

  it('lets a better mimic copy whoever came before, and nobody alone', () => {
    const line = ['warrior', 'mime+', 'mime+'].map(getUnit)
    // The haste of the first mimic lets the second act twice.
    expect(simulate(battle, line).dealt).toBe(12 * 4)
    expect(simulate(battle, [grown('mime')]).dealt).toBe(0)
  })
})

describe('buff-de-buff insight', () => {
  const spark = expect.objectContaining({ type: 'spark' })

  it('comes as someone acts, and the better skill is used at once', () => {
    const { log, dealt } = simulate(battle, [inspired('warrior'), getUnit('warrior')], true)
    expect(log[0].events.map(({ type }) => type)).toEqual(['act', 'spark', 'hit', 'hit'])
    expect(log[1].events).not.toContainEqual(spark)
    expect(dealt).toBe(12 * 3)
    expect(eventText(log[0].events[1], [])).toBe('ひらめいて技が強化された')
  })

  it('does not come to whoever is stopped', () => {
    const { log } = simulate({ ...battle, start: { stun: 1 } }, [inspired('warrior')], true)
    expect(log[0].events.slice(0, 2)).toMatchObject([{ type: 'act' }, { type: 'blocked' }])
    expect(log[0].events).not.toContainEqual(spark)
  })

  it('comes to nothing else than the better skill from the start', () => {
    for (const { id } of units) {
      const line = (skill: Skill) => [getUnit('warrior'), skill, getUnit('swordsman')]
      const [told, known] = [inspired(id), grown(id)].map((skill) => {
        const { log, ...result } = simulate(battle, line(skill), true)
        return { ...result, after: log.map(({ after }) => after) }
      })
      // So the rounds of the past need no more than the better skill to come out the same.
      expect(told).toEqual(known)
    }
  })

  it('counts the damage of someone as one, whatever they have learned since', () => {
    const endless = { ...battle, rounds: Infinity, toll: 1 }
    const past = [['warrior', 'swordsman']]
    const order = ['warrior+', 'swordsman']
    const earlier = past.map((line) => line.map(getUnit))
    const result = simulate(endless, order.map(getUnit), true, earlier)
    const { rounds, actors } = battleTimeline(endless, order, result, false, past)
    expect(actors.map(({ id }) => id)).toEqual([...past[0], ...order])
    expect(rounds[1].map(({ ally }) => ally.damage)).toEqual([12 + 24, 15 + 15])
  })

  it('leaves someone one helper, whatever they have learned since', () => {
    const endless = { ...battle, rounds: Infinity, toll: 1 }
    const past = [['warrior', 'poisoner']]
    const { rounds } = battleTimeline(endless, ['poisoner+', 'warrior'], undefined, false, past)
    const { foe } = rounds[1][1]
    const givers = foe?.helpers.filter(({ given }) => given.includes('poison'))
    expect(givers?.map(({ giver }) => giver)).toEqual([getUnit('poisoner+')])
  })
})
