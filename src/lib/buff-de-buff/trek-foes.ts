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
  /** By stage: the HP over all forms in the first and the last of those rows, before `burden`. */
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
      '2-1': [72, 512],
      '2-2': [172, 2632],
      '2-4': [116, 968],
      '2-5': [58, 628],
      '2-6': [132, 1744],
      '2-7': [50, 1012],
      '2-8': [88, 592],
      '2-9': [88, 680],
      '2-10': [96, 1072],
      '2-11': [100, 640],
      '2-12': [96, 832]
    }
  },
  {
    from: 10,
    to: 28,
    foes: {
      '3-1': [560, 2756],
      '3-2': [760, 5880],
      '3-3': [600, 7156],
      '3-4': [348, 1704],
      '3-7': [1188, 9408],
      '3-11': [424, 2332]
    }
  },
  {
    from: 13,
    to: 28,
    foes: {
      '2-3': [572, 5236],
      '3-5': [464, 1996],
      '3-6': [172, 476],
      '3-8': [232, 884],
      '3-9': [536, 4500],
      '3-10': [740, 5496],
      '3-12': [384, 2176]
    }
  },
  {
    from: 20,
    to: 28,
    foes: {
      '4-1': [2164, 6500],
      '4-2': [144, 304],
      '4-3': [1016, 1980],
      '4-4': [1332, 2700],
      '4-5': [1080, 2692],
      '4-6': [472, 808],
      '4-7': [1672, 4268],
      '4-8': [1072, 2728],
      '4-9': [584, 1456],
      '4-10': [1384, 3216],
      '4-11': [3120, 9312],
      '4-12': [552, 1288],
      '4-13': [1336, 4640],
      '4-14': [1512, 4408],
      '4-15': [352, 640],
      '4-16': [336, 776]
    }
  }
]

/** The bosses, with their HP at the end of the first act and of the last, before `burden`. Those who do
 * not turn up as one may still be met on the way through the last act, with less of it. */
export const bosses: Record<string, [number, number]> = {
  '4-1': [1132, 15236],
  '4-2': [128, 708],
  '4-3': [616, 3684],
  '4-4': [660, 5456],
  '4-5': [828, 8060],
  '4-6': [336, 1832],
  '4-7': [880, 10120],
  '4-8': [564, 7076],
  '4-9': [332, 4160],
  '4-10': [576, 6396],
  '4-11': [928, 20848],
  '4-12': [324, 2760],
  '4-13': [580, 13736],
  '4-14': [520, 9324],
  '4-15': [148, 1480],
  '4-16': [164, 1464]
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

/** What the relics of a run add up to outgrows the HP above, and so do the flashes of insight. So there
 * is more of it from the second act on: little at first, and this many times as much for the last boss.
 * The way begins gently, and who stayed clear of the fights gets stuck. Insights come one by one all
 * along the way, so the HP grows nearly as evenly. With a steeper curve, hardly anyone would be hurt in
 * the second act. */
const BURDEN = 12
const CURVE = 1.3
export const burden = (row: number) => {
  const [first, last] = BOSS_ROWS
  return BURDEN ** ((Math.max(0, row - first) / (last - first)) ** CURVE)
}

export type Rank = 'fight' | 'elite' | 'boss'
/** Some of those on the way are much stronger than the others of their row, for a better prize. Most of
 * it is HP: with harder blows, a party in full health could fall before it has had a second round. */
const ELITE = { hp: 3, might: 1.25 }

function hpOf(id: string, row: number, rank: Rank) {
  if (rank === 'boss') return Math.round(burden(row) * between(bosses[id], ...BOSS_ROWS, row))
  const pack = packs.find(({ foes }) => id in foes)
  if (!pack) throw new Error(`No enemy from ${id}`)
  const hp = burden(row) * between(pack.foes[id], pack.from, pack.to, row)
  return Math.round(rank === 'elite' ? hp * ELITE.hp : hp)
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
