import { describe, expect, it } from 'vitest'
import { followingNote, skillGlossary, skillText, statusText } from '#/lib/buff-de-buff/describe'
import {
  attunements,
  type Battle,
  elementStatuses,
  FOE,
  type Op,
  previewEffects,
  type Skill,
  simulate,
  US
} from '#/lib/buff-de-buff/engine'
import { lineupEffects, ownStatuses, position } from '#/lib/buff-de-buff/lineup-effects'
import { gain, getUnit, hit } from '#/lib/buff-de-buff/units'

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
    expect(hits([...casts, prismatist]).at(-1)).toMatchObject({ amount: 6 + 2 * 5 })
    expect(hits([prismatist])).toMatchObject([{ amount: 6, physical: true }])
  })
})

describe('allies who follow the element used last', () => {
  it.each(['fire', 'ice', 'bolt', 'holy', 'dark'] as const)('gives the %s statuses', (element) => {
    const { blade, power, weakness } = elementStatuses[element]
    const opener = skill(hit(1, { element }))
    const given = (id: string) =>
      simulate(battle, [opener, getUnit(id)], true).log[1].effects[US].given
    expect(given('enchanter')).toEqual([{ [blade]: 4, strength: 1 }, {}])
    expect(given('tuner')).toEqual([{ [power]: 5 }, {}])
    expect(given('engraver')).toEqual([{}, { [weakness]: 1 }])
  })

  it('gives nothing before there is an element, and says so', () => {
    const [turn] = simulate(battle, [getUnit('tuner')], true).log
    expect(turn.effects[US].given).toEqual([{}, {}])
    expect(turn.events).toContainEqual(
      expect.objectContaining({ type: 'note', text: 'まだ属性を使っていない' })
    )
  })

  it('names what it may give in the glossary, and what it did give in the lineup', () => {
    const { ops } = getUnit('tuner')
    expect(ownStatuses(ops)).toEqual(attunements('power'))
    const card = (order: Skill[]) =>
      lineupEffects(previewEffects(battle, order))[position(order.length, US)]
    const followed = card([getUnit('stormcaller'), getUnit('tuner')])
    expect(skillGlossary(ops, US, followed)[0].id).toBe('spark')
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
    expect(told('stormcaller', 'tuner')).toMatch(/この順番では　雷属性$/)
    expect(told('tuner')).toMatch(/この順番では　無属性の物理攻撃$/)
    expect(told('enchanter')).toContain('この順番では　属性なし')
    expect(told('pyromancer', 'swordsman')).not.toContain('この順番では')
    const extended = ['pyromancer', 'enchanter', 'bard'].map(getUnit)
    const [, , enchanter] = lineupEffects(previewEffects(battle, extended))
    expect(skillText(extended[1].ops, enchanter)).toMatch(
      /この順番では　炎属性、炎付与は延長で4→\d人分$/
    )
    expect(skillText(getUnit('tuner').ops)).not.toContain('この順番では')
  })

  it('describes the attack, the bonus and the grant in terms of that element', () => {
    const text = (id: string) => skillText(getUnit(id).ops)
    expect(text('spellarcher')).toBe('前の味方と同じ属性で2ダメージ×6回')
    expect(text('runeblade')).toBe('前の味方と同じ属性の物理攻撃で10ダメージ')
    expect(text('prismatist')).toBe(
      '前の味方と同じ属性で6ダメージ。これまでに使った属性1種類につき＋5ダメージ'
    )
    expect(text('enchanter')).toContain('無属性の物理攻撃に、前の味方と同じ属性を追加する')
    // The attack has already named the element.
    expect(followingNote(getUnit('enchanter').ops)).toContain('飛ばして')
    expect(followingNote(getUnit('pyromancer').ops)).toBeUndefined()
    expect(text('engraver')).toBe(
      '前の味方と同じ属性で4ダメージ。敵が次に受けるその属性の攻撃は、1発のダメージが3倍になる'
    )
    expect(text('tuner')).toBe(
      '前の味方と同じ属性で4ダメージ。味方のその属性の攻撃は、1発ごとの威力が5上がる（永続）'
    )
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

describe('what sets the newcomers of one element apart', () => {
  const damage = (id: string, start: Battle['start'] = {}) =>
    hits([getUnit(id)], { ...battle, forms: [{ ...foe, start }] }).reduce(
      (sum, { amount }) => sum + amount,
      0
    )

  it.each([
    ['icebreaker', { freeze: 1 }, 9, 26],
    ['chainlighter', { wet: 3 }, 9, 5 * 4 * 2],
    ['coldwind', { wet: 3 }, 9, 12]
  ] as const)('%s strikes harder at a foe set up by others', (id, start, plain, primed) => {
    expect(damage(id)).toBe(plain)
    expect(damage(id, start)).toBe(primed)
  })

  it.each([
    ['lavamancer', 24, { burn: 2 }],
    ['glacialist', 24, { stun: 1 }],
    ['offering', 20, { vulnerable: 2, expose: 2 }]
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
      '5ダメージ（雷）。敵の感電1回につき＋7ダメージ'
    )
  })

  it('stokes one blow with a burn that several shots have piled up', () => {
    expect(damage('detonator')).toBe(6)
    expect(damage('detonator', { burn: 3 })).toBe(6 + 3 * 4)
    const order = ['woodcutter', 'firebreather', 'detonator'].map(getUnit)
    // Three shots add two each, and none of it runs out before the next ally acts.
    expect(hits(order).at(-1)).toMatchObject({ element: 'fire', amount: 6 + 6 * 4 })
    const { ops } = getUnit('detonator')
    expect(skillText(ops)).toBe('6ダメージ（炎）。敵のやけど1ターンにつき＋4ダメージ')
    expect(skillGlossary(ops, US).map(({ id }) => id)).toEqual(['burn'])
  })
})
