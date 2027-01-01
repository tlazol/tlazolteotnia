import { describe, expect, it } from 'vitest'
import { FOE, simulate, US } from '#/lib/buff-de-buff/engine'
import { reorder } from '#/lib/buff-de-buff/lineup'
import { type Stage, stages } from '#/lib/buff-de-buff/stages'
import { battleTimeline } from '#/lib/buff-de-buff/timeline'
import {
  chargesAttack,
  defeatLesson,
  holdsBattle,
  nextStep,
  type TutorialStep,
  tutorials
} from '#/lib/buff-de-buff/tutorial'
import { getUnit } from '#/lib/buff-de-buff/units'
import { permutations } from '../scripts/buff-de-buff-lab'

const [first, second, third] = stages
const fight = ({ battle }: Stage, order: string[]) => simulate(battle, order.map(getUnit), true)
const orders: string[][] = []
permutations(first.pool, (order) => orders.push([...order]))

describe('buff-de-buff tutorial', () => {
  it('explains each control or rule on the first stage that has it, and lets go on 1-4', () => {
    const firsts = [
      stages[0],
      stages.find(({ pool }) => pool.includes('mentor')),
      stages.find(({ battle }) => battle.forms.some((form) => form.acts.length)),
      stages[3],
      stages.find(({ pool }) => pool.includes('poisoner')),
      stages.find((stage) => stage.pool.length > stage.pick),
      stages.find(({ battle }) => battle.forms.length > 1),
      stages.find(({ battle }) => battle.rounds > 1)
    ]
    expect(Object.keys(tutorials)).toEqual(firsts.map((stage) => stage?.id))
  })

  it('skips the steps the player already did, in any order', () => {
    const order = ['priest', 'warrior', 'swordsman', 'mentor']
    const step = (...done: TutorialStep['id'][]) => nextStep('1-2', new Set(done), order)?.id
    expect(step()).toBe('charge')
    expect(step('unit')).toBe('charge')
    expect(step('charge')).toBe('unit')
    expect(step('charge', 'unit')).toBeUndefined()
    expect(nextStep('1-6', new Set(), [])).toBeUndefined()
  })

  it.each(orders)('leads %s, %s, %s to a win on 1-1', (...order) => {
    expect(nextStep('1-1', new Set(), order)).toMatchObject({ id: 'intro', waits: false })
    expect(nextStep('1-1', new Set(['intro']), order)).toMatchObject({ id: 'goal', waits: false })
    const step = nextStep('1-1', new Set(['intro', 'goal']), order)
    const { won } = fight(first, order)
    expect(step).toMatchObject({ id: won ? 'effects' : 'move', waits: !won })
    const read = nextStep('1-1', new Set(['intro', 'goal', 'effects']), order)
    expect(read).toMatchObject({ id: won ? 'fight' : 'move', waits: true })
    expect(!defeatLesson('1-1', order)).toBe(won)
    expect(holdsBattle('1-1', order)).toBe(!won)
    if (won) return

    // The hand and the words must agree.
    const [from, onto] = step?.drag ?? ['', '']
    expect(step?.text).toContain(
      `**${getUnit(from).name}をドラッグで\n${getUnit(onto).name}に重ねて\n順番を入れ替えよう！**`
    )
    const next = reorder(order, order.indexOf(from), { index: order.indexOf(onto), kind: 'swap' })
    expect(fight(first, next).won).toBe(true)
  })

  it('talks on 1-1 about the faces under the cards once the warrior and the enemy both have one', () => {
    const wins = orders.filter((order) => fight(first, order).won)
    expect(wins.length).toBeGreaterThan(0)
    for (const order of wins) {
      const { ally, final } = battleTimeline(first.battle, order).rounds[0][order.length - 1]
      expect(ally.unit.id).toBe('warrior')
      expect(ally.helpers).toMatchObject([{ giver: { id: 'priest' }, kind: 'buff', idle: false }])
      expect(final?.helpers).toMatchObject([{ giver: { id: 'wizard' }, kind: 'debuff' }])
    }
  })

  it('moves the priest ahead of both attackers on 1-2, as every win does', () => {
    const boost = (order: string[]) => {
      const step = nextStep('1-2', new Set(['charge', 'unit']), order)
      return step?.id === 'boost' ? step : undefined
    }
    expect(boost(second.first)).toMatchObject({
      text: '僧侶もこの位置だと、「戦神の恩寵」の意味がない。\n戦士と剣士より前に動かそう。',
      waits: true
    })
    expect(boost(['warrior', 'priest', 'mentor', 'swordsman'])?.text).toBe(
      '僧侶がこの位置だと、戦士に「戦神の恩寵」が効かない。\n戦士より前に動かそう。'
    )
    const wins: string[][] = []
    permutations(second.pool, (order) => {
      if (fight(second, order).won) wins.push([...order])
    })
    expect(wins.length).toBeGreaterThan(0)
    for (const order of wins) expect(boost(order)).toBeUndefined()
  })

  it('wins 1-2 for whoever charges the ally with the most damage, as the bubbles say', () => {
    expect(nextStep('1-2', new Set(), second.first)?.text).toContain(
      '一番ダメージを出せる味方の直前に動かそう。'
    )
    expect(nextStep('1-2', new Set(['charge']), second.first)?.id).toBe('unit')

    const alone = (id: string) => simulate(second.battle, [getUnit(id)]).dealt
    expect(alone('swordsman')).toBeGreaterThan(alone('warrior'))

    // The mentor goes right before the attacker, then the priest ahead of both.
    const follow = (attacker: string) => {
      const order = second.first.filter((id) => id !== 'mentor' && id !== 'priest')
      order.splice(order.indexOf(attacker), 0, 'mentor')
      return fight(second, ['priest', ...order]).won
    }
    expect(follow('swordsman')).toBe(true)
    expect(follow('warrior')).toBe(false)
  })

  it('takes the mentor right before either attacker for the move asked on 1-2', () => {
    expect(chargesAttack(second.first)).toBe(false)
    expect(chargesAttack(['warrior', 'mentor', 'swordsman', 'priest'])).toBe(true)
    expect(chargesAttack(['mentor', 'warrior', 'swordsman', 'priest'])).toBe(true)
    expect(chargesAttack(['mentor', 'priest', 'swordsman', 'warrior'])).toBe(false)
    expect(chargesAttack(['priest', 'warrior', 'swordsman', 'mentor'])).toBe(false)
    expect(chargesAttack(first.first)).toBe(false)
  })

  it('leaves the battle open to a loss from 1-2 on', () => {
    for (const { id, first } of stages.slice(1)) expect(holdsBattle(id, first)).toBe(false)
  })

  it('names only the spells that come too late', () => {
    expect(defeatLesson('1-1', ['warrior', 'priest', 'wizard'])).toBe(
      '戦士が先に攻撃したので、僧侶のバフ（強化）と魔法使いのデバフ（弱体化）が効かなかった。'
    )
    expect(defeatLesson('1-1', ['priest', 'warrior', 'wizard'])).toBe(
      '戦士が先に攻撃したので、魔法使いのデバフ（弱体化）が効かなかった。'
    )
    expect(defeatLesson('1-2', second.first)).toBeUndefined()
  })

  it('quotes the numbers of the battle', () => {
    const damage = (order: string[]) =>
      fight(first, order)
        .log.flatMap(({ events }) => events)
        .flatMap((event) => (event.type === 'hit' && event.team === FOE ? event.amount : []))
    const done = new Set<TutorialStep['id']>(['intro', 'goal', 'effects'])
    const text = nextStep('1-1', done, ['priest', 'wizard', 'warrior'])?.text
    expect(text).toContain(
      `${damage(first.first)}ダメージが${damage(['priest', 'wizard', 'warrior'])}になる`
    )

    const { battle } = third
    const [club] = battle.forms[0].acts
    const blow = club.ops[0]
    const power = blow.do === 'hit' && blow.power
    expect(nextStep('1-3', new Set(), third.first)?.text).toContain(
      `「${club.name}」は${power}ダメージ、味方のHPは${battle.hp}。`
    )
  })

  it('points at the shieldbearer on 1-3, whose barrier outlasts one blow but not two', () => {
    const [club] = third.battle.forms[0].acts
    const step = (...done: TutorialStep['id'][]) => nextStep('1-3', new Set(done), third.first)
    expect(step('enemy')).toMatchObject({ id: 'shield', waits: false })
    expect(step('enemy')?.text).toContain(`「${club.name}」を1回耐えられる`)
    expect(step('enemy', 'shield')?.id).toBe('foe')
    expect(step('shield')?.id).toBe('enemy')

    const blows = (order: string[]) =>
      fight(third, order)
        .log.flatMap(({ events }) => events)
        .flatMap((event) => (event.type === 'hit' && event.team === US ? event.hp : []))
    expect(blows(third.first)).toEqual([0])
    const [afterFirst, afterSecond] = blows(['shieldbearer', 'warrior', 'lancer', 'priest'])
    expect(afterFirst).toBeGreaterThan(0)
    expect(afterSecond).toBe(0)
  })

  it('tells on 1-5 when poison and venom hurt, and how their numbers change', () => {
    const stage = stages[4]
    expect(nextStep(stage.id, new Set(), stage.first)).toMatchObject({
      id: 'poison',
      text: '毒と猛毒は、次のターンから\n**毎ターンダメージ！**\n毒は1ずつ減り、\n猛毒は1ずつ増える。',
      waits: false
    })
    expect(nextStep(stage.id, new Set(['poison']), stage.first)).toBeUndefined()

    // Nobody after the caster changes the numbers.
    const hurts = (caster: string) =>
      fight(stage, [caster, 'warrior', 'priest', 'monk']).log.map(({ events }) =>
        events.flatMap((event) => (event.type === 'hurt' && event.team === FOE ? event.amount : []))
      )
    expect(hurts('poisoner')).toEqual([[], [8], [7], [6]])
    expect(hurts('snaker')).toEqual([[], [3], [4], [5]])
  })
})
