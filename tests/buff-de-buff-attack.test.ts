import { describe, expect, it } from 'vitest'
import { type Battle, FOE, type Op, type Skill, simulate, US } from '#/lib/buff-de-buff/engine'
import { hit } from '#/lib/buff-de-buff/units'

const skill = (...ops: Op[]): Skill => ({ magic: false, ops })
const foe = { name: '的', art: 'slime', hp: 1000, acts: [] }

describe('buff-de-buff shot resolution', () => {
  it.each([
    ['fireblade', 'iceblade', 'ice'],
    ['iceblade', 'boltblade', 'bolt'],
    ['boltblade', 'holyblade', 'holy'],
    ['holyblade', 'darkblade', 'dark']
  ] as const)('resolves %s and %s by priority in either order', (a, b, element) => {
    for (const start of [
      { [a]: 2, [b]: 2 },
      { [b]: 2, [a]: 2 }
    ]) {
      const battle = { hp: 100, rounds: 1, start, forms: [foe] }
      const [turn] = simulate(battle, [skill(hit(3))], true).log
      expect(turn.events[1]).toMatchObject({ type: 'hit', physical: true, element })
      expect(turn.effects[US].used[US]).toEqual({ [b]: 2 })
    }
  })

  it('logs both natures of an enchanted blade before the cap, reflection and absorption', () => {
    const battle: Battle = {
      hp: 100,
      rounds: 1,
      start: { fireblade: 1, darkblade: 1, abyss: 2, might: 1, strength: 1, armor: 3, barrier: 4 },
      forms: [
        {
          ...foe,
          start: { cap: 1, reflect: 1, eclipse: 1, sunder: 3 },
          weak: ['dark'],
          resist: ['physical']
        }
      ]
    }
    const order = [skill(hit(2), hit(1, { element: 'ice' })), skill()]
    const [turn] = simulate(battle, order, true).log
    expect(turn.events.slice(1)).toMatchObject([
      {
        type: 'hit',
        team: US,
        amount: 13,
        physical: true,
        element: 'dark',
        result: 'reflected',
        terms: [
          '威力2',
          '力＋1',
          '鎧くだき＋3',
          '深淵＋2',
          '攻撃力アップ×2',
          '日食×3',
          '闇弱点×2',
          '物理耐性÷2',
          '金剛で20まで',
          '反射',
          '装甲－3',
          '障壁－4'
        ]
      },
      { type: 'hit', team: FOE, amount: 5, physical: false, element: 'ice' }
    ])
    expect(turn.effects[US].used[US].fireblade).toBeUndefined()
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
