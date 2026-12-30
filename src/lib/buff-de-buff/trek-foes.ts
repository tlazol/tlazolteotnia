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
      '1-1': [56, 304],
      '1-2': [60, 344],
      '1-3': [20, 68],
      '1-4': [56, 328],
      '1-5': [64, 328],
      '1-6': [44, 180],
      '1-7': [56, 312],
      '1-8': [52, 280],
      '1-9': [48, 316]
    }
  },
  {
    from: 2,
    to: 18,
    foes: {
      '2-1': [64, 304],
      '2-2': [136, 1228],
      '2-4': [108, 720],
      '2-5': [56, 352],
      '2-6': [116, 916],
      '2-7': [48, 560],
      '2-8': [80, 332],
      '2-9': [76, 400],
      '2-10': [72, 464],
      '2-11': [88, 476],
      '2-12': [96, 768]
    }
  },
  {
    from: 10,
    to: 28,
    foes: {
      '3-1': [368, 2124],
      '3-2': [460, 3320],
      '3-3': [368, 2644],
      '3-4': [296, 1404],
      '3-7': [496, 3268],
      '3-11': [324, 1668]
    }
  },
  {
    from: 13,
    to: 28,
    foes: {
      '2-3': [312, 1460],
      '3-5': [288, 1208],
      '3-6': [128, 472],
      '3-8': [192, 648],
      '3-9': [344, 1624],
      '3-10': [572, 2256],
      '3-12': [260, 1488]
    }
  },
  {
    from: 20,
    to: 28,
    foes: {
      '4-1': [952, 2644],
      '4-2': [144, 224],
      '4-3': [728, 1472],
      '4-4': [804, 2244],
      '4-5': [672, 1836],
      '4-6': [532, 988],
      '4-7': [952, 1892],
      '4-8': [672, 1792],
      '4-9': [324, 868],
      '4-10': [828, 2344],
      '4-11': [896, 2496],
      '4-12': [416, 756],
      '4-13': [672, 1532],
      '4-14': [928, 2400],
      '4-15': [292, 852],
      '4-16': [252, 740]
    }
  }
]

/** The bosses, with their HP at the end of the first act and of the last. Those who do not turn up as
 * one may still be met on the way through the last act, with less of it. */
export const bosses: Record<string, [number, number]> = {
  '4-1': [564, 4996],
  '4-2': [192, 680],
  '4-3': [432, 2832],
  '4-4': [504, 4068],
  '4-5': [556, 3612],
  '4-6': [360, 1784],
  '4-7': [412, 3572],
  '4-8': [408, 4216],
  '4-9': [204, 2572],
  '4-10': [448, 3528],
  '4-11': [392, 5924],
  '4-12': [272, 1768],
  '4-13': [300, 3504],
  '4-14': [388, 4588],
  '4-15': [184, 1688],
  '4-16': [200, 1568]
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
