import {
  attacks,
  type Battle,
  type EnemyAct,
  type EnemyForm,
  type Nature,
  natures,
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
      '1-1': [68, 476],
      '1-2': [72, 484],
      '1-3': [32, 52],
      '1-4': [64, 456],
      '1-5': [68, 444],
      '1-6': [56, 224],
      '1-7': [64, 300],
      '1-8': [68, 316],
      '1-9': [40, 640]
    }
  },
  {
    from: 2,
    to: 18,
    foes: {
      '2-1': [80, 464],
      '2-2': [192, 2392],
      '2-4': [136, 880],
      '2-5': [64, 572],
      '2-6': [164, 1584],
      '2-7': [64, 920],
      '2-8': [88, 540],
      '2-9': [96, 620],
      '2-10': [96, 976],
      '2-11': [100, 580],
      '2-12': [104, 756]
    }
  },
  {
    from: 10,
    to: 28,
    foes: {
      '3-1': [508, 2504],
      '3-2': [692, 5344],
      '3-3': [544, 6504],
      '3-4': [316, 1548],
      '3-7': [1080, 8552],
      '3-11': [384, 2120]
    }
  },
  {
    from: 13,
    to: 28,
    foes: {
      '2-3': [520, 4760],
      '3-5': [420, 1816],
      '3-6': [156, 432],
      '3-8': [212, 804],
      '3-9': [488, 4092],
      '3-10': [672, 4996],
      '3-12': [348, 1980]
    }
  },
  {
    from: 20,
    to: 28,
    foes: {
      '4-1': [1968, 5908],
      '4-2': [132, 276],
      '4-3': [924, 1800],
      '4-4': [1212, 2736],
      '4-5': [980, 2448],
      '4-6': [428, 736],
      '4-7': [1520, 3880],
      '4-8': [976, 2480],
      '4-9': [532, 1324],
      '4-10': [1260, 2924],
      '4-11': [2836, 8464],
      '4-12': [500, 1172],
      '4-13': [1216, 4220],
      '4-14': [1376, 4008],
      '4-15': [320, 824],
      '4-16': [304, 704]
    }
  }
]

/** The bosses, with their HP at the end of the first act and of the last. Those who do not turn up as
 * one may still be met on the way through the last act, with less of it. */
export const bosses: Record<string, [number, number]> = {
  '4-1': [1132, 13852],
  '4-2': [128, 644],
  '4-3': [616, 3348],
  '4-4': [660, 4960],
  '4-5': [828, 7328],
  '4-6': [336, 1664],
  '4-7': [880, 9200],
  '4-8': [564, 6432],
  '4-9': [332, 3780],
  '4-10': [576, 5816],
  '4-11': [928, 18952],
  '4-12': [324, 2508],
  '4-13': [580, 12488],
  '4-14': [520, 8476],
  '4-15': [148, 1848],
  '4-16': [164, 1332]
}
/** The rows they can hold. */
export const BOSS_ROWS = [9, 29] as const

/** Every enemy is weak to one nature, which the map tells before the way is chosen: whoever strikes
 * with it has a reason to go one way. All its forms share it, and it is the one that hurts it on the
 * stages, if just one does there. Each of the packs has about as many of every nature, and the next
 * boss is as likely to fear one as another. */
const fears: Record<Nature, string> = {
  physical: '1-2 1-8 1-9 2-1 2-4 2-10 3-2 3-3 3-6 3-9 3-12 4-6 4-9 4-10 4-12 4-14 4-16',
  magic: '1-1 1-4 1-5 2-2 2-6 2-7 2-11 3-1 3-5 3-7 3-8 4-1 4-4 4-5 4-11 4-13',
  mind: '1-3 1-6 1-7 2-3 2-5 2-8 2-9 2-12 3-4 3-10 3-11 4-2 4-3 4-7 4-8 4-15'
}
const weaknesses = new Map(
  natures.flatMap((nature) => fears[nature].split(' ').map((id) => [id, nature] as const))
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
const charge: EnemyAct = { name: '体当たり', wait: 3, spell: false, ops: [hit(12)] }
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
