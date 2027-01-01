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
      '1-1': [72, 592],
      '1-2': [80, 588],
      '1-3': [32, 32],
      '1-4': [68, 516],
      '1-5': [72, 464],
      '1-6': [60, 188],
      '1-7': [68, 284],
      '1-8': [72, 284],
      '1-9': [44, 1328]
    }
  },
  {
    from: 2,
    to: 18,
    foes: {
      '2-1': [68, 404],
      '2-2': [260, 4032],
      '2-4': [176, 1412],
      '2-5': [64, 588],
      '2-6': [184, 2112],
      '2-7': [64, 1068],
      '2-8': [88, 468],
      '2-9': [96, 668],
      '2-10': [108, 1100],
      '2-11': [96, 528],
      '2-12': [116, 844]
    }
  },
  {
    from: 10,
    to: 28,
    foes: {
      '3-1': [436, 1860],
      '3-2': [912, 7432],
      '3-3': [684, 9172],
      '3-4': [244, 924],
      '3-7': [1812, 16716],
      '3-11': [344, 1412]
    }
  },
  {
    from: 13,
    to: 28,
    foes: {
      '2-3': [840, 9176],
      '3-5': [404, 1788],
      '3-6': [120, 272],
      '3-8': [144, 524],
      '3-9': [712, 7480],
      '3-10': [624, 6944],
      '3-12': [296, 1528]
    }
  },
  {
    from: 20,
    to: 28,
    foes: {
      '4-1': [2196, 7848],
      '4-2': [112, 204],
      '4-3': [964, 2044],
      '4-4': [1300, 2816],
      '4-5': [748, 1764],
      '4-6': [432, 720],
      '4-7': [2020, 5200],
      '4-8': [820, 2136],
      '4-9': [472, 1204],
      '4-10': [1268, 2928],
      '4-11': [4220, 17384],
      '4-12': [488, 1024],
      '4-13': [1312, 5120],
      '4-14': [2052, 6044],
      '4-15': [284, 692],
      '4-16': [240, 512]
    }
  }
]

/** The bosses, with their HP at the end of the first act and of the last. Those who do not turn up as
 * one may still be met on the way through the last act, with less of it. */
export const bosses: Record<string, [number, number]> = {
  '4-1': [1464, 19904],
  '4-2': [112, 524],
  '4-3': [676, 3296],
  '4-4': [660, 5156],
  '4-5': [952, 7520],
  '4-6': [324, 1800],
  '4-7': [1276, 13852],
  '4-8': [488, 5180],
  '4-9': [424, 3968],
  '4-10': [644, 5856],
  '4-11': [1492, 37440],
  '4-12': [260, 2012],
  '4-13': [660, 21784],
  '4-14': [608, 11140],
  '4-15': [128, 1432],
  '4-16': [128, 1076]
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
