import { describe, expect, it } from 'vitest'
import { eventText } from '#/lib/buff-de-buff/describe'
import {
  FOE,
  type Nature,
  natures,
  type Op,
  type Result,
  type StatusAmounts,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { statuses, statusIds } from '#/lib/buff-de-buff/statuses'
import { gain, heal, hit, inflict, magic, mind } from '#/lib/buff-de-buff/units'

const foe = { hp: 1000, name: '的', art: 'slime', acts: [] }
const skill = (ops: Op[]) => ({ spell: false, ops })
function fight(own: StatusAmounts, target: StatusAmounts, ...turns: Op[][]) {
  const battle = { hp: 100, rounds: 1, start: own, forms: [{ ...foe, start: target }] }
  return simulate(battle, turns.map(skill), true)
}

// On a loss at the turn limit, the final strike takes exactly the HP left
// after the ordinary attacks, counters, healing and status effects.
function expectRemainingHp(result: Result, hp: number) {
  expect(result.log.at(-1)?.events.slice(-2)).toMatchObject([
    { type: 'act', team: FOE, final: true },
    { type: 'hit', team: US, amount: hp, hp: 0 }
  ])
}

describe('buff-de-buff attack bonuses', () => {
  it('checks HP for each shot, including after a counter', () => {
    const result = fight({ opening: 1, vigor: 1, hunt: 1 }, { counter: 1 }, [
      hit(240, { times: 2 })
    ])
    // The first hit is (240 + 12) × 2. The second gets only the low-target-HP multiplier.
    expect(result.dealt).toBe(984)
    expectRemainingHp(result, 98)
  })

  it('decides single or multiple hits after doubling and adding the extra shot', () => {
    const own = { precision: 2, barrage: 2, echo: 1, multi: 1 }
    const result = fight(own, { mark: 1, brittle: 1 }, [hit(3)], [hit(3)])
    expect(result.dealt).toBe((3 + 2 + 10) * 3 + 5 * 2 + 13)
    expect(result.log[0].effects[US].used[US]).toEqual({ barrage: 2, multi: 1, echo: 1 })
  })

  it('counts combo and both kinds of status on the attacker', () => {
    const own = { cadence: 2, ambition: 2, vendetta: 2, attrition: 3 }
    // Three buffs, then four including combo. One debuff on both turns.
    expect(fight(own, {}, [hit(1)], [hit(1)]).dealt).toBe(8 + 13)
  })

  it.each([
    ['magicblade', 'mana', 'conductor'],
    ['mindblade', 'will', 'guilt']
  ] as const)('adds %s power to every hit but spends a weak point once', (blade, power, weak) => {
    const own = { [blade]: 1, [power]: 4 }
    const result = fight(own, { [weak]: 1 }, [hit(6, { times: 2 })])
    expect(result.dealt).toBe((6 + 4) * 3 + (6 + 4))
    expect(result.log[0].after.statuses[FOE]).toEqual({})
  })

  // On our side, on the enemy, and what it makes of 8 damage. Last, what it makes of the other
  // natures, where it does anything for them.
  const about: Record<Nature, [StatusAmounts, StatusAmounts, number, number?][]> = {
    physical: [
      [{ might: 1 }, {}, 16, 12],
      [{}, { brittle: 1 }, 24],
      [{}, { guard: 1 }, 4]
    ],
    magic: [
      [{ arcana: 1 }, {}, 16, 12],
      [{ mana: 3 }, {}, 11],
      [{}, { wet: 1 }, 16, 12],
      [{}, { conductor: 1 }, 24],
      [{}, { ward: 1 }, 4]
    ],
    mind: [
      [{ psyche: 1 }, {}, 16, 12],
      [{ will: 3 }, {}, 11],
      [{}, { shaken: 1 }, 16, 12],
      [{}, { guilt: 1 }, 24],
      [{}, { composure: 1 }, 4]
    ]
  }

  it.each(natures)('does the most for %s attacks with what is about them', (nature) => {
    const all = natures.map((kind) => hit(8, { nature: kind }))
    for (const [own, target, amount, other = 8] of about[nature]) {
      const [turn] = fight(own, target, all, []).log
      const amounts = turn.events.flatMap((e) => (e.type === 'hit' ? [e.amount] : []))
      expect(amounts).toEqual(natures.map((kind) => (kind === nature ? amount : other)))
    }
  })

  it('takes burns out of blows, and haze out of magic, but nothing out of the mind', () => {
    const order = [hit(8), magic(8, 'fire'), mind(8, 'dark')]
    expect(fight({ burn: 1 }, {}, order).dealt).toBe(4 + 8 + 8)
    expect(fight({ haze: 1 }, {}, order).dealt).toBe(8 + 4 + 8)
    expect(fight({}, { undead: 1 }, order).dealt).toBe(8 + 8 + 16)
  })

  it('builds strength, armour breaks, bleeding and barrier one hit at a time', () => {
    const own = { fervor: 1, shred: 1, serration: 1, bolster: 1 }
    const result = fight(own, { fracture: 1 }, [hit(1, { times: 3 })])
    expect(result.dealt).toBe(1 + 5 + 2 + 9 + 3)
    expect(result.log[0].after.statuses).toEqual([
      { strength: 3, barrier: 9, combo: 1 },
      { sunder: 9, bleed: 4 }
    ])
  })

  it('triggers traps on a matching hit and sets up the next shot', () => {
    const start = { mine: 1, trap: 1, kindling: 1, shatter: 1, static: 1 }
    const result = fight({}, start, [magic(1, 'ice', { blade: true }), magic(1), hit(1), mind(1)])
    const both = 1 + 30 + 24
    // Magic leaves a shock behind, and a blow breaks the armour some more.
    const sunder = 5
    expect(result.dealt).toBe(both + (1 + sunder + 15) + (1 + sunder + 15) + (1 + 2 * sunder))
    expect(result.log[0].after.statuses[FOE]).toEqual({ burn: 4, sunder: 2 * sunder })
  })
})

describe('buff-de-buff defences and action penalties', () => {
  const pair = (nature: Nature) => [hit(9, { nature, times: 2, sure: true, pierce: true })]

  it.each([
    ['physical', 'disarm'],
    ['mind', 'seal']
  ] as const)('misses with a whole attack even with sure aim (%s)', (nature, block) => {
    const result = fight({ [block]: 1 }, {}, pair(nature), pair(nature))
    expect(result.dealt).toBe(9 * 2)
    const messages = result.log.flatMap((turn) => turn.events.map((event) => eventText(event, [])))
    expect(messages.join('')).not.toContain('暗闇')
    for (const other of natures.filter((kind) => kind !== nature))
      expect(fight({ [block]: 1 }, {}, pair(other)).dealt).toBe(9 * 2)
  })

  it.each([
    ['physical', 'parry'],
    ['magic', 'veil']
  ] as const)('blocks a single shot even with sure aim (%s)', (nature, defend) => {
    const target = { [defend]: 1, armor: 4 }
    expect(fight({}, target, pair(nature)).dealt).toBe(9 - 4)
    for (const other of natures.filter((kind) => kind !== nature))
      expect(fight({}, target, pair(other)).dealt).toBe((9 - 4) * 2)
  })

  it('damages each action, attack and successful buff grant separately', () => {
    const own = { haste: 1, curse: 1, insomnia: 1, backfire: 1 }
    const action = [gain('strength', 1), hit(2, { times: 3 })]
    const result = fight(own, {}, action)
    expect(result.dealt).toBe(21)
    expectRemainingHp(result, 100 - (6 + 8 + 8) * 2)
    expectRemainingHp(fight({ ...own, fear: 1 }, {}, action), 100 - (8 + 8) * 2)
  })

  it('stops the remaining shots when a mine breaks an enemy form', () => {
    const battle = {
      hp: 100,
      rounds: 1,
      forms: [{ ...foe, hp: 25, start: { mine: 1, trap: 1 } }, foe]
    }
    const attack = skill([magic(2, 'fire', { blade: true, times: 4 })])
    expect(simulate(battle, [attack]).dealt).toBe(25)
  })

  it('keeps the attacker’s bonuses from the finishing hit without debuffing the next form', () => {
    const start = { fervor: 2, bolster: 2, shred: 2 }
    const battle = { hp: 100, rounds: 1, start, forms: [{ ...foe, hp: 12 }, foe] }
    const result = simulate(battle, [skill([hit(5, { times: 3 })]), skill([hit(12)])], true)
    expect(result.log[0].after.statuses[US]).toMatchObject({ strength: 2, barrier: 6 })
    expect(result.log[0].after.statuses[FOE]).toEqual({})
    expect(result.dealt).toBe(26)
  })

  it('skips the rest of an enemy action after a lethal curse', () => {
    const act = { name: '連続技', wait: 1, ...skill([gain('guard', 2), hit(50)]) }
    const first = { ...foe, hp: 6, start: { curse: 1 }, acts: [act] }
    const result = simulate({ hp: 100, rounds: 1, forms: [first, foe] }, [skill([])], true)
    expectRemainingHp(result, 100)
    expect(result.log[0].after).toMatchObject({ hp: [0, 1000], form: 1 })
  })
})

describe('buff-de-buff timers and healing', () => {
  it('changes status damage independently of attack damage', () => {
    const target = { poison: 11, infection: 2, peril: 2, shelter: 1 }
    expect(fight({}, target, [hit(10)], [hit(10)]).dealt).toBe(10 + 21 + 10 + 30 * 2)
    expect(fight({}, { ...target, venom: 5, antidote: 1 }, [], []).dealt).toBe(0)
  })

  it('cures poison before it strikes on the very turn the antidote is given', () => {
    const { log } = fight({ poison: 5, venom: 8 }, {}, [gain('antidote', 1)], [])
    expect(log[0].after.hp[US]).toBe(100)
    // The first turn is not counted, as with every other buff.
    expect(log[0].after.statuses[US]).toEqual({ antidote: 1 })
    expect(log[1].after.statuses[US]).toEqual({})
  })

  it('stops time on the very turn it is given, then for the turns it lasts', () => {
    const own = { venom: 8, burn: 2 }
    const { log } = fight(own, {}, [gain('stop', 1), gain('regen', 1)], [], [])
    expect(log.map(({ after }) => after.hp[US]).slice(0, 2)).toEqual([100, 100])
    expect(log[0].after.statuses[US]).toEqual({ ...own, regen: 1, stop: 1 })
    expect(log[1].after.statuses[US]).toEqual({ ...own, regen: 1 })
    // Everything resumes at once, including what was given together with the stop.
    expect(log[2].after.statuses[US]).toEqual({ venom: 9, burn: 1 })
  })

  it('scales recurring damage with remaining turns and current buffs', () => {
    const start = { blight: 3, chill: 3, truesight: 1, strength: 2 }
    expect(fight({}, start, [], [], []).dealt).toBe(8 + 9 + 4 + 6 + 4 + 3)
  })

  it('clears a blood debt only if HP actually goes up', () => {
    const own = { debt: 12, mending: 2, grace: 2 }
    const result = fight(own, {}, [heal(5)], [hit(1)], [])
    expectRemainingHp(result, 94)
    expect(result.log[1].after.statuses[US].debt).toBeUndefined()
    expectRemainingHp(fight({ ...own, noheal: 2 }, {}, [], [heal(10)]), 76)
  })

  it('resolves delayed effects at the end of the last turn and respects time stop', () => {
    const own = { stop: 1, focus: 1, spring: 1, thirst: 1 }
    const turns = [[{ do: 'pay', n: 30 } as const], [hit(1)], [hit(2)]]
    const result = fight(own, {}, ...turns)
    expect(result.dealt).toBe(7)
    expectRemainingHp(result, 88)
    const chained = fight({ countdown: 1 }, {}, [hit(1)], [hit(2)], [hit(4)], [hit(8)])
    expect(chained.dealt).toBe(1 + 8)
  })

  it('grows and erodes barrier, strength and sunder without going negative', () => {
    const own = { rampart: 1, rust: 2, barrier: 3, mire: 2, strength: 3, rot: 2 }
    const { log } = fight(own, {}, [], [])
    expect(log[0].after.statuses[US]).toMatchObject({ barrier: 3, strength: 1, sunder: 2 })
    expect(log[1].after.statuses[US]).toEqual({ sunder: 4 })
  })

  it('ticks a cleared and reapplied timer once, including after swaps and flips', () => {
    const { log } = fight(
      {},
      { rust: 9 },
      [inflict('rust', 1), { do: 'swap' }, { do: 'cleanse' }, gain('rust', 2)],
      [{ do: 'swap' }, { do: 'flip' }],
      []
    )
    expect(log[0].after.statuses[US]).toEqual({ rust: 2 })
    expect(log[1].after.statuses[FOE]).toEqual({ rampart: 1, barrier: 5 })
    expect(log[2].after.statuses[FOE]).toEqual({ barrier: 10 })
  })
})

describe('buff-de-buff permanent statuses', () => {
  const permanent = statusIds.filter((id) => statuses[id].permanent)
  const strikes = natures.map((nature) => hit(1, { nature }))

  it.each(permanent)('%s keeps its number through attacks, hits and turns', (id) => {
    const start = { [id]: 3 }
    const acts = [{ name: '連打', wait: 1, spell: false, ops: strikes }]
    const battle = { hp: 1000, rounds: 1, start, forms: [{ ...foe, start, acts }] }
    const turns = Array.from({ length: 4 }, () => skill(strikes))
    const { log } = simulate(battle, turns, true)
    expect(log).toHaveLength(4)
    for (const { after } of log) {
      expect(after.statuses[US][id]).toBe(3)
      expect(after.statuses[FOE][id]).toBe(3)
    }
  })

  it('covers every number that nothing in its text brings to an end', () => {
    const rest = statusIds.filter((id) => statuses[id].decay === 'stack' && !permanent.includes(id))
    expect(rest).toEqual(['combo', 'barrier', 'poison', 'venom', 'bleed', 'debt'])
  })
})
