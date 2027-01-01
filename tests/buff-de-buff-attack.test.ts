import { describe, expect, it } from 'vitest'
import {
  type Battle,
  FOE,
  type Nature,
  type Op,
  type Skill,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { DRAIN_CAP } from '#/lib/buff-de-buff/statuses'
import { hit, magic, mind } from '#/lib/buff-de-buff/units'

const skill = (...ops: Op[]): Skill => ({ spell: false, ops })
const foe = { name: '的', art: 'slime', hp: 1000, acts: [] }

describe('buff-de-buff shot resolution', () => {
  it('lays both enchantments on a physical attack, whichever came first', () => {
    for (const start of [
      { magicblade: 2, mindblade: 2 },
      { mindblade: 2, magicblade: 2 }
    ]) {
      const battle = { hp: 100, rounds: 1, start, forms: [foe] }
      const [turn] = simulate(battle, [skill(hit(3), magic(3), mind(3)), skill()], true).log
      expect(turn.events.slice(1)).toMatchObject([
        { type: 'hit', natures: ['physical', 'magic', 'mind'] },
        // They make nothing of an attack that is not physical.
        { type: 'hit', natures: ['magic'] },
        { type: 'hit', natures: ['mind'] }
      ])
      expect(turn.effects[US].used[US]).toEqual({ magicblade: 2, mindblade: 2 })
    }
  })

  it('logs every nature of an enchanted blade before the cap, reflection and absorption', () => {
    const battle: Battle = {
      hp: 100,
      rounds: 1,
      start: { magicblade: 1, mindblade: 1, will: 2, might: 1, strength: 1, armor: 3, barrier: 4 },
      forms: [
        {
          ...foe,
          start: { cap: 1, reflect: 1, guilt: 1, sunder: 3 },
          weak: ['mind'],
          resist: ['physical']
        }
      ]
    }
    const order = [skill(hit(2), magic(1, 'ice')), skill()]
    const [turn] = simulate(battle, order, true).log
    expect(turn.events.slice(1)).toMatchObject([
      {
        type: 'hit',
        team: US,
        amount: 13,
        natures: ['physical', 'magic', 'mind'],
        result: 'reflected',
        weak: true,
        terms: [
          '威力2',
          '力＋1',
          '鎧くだき＋3',
          '念＋2',
          '戦神の恩寵×2',
          '罪悪感×3',
          '精神弱点×2',
          '物理耐性÷2',
          '金剛で20まで',
          '反射',
          '装甲－3',
          '障壁－4'
        ]
      },
      {
        type: 'hit',
        team: FOE,
        // Might was made for weapons, so it is worth less here. Fractions are dropped.
        amount: 7,
        natures: ['magic'],
        element: 'ice',
        terms: ['威力1', '力＋1', '鎧くだき＋3', '戦神の恩寵×1.5']
      }
    ])
    expect(turn.events[1]).not.toHaveProperty('element')
    expect(turn.events[2]).not.toHaveProperty('weak')
  })

  it('doubles an attack once, however many of its natures hurt', () => {
    const forms = [{ ...foe, weak: ['physical', 'magic'] satisfies Nature[] }]
    const order = [skill(hit(5)), skill(magic(5, undefined, { blade: true })), skill(mind(5))]
    const { log } = simulate({ hp: 100, rounds: 1, forms }, order, true)
    expect(log.map(({ events }) => events[1])).toMatchObject([
      { amount: 10, terms: ['威力5', '物理弱点×2'], weak: true },
      { amount: 10, terms: ['威力5', '物理・魔法弱点×2'], weak: true },
      { amount: 5, terms: ['威力5'] }
    ])
    expect(log[2].events[1]).not.toHaveProperty('weak')
  })

  it('heals no more than a fixed amount with each blow', () => {
    const battle = { hp: 100, hurt: 90, rounds: 1, start: { drain: 9 }, forms: [foe] }
    const healed = (...ops: Op[]) => simulate(battle, [skill(...ops), skill()], true).log[0].after
    expect(healed(hit(7)).hp[US]).toBe(10 + 3)
    expect(healed(hit(400)).hp[US]).toBe(10 + DRAIN_CAP)
    expect(healed(hit(400, { times: 2 })).hp[US]).toBe(10 + 2 * DRAIN_CAP)
  })

  it('stops bonuses and follow-up shots when life drain kills an undead attacker', () => {
    const act = { ...skill(hit(12, { times: 2 })), wait: 1, name: '連撃' }
    const first = { ...foe, hp: 6, start: { drain: 1, undead: 1 }, acts: [act] }
    const next = { ...foe, start: { fervor: 1, bolster: 1, mending: 1 } }
    const battle = { hp: 100, rounds: 1, forms: [first, next] }
    const [turn] = simulate(battle, [skill(), skill()], true).log
    expect(turn.events.slice(2)).toMatchObject([
      { type: 'hit', team: US, amount: 12 },
      { type: 'hurt', team: FOE, amount: 6, by: 'undead' },
      { type: 'form', form: 1 }
    ])
    expect(turn.effects[FOE]?.used[FOE]).toEqual(first.start)
    expect(turn.after.statuses[FOE]).toEqual({})
  })
})
