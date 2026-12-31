import {
  attacks,
  type Battle,
  type Element,
  type EnemyAct,
  type EnemyForm,
  type Op
} from './engine.ts'
import { stages } from './stages.ts'
import { hit } from './units.ts'

// Who waits on the map of a 出撃, and how strong. All of them are borrowed from the stages.

type Pack = {
  /** The rows of the map its enemies can turn up in, counted from 0. */
  from: number
  to: number
  /** By stage: the HP over all forms in the first and the last of those rows. */
  foes: Record<string, [number, number]>
}

/** Every enemy of the stages but the very last. The HP is the same for every party: if it followed
 * the party, choosing well would mean nothing. Some parties cannot beat what they meet, and that
 * is part of the mode. */
export const packs: Pack[] = [
  {
    from: 0,
    to: 8,
    foes: {
      '1-1': [60, 320],
      '1-2': [64, 360],
      '1-3': [20, 72],
      '1-4': [60, 344],
      '1-5': [68, 344],
      '1-6': [48, 188],
      '1-7': [60, 328],
      '1-8': [56, 296],
      '1-9': [52, 332]
    }
  },
  {
    from: 2,
    to: 18,
    foes: {
      '2-1': [68, 320],
      '2-2': [144, 1288],
      '2-4': [112, 756],
      '2-5': [60, 368],
      '2-6': [120, 960],
      '2-7': [52, 588],
      '2-8': [84, 348],
      '2-9': [80, 420],
      '2-10': [76, 488],
      '2-11': [92, 500],
      '2-12': [100, 808]
    }
  },
  {
    from: 10,
    to: 28,
    foes: {
      '3-1': [388, 2232],
      '3-2': [484, 3488],
      '3-3': [388, 2776],
      '3-4': [312, 1476],
      '3-7': [520, 3432],
      '3-11': [340, 1752]
    }
  },
  {
    from: 13,
    to: 28,
    foes: {
      '2-3': [328, 1532],
      '3-5': [304, 1268],
      '3-6': [136, 496],
      '3-8': [200, 680],
      '3-9': [360, 1704],
      '3-10': [600, 2368],
      '3-12': [272, 1564]
    }
  },
  {
    from: 20,
    to: 28,
    foes: {
      '4-1': [1000, 2776],
      '4-2': [152, 236],
      '4-3': [764, 1544],
      '4-4': [844, 2356],
      '4-5': [704, 1928],
      '4-6': [560, 1036],
      '4-7': [1000, 1988],
      '4-8': [704, 1880],
      '4-9': [340, 912],
      '4-10': [868, 2460],
      '4-11': [940, 2620],
      '4-12': [436, 792],
      '4-13': [704, 1608],
      '4-14': [976, 2520],
      '4-15': [308, 896],
      '4-16': [264, 776]
    }
  }
]

/** The bosses, with their HP at the end of the first act and of the last. Those who do not turn up as
 * one may still be met on the way through the last act, with less of it. */
export const bosses: Record<string, [number, number]> = {
  '4-1': [592, 5244],
  '4-2': [200, 712],
  '4-3': [452, 2972],
  '4-4': [528, 4272],
  '4-5': [584, 3792],
  '4-6': [376, 1872],
  '4-7': [432, 3752],
  '4-8': [428, 4428],
  '4-9': [216, 2700],
  '4-10': [472, 3704],
  '4-11': [412, 6220],
  '4-12': [284, 1856],
  '4-13': [316, 3680],
  '4-14': [408, 4816],
  '4-15': [192, 1772],
  '4-16': [208, 1648]
}
/** The rows they can hold. */
export const BOSS_ROWS = [9, 29] as const

/** Every enemy fears one element, which the map tells before the way is chosen: whoever has allies of
 * an element has a reason to go one way. All its forms share it, and it is the one that hurts it on
 * the stages, if any does there. */
const fears: Record<Element, string> = {
  fire: '1-2 1-5 2-10 2-12 3-3 3-5 3-10 4-3 4-5 4-13',
  ice: '1-8 1-9 2-6 2-11 3-2 3-8 3-12 4-4 4-6 4-9 4-11',
  bolt: '1-1 1-4 2-1 2-2 3-1 3-7 3-9 4-1 4-10 4-14',
  holy: '1-3 2-3 2-7 2-8 2-9 3-11 4-2 4-7 4-8',
  dark: '1-6 1-7 2-4 2-5 3-4 3-6 4-12 4-15 4-16'
}
const weaknesses = new Map(
  (Object.keys(fears) as Element[]).flatMap((element) =>
    fears[element].split(' ').map((id) => [id, element] as const)
  )
)

export function weaknessOf(id: string) {
  const weakness = weaknesses.get(id)
  if (!weakness) throw new Error(`No weakness for ${id}`)
  return weakness
}

/** A party multiplies its damage as it grows, so the HP between the two grows by a factor too. */
const between = ([first, last]: [number, number], from: number, to: number, row: number) =>
  Math.round(first * (last / first) ** ((row - from) / Math.max(1, to - from)))

export type Rank = 'fight' | 'elite' | 'boss'
/** Some of those on the way are much stronger than the others of their row, for a better prize. Most of
 * it is HP: with harder blows, a party in full health could fall before it has had a second round. */
const ELITE = { hp: 2.5, might: 1.25 }

function hpOf(id: string, row: number, rank: Rank) {
  if (rank === 'boss') return between(bosses[id], ...BOSS_ROWS, row)
  const pack = packs.find(({ foes }) => id in foes)
  if (!pack) throw new Error(`No enemy from ${id}`)
  const hp = between(pack.foes[id], pack.from, pack.to, row)
  return rank === 'elite' ? Math.round(hp * ELITE.hp) : hp
}

/** What the blows of the enemies are weighed against. Much lower, and a defence that takes a little
 * off every blow would take all of it. */
export const might = (row: number) => 20 + 1.2 * row

/** The enemy never waits long. Its blows are light against the HP of the party, so that no single
 * one of them decides a run, and there are many of them, so that none of the battles is free. */
const HURRY = 1

/** Some enemies only wait for the end of the round. Here everyone has a blow of its own. */
const charge: EnemyAct = { name: '体当たり', wait: 3, magic: false, ops: [hit(12)] }
const armed = (acts: EnemyAct[]) =>
  acts.some(({ ops }) => attacks(ops)) ? acts : [...acts, charge]

/** The same blows against other HP. */
const weigh = (ops: Op[], by: number) =>
  ops.map((op) => (op.do === 'hit' ? { ...op, power: Math.max(1, Math.round(op.power * by)) } : op))

export type Borrowed = Pick<Battle, 'forms'>

/** The enemy of a stage as it stands in a row of the map. */
export function borrowedFoe(
  id: string,
  row: number,
  rank: Rank = 'fight',
  total = hpOf(id, row, rank)
): Borrowed {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(`Unknown stage: ${id}`)
  const { forms, hp } = stage.battle
  const weak = [weaknessOf(id)]
  const whole = forms.reduce((sum, form) => sum + form.hp, 0)
  const by = ((rank === 'elite' ? ELITE.might : 1) * might(row)) / hp
  return {
    forms: forms.map(
      (form): EnemyForm => ({
        ...form,
        weak,
        hp: Math.max(1, Math.round((form.hp * total) / whole)),
        acts: armed(form.acts).map((act) => ({
          ...act,
          wait: Math.max(1, act.wait - HURRY),
          ops: weigh(act.ops, by)
        }))
      })
    )
  }
}
