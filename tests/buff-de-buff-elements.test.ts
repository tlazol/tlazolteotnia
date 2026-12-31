import { describe, expect, it } from 'vitest'
import { followingNote, skillGlossary, skillText, statusText } from '#/lib/buff-de-buff/describe'
import {
  attunements,
  type Battle,
  type Element,
  elementStatuses,
  FOE,
  type Nature,
  type Op,
  previewEffects,
  type Skill,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { lineupEffects, ownStatuses, position } from '#/lib/buff-de-buff/lineup-effects'
import { devotionOf, elements, gain, getUnit, hit, units } from '#/lib/buff-de-buff/units'

const skill = (...ops: Op[]): Skill => ({ magic: false, ops })
const foe = { name: '的', art: 'slime', hp: 1000, acts: [] }
const battle: Battle = { hp: 100, rounds: 1, forms: [foe] }
const last = (power: number) => skill(hit(power, { element: 'last' }))

/** Every direct attack our side makes, in order. */
function hits(order: Skill[], fight: Battle = battle) {
  return simulate(fight, order, true).log.flatMap((turn) =>
    turn.events.flatMap((e) => (e.type === 'hit' && e.team === FOE ? [e] : []))
  )
}

describe('the element used last', () => {
  it('passes over support and plain attacks to the element before them', () => {
    const order = [skill(hit(1, { element: 'ice' })), skill(gain('guard', 2)), skill(hit(1))]
    expect(hits([...order, last(4)])).toMatchObject([
      { element: 'ice', physical: false },
      { element: undefined, physical: true },
      { element: 'ice', physical: false, amount: 4 }
    ])
  })

  it('is physical until there is one, and takes on an enchantment like any other', () => {
    expect(hits([last(4)])).toMatchObject([{ element: undefined, physical: true }])
    const enchanted = { ...battle, start: { holyblade: 1 } }
    expect(hits([last(4), last(4)], enchanted)).toMatchObject([
      { element: 'holy', physical: true },
      { element: 'holy', physical: false }
    ])
  })

  it('counts an attack that missed, but not a skill that never happened', () => {
    const cast = { ...skill(hit(1, { element: 'fire' })), magic: true }
    const dodged = { ...battle, forms: [{ ...foe, start: { evade: 1 } }] }
    expect(hits([cast, last(4)], dodged).at(-1)).toMatchObject({ element: 'fire' })
    const silenced = { ...battle, start: { silence: 1 } }
    expect(hits([cast, last(4)], silenced)).toMatchObject([{ element: undefined }])
  })

  it('belongs to one side and outlasts forms and rounds', () => {
    const breath = { name: '息', wait: 1, magic: false, ops: [hit(1, { element: 'fire' })] }
    const breathing = { ...battle, forms: [{ ...foe, acts: [breath] }] }
    expect(hits([skill(), last(4)], breathing)).toMatchObject([{ element: undefined }])

    const forms = [{ ...foe, hp: 1 }, foe]
    const spark = skill(hit(1, { element: 'bolt' }))
    expect(hits([spark, last(4)], { ...battle, forms }).at(-1)).toMatchObject({ element: 'bolt' })
    expect(hits([last(4), spark], { ...battle, rounds: 2 })).toMatchObject([
      { element: undefined },
      { element: 'bolt' },
      { element: 'bolt' },
      { element: 'bolt' }
    ])
  })

  it('adds power for each different element used before, not for each attack', () => {
    const order = ['fire', 'ice', 'fire'] as const
    const casts = order.map((element) => skill(hit(1, { element })))
    const prismatist = getUnit('prismatist')
    const physical = { element: undefined, physical: true }
    expect(hits([...casts, prismatist]).at(-1)).toMatchObject({ amount: 6 + 2 * 6, ...physical })
    expect(hits([prismatist])).toMatchObject([{ amount: 6, ...physical }])
  })
})

const everyElement = ['fire', 'ice', 'bolt', 'holy', 'dark'] as const

describe('allies who follow the element used last', () => {
  const enchanter = getUnit('enchanter')

  it.each(everyElement)('puts %s on the attacks that follow', (element) => {
    const opener = skill(hit(1, { element }))
    const [, turn] = simulate(battle, [opener, enchanter], true).log
    const { blade } = elementStatuses[element]
    expect(turn.effects[US].given).toEqual([{ [blade]: 4, strength: 1 }, {}])
  })

  it('gives no element before there is one, and says so', () => {
    const [turn] = simulate(battle, [enchanter], true).log
    expect(turn.effects[US].given).toEqual([{ strength: 1 }, {}])
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'note', team: US, text: 'まだ属性を使っていない' })
    )
  })

  it('tells in the lineup which element it is, passing over attacks without one', () => {
    const told = (...ids: string[]) => {
      const order = ids.map(getUnit)
      const cards = lineupEffects(previewEffects(battle, order))
      return skillText(order[order.length - 1].ops, cards[position(order.length, US)])
    }
    expect(told('pyromancer', 'priest', 'swordsman', 'spellarcher')).toContain(
      'この順番では　炎属性'
    )
    expect(told('spellarcher')).toContain('この順番では　無属性の物理攻撃')
    expect(told('stormcaller', 'enchanter')).toMatch(/この順番では　雷属性$/)
    expect(told('enchanter')).toContain('この順番では　属性なし')
    expect(told('pyromancer', 'swordsman')).not.toContain('この順番では')
    const extended = ['pyromancer', 'enchanter', 'bard'].map(getUnit)
    const [, , card] = lineupEffects(previewEffects(battle, extended))
    expect(skillText(enchanter.ops, card)).toMatch(/この順番では　炎属性、炎付与は延長で4→\d人分$/)
    expect(skillText(enchanter.ops)).not.toContain('この順番では')
  })

  it('describes the attack, the bonus and the grant in terms of that element', () => {
    const text = (id: string) => skillText(getUnit(id).ops)
    expect(text('spellarcher')).toBe('前の味方と同じ属性で2ダメージ×6回')
    expect(text('runeblade')).toBe('前の味方と同じ属性の物理攻撃で10ダメージ')
    expect(text('prismatist')).toBe('6ダメージ（物理）、これまでに使った属性1種類につき＋6ダメージ')
    expect(text('enchanter')).toContain('無属性の物理攻撃に、前の味方と同じ属性を追加')
    for (const id of ['spellarcher', 'runeblade', 'enchanter'])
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

  it.each(everyElement)('strikes with %s and triples the next attack of it', (element) => {
    const fight = weakTo(element)
    expect(hits([tuner], fight)).toMatchObject([{ element, physical: false, amount: 12 * 2 }])
    expect(given(fight)).toEqual([{}, { [elementStatuses[element].weakness]: 1 }])
    expect(hits([engraver, tuner, tuner], fight).map(({ amount }) => amount)).toEqual([72, 24])
  })

  it('finds no element where there is none, and says so', () => {
    for (const fight of [battle, weakTo('physical')]) {
      expect(hits([tuner], fight)).toMatchObject([{ element: undefined, physical: true }])
      const [turn] = simulate(fight, [engraver], true).log
      expect(turn.effects[US].given).toEqual([{}, {}])
      expect(turn.events).toContainEqual(
        expect.objectContaining({ type: 'note', team: FOE, text: '弱点の属性がない' })
      )
    }
  })

  it('looks at the form that is there, and at every element it is weak to', () => {
    const root = { ...foe, weak: ['fire', 'holy'] satisfies Nature[] }
    const fight = { ...battle, forms: [{ ...foe, hp: 1 }, root] }
    expect(given(fight)).toEqual([{}, {}])
    expect(given(fight, [skill(hit(1)), engraver])).toEqual([{}, { oil: 1, judgment: 1 }])
    expect(hits([skill(hit(1)), tuner], fight).at(-1)).toMatchObject({ element: 'fire' })
  })

  it('has no weakness to find on our own side', () => {
    const [turn] = simulate({ ...weakTo('ice'), start: { confuse: 1 } }, [tuner], true).log
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'hit', team: US, element: undefined, amount: 12 })
    )
  })

  it('says what it aims for, and in the lineup what it found', () => {
    expect(skillText(tuner.ops)).toBe('12ダメージ（敵の弱点の属性）')
    const { ops } = engraver
    expect(skillText(ops)).toBe('敵が次に受ける、弱点の属性の攻撃1発のダメージが3倍になる')
    expect(ownStatuses(ops)).toEqual(attunements('weakness'))
    const card = (fight: Battle, unit: Skill) =>
      lineupEffects(previewEffects(fight, [unit]))[position(1, US)]
    const frozen = card(weakTo('ice'), engraver)
    expect(skillGlossary(ops, US, frozen).map(({ id }) => id)).toEqual(['frostbite'])
    const told = (unit: Skill, fight: Battle) => skillText(unit.ops, card(fight, unit))
    const both = weakTo('fire', 'holy')
    expect(told(engraver, both)).toMatch(/この順番では　炎・聖属性$/)
    expect(told(tuner, both)).toMatch(/この順番では　炎属性$/)
    expect(told(engraver, battle)).toMatch(/この順番では　弱点の属性なし$/)
    expect(told(tuner, battle)).toMatch(/この順番では　無属性の物理攻撃$/)
    const immune = { ...battle, forms: [{ ...both.forms[0], start: { immunity: 2 } }] }
    expect(told(engraver, immune)).toMatch(/この順番では　炎・聖属性、追加効果なし$/)
  })
})

describe('resonance and prism', () => {
  it('tells an ally about the ally before, and an enemy about its own attacks', () => {
    expect(statusText({ id: 'resonance', team: US })).toBe(
      '前の味方と同じ属性で攻撃すると、ダメージが2倍'
    )
    expect(statusText({ id: 'prism', team: FOE })).toBe(
      '前の攻撃と違う属性で攻撃すると、ダメージが2倍'
    )
  })

  const amounts = (status: 'resonance' | 'prism', elements: ('fire' | 'ice' | undefined)[]) =>
    hits(
      elements.map((element) => skill(hit(5, { element }))),
      { ...battle, start: { [status]: 9 } }
    ).map((e) => e.amount)

  it('doubles an attack of the same element, or of another one, but never the first', () => {
    const order = ['fire', 'fire', 'ice', undefined, 'ice'] as const
    expect(amounts('resonance', [...order])).toEqual([5, 10, 5, 5, 10])
    expect(amounts('prism', [...order])).toEqual([5, 5, 10, 5, 5])
  })

  it('treats every shot of one attack alike', () => {
    const volley = skill(hit(5, { element: 'ice', times: 3 }))
    const order = [skill(hit(5, { element: 'fire' })), volley]
    const start = { prism: 9 }
    expect(hits(order, { ...battle, start }).map((e) => e.amount)).toEqual([5, 10, 10, 10])
  })

  it('compares the attacks inside one skill with each other', () => {
    const mandalist = getUnit('mandalist')
    const start = { prism: 9 }
    expect(hits([mandalist], { ...battle, start }).map((e) => e.amount)).toEqual([3, 6, 6, 6, 6])
  })
})

describe('allies who wait for their own element to come before them', () => {
  const blows = (order: Skill[]) =>
    simulate(battle, order, true)
      .log.at(-1)
      ?.events.flatMap((e) => (e.type === 'hit' && e.team === FOE ? [e.amount] : []))
  const shot = (element?: Element) => skill(hit(1, { element }))

  it.each([
    ['wisp', 'fire', 'ice', [8], [6, 6, 6]],
    ['stormherd', 'bolt', 'fire', [8], [5, 5, 5, 5]],
    ['shadowtag', 'dark', 'holy', [8], [22]]
  ] as const)('%s strikes harder after its own element alone', (id, own, other, plain, primed) => {
    const unit = getUnit(id)
    expect(blows([unit])).toEqual(plain)
    expect(blows([shot(other), unit])).toEqual(plain)
    expect(blows([shot(own), shot(other), unit])).toEqual(plain)
    expect(blows([shot(own), unit])).toEqual(primed)
    // Support and plain attacks in between make no difference.
    expect(blows([shot(own), skill(gain('guard', 2)), shot(), unit])).toEqual(primed)
  })

  it('protects or heals before the same blow as ever', () => {
    const wounded = { ...battle, hurt: 50 }
    const outcome = (id: string, element: Element) =>
      simulate(wounded, [shot(element), getUnit(id), skill()], true).log[1].after
    expect(outcome('igloobuilder', 'ice').statuses[US]).toMatchObject({ barrier: 12 })
    expect(outcome('igloobuilder', 'fire').statuses[US]).not.toHaveProperty('barrier')
    expect(outcome('pilgrim', 'holy').hp[US]).toBe(50 + 14)
    expect(outcome('pilgrim', 'dark').hp[US]).toBe(50)
    expect(blows([shot('ice'), getUnit('igloobuilder')])).toEqual([8])
  })

  it('has one for each element, who tells the rule and in the lineup what came before', () => {
    const waiting = units.filter(({ ops }) =>
      ops.some((op) => op.do === 'if' && op.when.is === 'follows')
    )
    expect(waiting.map(devotionOf)).toEqual(elements)
    for (const { ops } of waiting) expect(followingNote(ops)).toContain('飛ばして')
    const wisp = getUnit('wisp')
    const plain = '8ダメージ（炎）、前の味方も炎属性なら6ダメージ×3回'
    expect(skillText(wisp.ops)).toBe(plain)
    const told = (...order: Skill[]) => {
      const cards = lineupEffects(previewEffects(battle, order))
      return skillText(wisp.ops, cards[position(order.length, US)])
    }
    expect(told(wisp)).toBe(`${plain}。この順番では　前の味方は属性なし`)
    expect(told(shot('ice'), skill(gain('guard', 2)), wisp)).toBe(
      `${plain}。この順番では　前の味方は氷属性`
    )
  })
})

describe('what sets the newcomers of one element apart', () => {
  const damage = (id: string, start: Battle['start'] = {}) =>
    hits([getUnit(id)], { ...battle, forms: [{ ...foe, start }] }).reduce(
      (sum, { amount }) => sum + amount,
      0
    )

  it.each([
    ['icebreaker', { freeze: 1 }, 9, 26],
    ['chainlighter', { wet: 3 }, 9, 5 * 4 * 2],
    ['coldwind', { wet: 3 }, 9, 6 * 4]
  ] as const)('%s strikes harder at a foe set up by others', (id, start, plain, primed) => {
    expect(damage(id)).toBe(plain)
    expect(damage(id, start)).toBe(primed)
  })

  it.each([
    ['lavamancer', 24, { burn: 2 }],
    ['glacialist', 24, { stun: 1 }],
    ['offering', 24, { vulnerable: 2 }]
  ] as const)('%s pays for a great blow with debuffs on its own side', (id, amount, debts) => {
    const [turn] = simulate(battle, [getUnit(id)], true).log
    expect(turn.events).toContainEqual(expect.objectContaining({ type: 'hit', amount }))
    expect(turn.effects[US].given[US]).toEqual(debts)
  })

  it('adds power for each shock left, and sets off one of them', () => {
    expect(damage('discharger')).toBe(5)
    const shocked = { ...battle, forms: [{ ...foe, start: { shock: 3 } }] }
    const [turn] = simulate(shocked, [getUnit('discharger')], true).log
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'hit', element: 'bolt', amount: 5 + 3 * 7 })
    )
    expect(turn.after.statuses[FOE].shock).toBe(2)
    expect(turn.effects[US].used[FOE]).toEqual({ shock: 3 })
    expect(skillText(getUnit('discharger').ops)).toBe(
      '5ダメージ（雷）、敵の感電1回につき＋7ダメージ'
    )
  })

  it('adds power for each kind of buff on the foe, or of debuff on its own side', () => {
    const boons = { regen: 3, guard: 2, armor: 1 }
    expect(damage('holygunner')).toBe(6)
    expect(damage('holygunner', { regen: 3, guard: 2, strength: 1, poison: 9 })).toBe(6 + 3 * 6)
    const cursed = (start: Battle['start']) => hits([getUnit('grudgekeeper')], { ...battle, start })
    expect(cursed({})).toMatchObject([{ element: 'dark', amount: 8 }])
    expect(cursed({ ...boons, poison: 9, burn: 2 })).toMatchObject([{ amount: 8 + 2 * 8 }])
    expect(skillText(getUnit('holygunner').ops)).toBe(
      '6ダメージ（聖）、敵のバフ1種類につき＋6ダメージ'
    )
    expect(skillText(getUnit('grudgekeeper').ops)).toBe(
      '8ダメージ（闇）、味方のデバフ1種類につき＋8ダメージ'
    )
  })

  it('stokes one blow with a burn that several shots have piled up', () => {
    expect(damage('detonator')).toBe(6)
    expect(damage('detonator', { burn: 3 })).toBe(6 + 3 * 4)
    const order = ['woodcutter', 'firebreather', 'detonator'].map(getUnit)
    // Three shots add two each, and none of it runs out before the next ally acts.
    expect(hits(order).at(-1)).toMatchObject({ element: 'fire', amount: 6 + 6 * 4 })
    const { ops } = getUnit('detonator')
    expect(skillText(ops)).toBe('6ダメージ（炎）、敵のやけど1ターンにつき＋4ダメージ')
    expect(skillGlossary(ops, US).map(({ id }) => id)).toEqual(['burn'])
  })
})
