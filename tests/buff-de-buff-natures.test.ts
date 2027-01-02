import { describe, expect, it } from 'vitest'
import { followingNote, skillGlossary, skillText, statusText } from '#/lib/buff-de-buff/describe'
import {
  type Battle,
  FOE,
  type Nature,
  natures,
  type Op,
  previewEffects,
  type Skill,
  simulate,
  US,
  weakSpots
} from '#/lib/buff-de-buff/engine'
import { lineupEffects, ownStatuses, position } from '#/lib/buff-de-buff/lineup-effects'
import { stages } from '#/lib/buff-de-buff/stages'
import { gain, getUnit, hit, inflict, magic, mind, units } from '#/lib/buff-de-buff/units'

const skill = (...ops: Op[]): Skill => ({ spell: false, ops })
const foe = { name: '的', art: 'slime', hp: 1000, acts: [] }
const battle: Battle = { hp: 100, rounds: 1, forms: [foe] }
const shot = (nature: Nature, power = 1) => skill(hit(power, { nature }))
const last = (power: number) => skill(hit(power, { nature: 'last' }))

/** Every direct attack our side makes, in order. */
function hits(order: Skill[], fight: Battle = battle) {
  return simulate(fight, order, true).log.flatMap((turn) =>
    turn.events.flatMap((e) => (e.type === 'hit' && e.team === FOE ? [e] : []))
  )
}

describe('spells', () => {
  /** Every nature that a skill itself gives to one of its attacks. */
  function strikesWith(ops: readonly Op[]): Nature[] {
    return ops.flatMap((op) => {
      if (op.do === 'if') return strikesWith([...op.then, ...op.else])
      if (op.do !== 'hit') return []
      const { nature = 'physical', blade } = op
      const own = nature === 'last' || nature === 'weak' ? [] : [nature]
      return blade ? [...own, 'physical' as const] : own
    })
  }

  it('are all the attacks with magic in them, and none of the others', () => {
    const acts = stages.flatMap(({ battle }) => battle.forms.flatMap((form) => form.acts))
    const attacking = [...units, ...acts].filter(({ ops }) => strikesWith(ops).length)
    expect(attacking.length).toBeGreaterThan(100)
    for (const { name, ops, spell } of attacking)
      expect(spell, name).toBe(strikesWith(ops).includes('magic'))
  })

  it('are all that silence stops, so the mind still strikes', () => {
    const silent = { ...battle, start: { silence: 9 } }
    const order = ['pyromancer', 'warlock', 'spellblade', 'warrior'].map(getUnit)
    expect(hits(order, silent)).toMatchObject([{ natures: ['mind'] }, { natures: ['physical'] }])
  })
})

describe('the nature used last', () => {
  it('passes over support to the attack before it, whatever that was', () => {
    const order = [shot('magic'), skill(gain('guard', 2)), last(4), shot('physical'), last(4)]
    expect(hits(order)).toMatchObject([
      { natures: ['magic'] },
      { natures: ['magic'], amount: 4 },
      { natures: ['physical'] },
      { natures: ['physical'], amount: 4 }
    ])
  })

  it('is physical until there is one, and passes on an enchantment that has run out', () => {
    expect(hits([last(4)])).toMatchObject([{ natures: ['physical'] }])
    const enchanted = { ...battle, start: { mindblade: 1 } }
    expect(hits([last(4), last(4), shot('physical')], enchanted)).toMatchObject([
      { natures: ['physical', 'mind'] },
      { natures: ['physical', 'mind'] },
      { natures: ['physical'] }
    ])
  })

  it('counts an attack that missed, but not a skill that never happened', () => {
    const cast = { ...shot('magic'), spell: true }
    const dodged = { ...battle, forms: [{ ...foe, start: { evade: 1 } }] }
    expect(hits([cast, last(4)], dodged).at(-1)).toMatchObject({ natures: ['magic'] })
    const silenced = { ...battle, start: { silence: 1 } }
    expect(hits([cast, last(4)], silenced)).toMatchObject([{ natures: ['physical'] }])
  })

  it('belongs to one side and outlasts forms and rounds', () => {
    const breath = { name: '息', wait: 1, spell: true, ops: [magic(1, 'fire')] }
    const breathing = { ...battle, forms: [{ ...foe, acts: [breath] }] }
    expect(hits([skill(), last(4)], breathing)).toMatchObject([{ natures: ['physical'] }])

    const forms = [{ ...foe, hp: 1 }, foe]
    const after = hits([shot('mind'), last(4)], { ...battle, forms })
    expect(after.at(-1)).toMatchObject({ natures: ['mind'] })
    expect(hits([last(4), shot('mind')], { ...battle, rounds: 2 })).toMatchObject([
      { natures: ['physical'] },
      { natures: ['mind'] },
      { natures: ['mind'] },
      { natures: ['mind'] }
    ])
  })

  it('adds power for each different nature used before, not for each attack', () => {
    const casts = (['magic', 'physical', 'magic'] as const).map((nature) => shot(nature))
    const prismatist = getUnit('prismatist')
    expect(hits([...casts, prismatist]).at(-1)).toMatchObject({
      amount: 6 + 2 * 8,
      natures: ['mind']
    })
    expect(hits([prismatist])).toMatchObject([{ amount: 6 }])
  })
})

describe('allies who follow the nature used last', () => {
  it('tells in the lineup which nature it is', () => {
    const told = (...ids: string[]) => {
      const order = ids.map(getUnit)
      const cards = lineupEffects(previewEffects(battle, order))
      return skillText(order[order.length - 1].ops, cards[position(order.length, US)])
    }
    expect(told('pyromancer', 'priest', 'spellarcher')).toMatch(/この順番では　魔法攻撃$/)
    expect(told('pyromancer', 'swordsman', 'spellarcher')).toMatch(/この順番では　物理攻撃$/)
    expect(told('spellarcher')).toMatch(/この順番では　物理攻撃$/)
    expect(told('stormcaller', 'runeblade')).toMatch(/この順番では　物理・魔法攻撃$/)
    expect(told('warlock', 'runeblade')).toMatch(/この順番では　物理・精神攻撃$/)
    expect(told('runeblade')).toMatch(/この順番では　物理攻撃$/)
    expect(told('pyromancer', 'swordsman')).not.toContain('この順番では')
  })

  it('describes the attack and the bonus in terms of natures', () => {
    const text = (id: string) => skillText(getUnit(id).ops)
    expect(text('spellarcher')).toBe('前の味方と同じ種類で2ダメージ×5回')
    expect(text('runeblade')).toBe('前の味方と同じ種類を加えた物理攻撃で10ダメージ')
    expect(text('prismatist')).toBe(
      '6ダメージ（精神）、これまでに使った攻撃の種類1つにつき＋8ダメージ'
    )
    for (const id of ['spellarcher', 'runeblade'])
      expect(followingNote(getUnit(id).ops)).toContain('飛ばして')
    for (const id of ['pyromancer', 'prismatist', 'engraver', 'tuner'])
      expect(followingNote(getUnit(id).ops)).toBeUndefined()
  })
})

describe('allies who aim for whatever the enemy is weak to', () => {
  const [engraver, tuner] = ['engraver', 'tuner'].map(getUnit)
  const weakTo = (...weak: Nature[]): Battle => ({ ...battle, forms: [{ ...foe, weak }] })
  const given = (fight: Battle, order: Skill[] = [engraver]) =>
    simulate(fight, order, true).log[order.length - 1].effects[US].given

  it.each(natures)('strikes with %s and triples the next attack of it', (nature) => {
    const fight = weakTo(nature)
    expect(hits([tuner], fight)).toMatchObject([{ natures: [nature], amount: 12 * 2 }])
    expect(given(fight)).toEqual([{}, { [weakSpots[nature]]: 1 }])
    expect(hits([engraver, tuner, tuner], fight).map(({ amount }) => amount)).toEqual([72, 24])
  })

  it('finds nothing where there is no weakness, and says so', () => {
    expect(hits([tuner])).toMatchObject([{ natures: ['physical'], amount: 12 }])
    const [turn] = simulate(battle, [engraver], true).log
    expect(turn.effects[US].given).toEqual([{}, {}])
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'note', team: FOE, text: '弱点がない' })
    )
  })

  it('looks at the form that is there, and at every nature it is weak to', () => {
    const root = { ...foe, weak: ['physical', 'mind'] satisfies Nature[] }
    const fight = { ...battle, forms: [{ ...foe, hp: 1 }, root] }
    expect(given(fight)).toEqual([{}, {}])
    expect(given(fight, [skill(hit(1)), engraver])).toEqual([{}, { brittle: 1, guilt: 1 }])
    expect(hits([skill(hit(1)), tuner], fight).at(-1)).toMatchObject({
      natures: ['physical', 'mind'],
      amount: 12 * 2
    })
  })

  it('has no weakness to find on our own side', () => {
    const fight = { ...weakTo('magic'), start: { confuse: 1 } }
    const [turn] = simulate(fight, [tuner], true).log
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'hit', team: US, natures: ['physical'], amount: 12 })
    )
  })

  it('says what it aims for, and in the lineup what it found', () => {
    expect(skillText(tuner.ops)).toBe('12ダメージ（敵の弱点の種類）')
    const { ops } = engraver
    expect(skillText(ops)).toBe('敵が次に受ける、弱点の種類の攻撃1発のダメージが3倍になる')
    expect(new Set(ownStatuses(ops))).toEqual(new Set(Object.values(weakSpots)))
    const card = (fight: Battle, unit: Skill) =>
      lineupEffects(previewEffects(fight, [unit]))[position(1, US)]
    const dazed = card(weakTo('magic'), engraver)
    expect(skillGlossary(ops, US, dazed).map(({ id }) => id)).toEqual(['conductor'])
    const told = (unit: Skill, fight: Battle) => skillText(unit.ops, card(fight, unit))
    const both = weakTo('magic', 'mind')
    expect(told(engraver, both)).toMatch(/この順番では　弱点は魔法・精神$/)
    expect(told(tuner, both)).toMatch(/この順番では　魔法・精神攻撃$/)
    expect(told(engraver, battle)).toMatch(/この順番では　敵の弱点なし$/)
    expect(told(tuner, battle)).toMatch(/この順番では　物理攻撃$/)
    const immune = { ...battle, forms: [{ ...both.forms[0], start: { immunity: 2 } }] }
    expect(told(engraver, immune)).toMatch(/この順番では　弱点は魔法・精神、追加効果なし$/)
  })
})

describe('resonance and prism', () => {
  it('tells an ally about the ally before, and an enemy about its own attacks', () => {
    expect(statusText({ id: 'resonance', team: US })).toBe(
      '前の味方と同じ種類の攻撃なら、ダメージが2倍になります。'
    )
    expect(statusText({ id: 'prism', team: FOE })).toBe(
      '前の攻撃と違う種類の攻撃なら、ダメージが2倍になります。'
    )
  })

  const amounts = (status: 'resonance' | 'prism', order: Skill[]) =>
    hits(order, { ...battle, start: { [status]: 9 } }).map((e) => e.amount)

  it('doubles an attack that shares a nature, or one that shares none, but never the first', () => {
    const order = [
      shot('magic', 5),
      shot('magic', 5),
      shot('physical', 5),
      skill(mind(5, undefined, { blade: true })),
      shot('mind', 5),
      shot('magic', 5)
    ]
    expect(amounts('resonance', order)).toEqual([5, 10, 5, 10, 10, 5])
    expect(amounts('prism', order)).toEqual([5, 5, 10, 5, 5, 10])
  })

  it('treats every shot of one attack alike', () => {
    const volley = skill(magic(5, 'ice', { times: 3 }))
    expect(amounts('prism', [shot('physical', 5), volley])).toEqual([5, 10, 10, 10])
  })

  it('compares the attacks inside one skill with each other', () => {
    expect(amounts('prism', [getUnit('mandalist')])).toEqual([5, 10, 10])
  })
})

describe('allies who wait for an attack of their own nature before them', () => {
  const blows = (order: Skill[]) =>
    simulate(battle, order, true)
      .log.at(-1)
      ?.events.flatMap((e) => (e.type === 'hit' && e.team === FOE ? [e.amount] : []))

  it('strikes more often, but only right after one', () => {
    const stormherd = getUnit('stormherd')
    expect(blows([stormherd])).toEqual([8])
    expect(blows([shot('mind'), stormherd])).toEqual([8])
    expect(blows([shot('magic'), shot('physical'), stormherd])).toEqual([8])
    expect(blows([shot('magic'), stormherd])).toEqual([4, 4, 4, 4])
    // Support in between makes no difference.
    expect(blows([shot('magic'), skill(gain('guard', 2)), stormherd])).toEqual([4, 4, 4, 4])
  })

  it('protects or heals before the same blow as ever', () => {
    const wounded = { ...battle, hurt: 50 }
    const outcome = (id: string, nature: Nature) =>
      simulate(wounded, [shot(nature), getUnit(id), skill()], true).log[1].after
    expect(outcome('beartamer', 'magic').statuses[US]).toMatchObject({ armor: 3 })
    expect(outcome('beartamer', 'mind').statuses[US]).not.toHaveProperty('armor')
    expect(outcome('pilgrim', 'mind').hp[US]).toBe(50 + 14)
    expect(outcome('pilgrim', 'magic').hp[US]).toBe(50)
    expect(blows([shot('magic'), getUnit('beartamer')])).toEqual([10])
  })

  it('tells the rule, and in the lineup what came before', () => {
    const waiting = units.filter(({ ops }) =>
      ops.some((op) => op.do === 'if' && op.when.is === 'follows')
    )
    expect(waiting.map(({ id }) => id)).toEqual(['beartamer', 'stormherd', 'pilgrim'])
    for (const { ops } of waiting) expect(followingNote(ops)).toContain('飛ばして')
    const stormherd = getUnit('stormherd')
    const plain = '8ダメージ（魔法）、前の味方も魔法攻撃なら4ダメージ×4回'
    expect(skillText(stormherd.ops)).toBe(plain)
    const told = (...order: Skill[]) => {
      const cards = lineupEffects(previewEffects(battle, order))
      return skillText(stormherd.ops, cards[position(order.length, US)])
    }
    expect(told(stormherd)).toBe(`${plain}。この順番では　前の攻撃なし`)
    expect(told(shot('mind'), skill(gain('guard', 2)), stormherd)).toBe(
      `${plain}。この順番では　前の味方は精神攻撃`
    )
  })
})

describe('what sets those who strike with the same nature apart', () => {
  const damage = (id: string, start: Battle['start'] = {}) =>
    hits([getUnit(id)], { ...battle, forms: [{ ...foe, start }] }).reduce(
      (sum, { amount }) => sum + amount,
      0
    )

  it.each([
    ['salamander', { burn: 1 }, 3 * 3, 7 * 3],
    ['icebreaker', { freeze: 1 }, 3 * 2, 12 * 2],
    ['chainlighter', { wet: 3 }, 9, 5 * 4 * 2],
    ['shadowtag', { blind: 1 }, 4 * 2, 11 * 2],
    ['batkeeper', { bleed: 1 }, 3 * 4, 5 * 4]
  ] as const)('%s strikes harder at a foe set up by others', (id, start, plain, primed) => {
    expect(damage(id)).toBe(plain)
    expect(damage(id, start)).toBe(primed)
  })

  it.each([
    ['lavamancer', 24, { burn: 2 }],
    ['glacialist', 24, { stun: 1 }],
    ['railgunner', 22, { backfire: 2 }],
    ['dazzler', 24, { blind: 2 }],
    ['offering', 10, { debt: 4 }]
  ] as const)('%s pays for a great blow with debuffs on its own side', (id, amount, debts) => {
    const [turn] = simulate(battle, [getUnit(id)], true).log
    expect(turn.events).toContainEqual(expect.objectContaining({ type: 'hit', amount }))
    expect(turn.effects[US].given[US]).toEqual(debts)
  })

  it('adds power for each shock left, and sets off one with every blow', () => {
    expect(damage('discharger')).toBe(4 * 2)
    const shocked = { ...battle, forms: [{ ...foe, start: { shock: 3 } }] }
    const [turn] = simulate(shocked, [getUnit('discharger')], true).log
    const blow = { type: 'hit', natures: ['magic'], element: 'bolt', amount: 4 + 3 * 3 }
    expect(turn.events.filter(({ type }) => type === 'hit').slice(0, 2)).toMatchObject([blow, blow])
    expect(turn.after.statuses[FOE].shock).toBe(1)
    expect(turn.effects[US].used[FOE]).toEqual({ shock: 3 })
    expect(skillText(getUnit('discharger').ops)).toBe(
      '4ダメージ×2回（魔法）、敵の感電1回につき1回あたり＋3ダメージ'
    )
  })

  it('strikes with the barrier there is, and the one it has just put up', () => {
    const blow = (start: Battle['start']) => hits([getUnit('icewarden')], { ...battle, start })
    expect(blow({})).toMatchObject([{ natures: ['magic'], element: 'ice', amount: 5 + 7 }])
    expect(blow({ barrier: 20 })).toMatchObject([{ amount: 5 + 20 + 7 }])
    expect(skillText(getUnit('icewarden').ops)).toBe(
      '味方の障壁を7増やす。5ダメージ（魔法）、味方の障壁1につき＋1ダメージ'
    )
  })

  it('stokes one blow with a burn that several shots have piled up', () => {
    // It adds a turn of its own first.
    expect(damage('detonator')).toBe(6 + 3)
    expect(damage('detonator', { burn: 3 })).toBe(6 + 4 * 3)
    const order = ['woodcutter', 'thunderbird', 'detonator'].map(getUnit)
    // Three shots add two each, and none of it runs out before the next ally acts.
    expect(hits(order).at(-1)).toMatchObject({ element: 'fire', amount: 6 + 7 * 3 })
    const { ops } = getUnit('detonator')
    expect(skillText(ops)).toBe(
      '敵にやけど1を付与。6ダメージ（魔法）、敵のやけど1ターンにつき＋3ダメージ'
    )
    expect(skillGlossary(ops, US).map(({ id }) => id)).toEqual(['burn'])
  })
})

describe('what an attack looks like', () => {
  it('makes no difference to any rule', () => {
    const start = { wet: 9, kindling: 9, static: 9, shatter: 9, conductor: 9, trap: 9 }
    const fight = { ...battle, rounds: 2, forms: [{ ...foe, start, weak: ['magic' as const] }] }
    const outcome = (element?: Parameters<typeof magic>[1]) => {
      const order = [skill(magic(5, element, { times: 2 })), skill(inflict('poison', 2))]
      return simulate(fight, order, true).log.map(({ events, after }) => ({
        after,
        events: events.map((event) =>
          event.type === 'hit' ? { ...event, element: undefined } : event
        )
      }))
    }
    for (const element of ['fire', 'ice', 'bolt', 'holy', 'dark'] as const)
      expect(outcome(element)).toEqual(outcome())
  })
})
