import {
  attacks,
  type Battle,
  type EnemyAct,
  type Op,
  type Result,
  type StatusAmounts,
  simulate
} from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { type Stage, stages } from './stages.ts'
import { getUnit, hit, type Role, roles, units } from './units.ts'

// 出撃: ten battles in a row. Five of twelve set out, one more joins after each battle, and no more
// than eight act at a time. Wounds stay from one battle to the next. An enemy still standing once
// everyone has acted strikes hard. Then the battle waits for the order of the next round, so that a
// plan can follow what has become of the last one. There is no last round, but in each of them the
// attacks of the enemy land once more than in the one before. A loss costs a light. The party
// recovers, and one more ally joins before the same enemy is fought again.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries from the start.

export const BATTLES = 10
/** How many of the party act in one round. */
export const LINE = 8
const LIGHTS = 3
const RELIC_EVERY = 3
/** The strike that ends a round. It lands once more each time, as every attack does. */
const TOLL = 20
export const FOUNDERS = 5
const PER_ROLE = 2
/** How many ask to set out. */
export const ASPIRANTS = PER_ROLE * Object.keys(roles).length

/** Something the party carries from then on. */
export type Relic = {
  id: string
  name: string
  /** In effect when a battle begins. */
  start?: StatusAmounts
  hp?: number
  lights?: number
}

// Most of them ask for another order rather than only adding damage: a first turn worth more is
// a reason to put someone else first.
export const relics: Relic[] = [
  { id: 'ring', name: '狼殺しの指輪', start: { strength: 2 } },
  { id: 'banner', name: '騎士団の旗', start: { might: 4 } },
  { id: 'candle', name: '賢者の燭台', start: { arcana: 5 } },
  { id: 'sheath', name: '処刑人の鞘', start: { crit: 1 } },
  { id: 'clock', name: '急ぎすぎる時計', start: { haste: 1 } },
  { id: 'gate', name: '城門のかけら', start: { barrier: 15 } },
  { id: 'nail', name: '空の棺の釘', start: { endure: 1 } },
  { id: 'seed', name: '千年樹の種', start: { regen: 10 } },
  { id: 'cup', name: '王の銀杯', hp: 30 },
  { id: 'lamp', name: '鐘守の灯', lights: 1 }
]

type Pack = {
  /** The battles its enemies can turn up in, counted from 0. */
  from: number
  to: number
  /** By stage: the HP over all forms in the first and the last of those battles. */
  foes: Record<string, [number, number]>
}

/** Every enemy of the stages but the very last. The HP is the same for every party: if it followed
 * the party, choosing well would mean nothing. Some parties cannot beat what they meet, and that
 * is part of the mode: a loss brings someone new. Only the first battle is kept gentle. */
export const packs: Pack[] = [
  {
    from: 0,
    to: 2,
    foes: {
      '1-1': [44, 96],
      '1-2': [44, 96],
      '1-3': [20, 32],
      '1-4': [44, 96],
      '1-5': [44, 96],
      '1-6': [36, 92],
      '1-7': [28, 64],
      '1-8': [32, 60],
      '1-9': [44, 136]
    }
  },
  {
    from: 1,
    to: 8,
    foes: {
      '2-1': [28, 284],
      '2-2': [80, 508],
      '2-4': [72, 448],
      '2-5': [48, 488],
      '2-6': [56, 432],
      '2-7': [60, 632],
      '2-8': [48, 404],
      '2-9': [52, 524],
      '2-10': [44, 416],
      '2-11': [44, 488],
      '2-12': [60, 480]
    }
  },
  {
    from: 3,
    to: 8,
    foes: {
      '3-1': [116, 416],
      '3-2': [164, 460],
      '3-3': [100, 356],
      '3-4': [96, 316],
      '3-7': [236, 548],
      '3-11': [112, 524]
    }
  },
  {
    from: 5,
    to: 8,
    foes: {
      '2-3': [212, 392],
      '3-5': [188, 284],
      '3-6': [168, 420],
      '3-8': [136, 240],
      '3-9': [152, 324],
      '3-10': [232, 432],
      '3-12': [84, 240]
    }
  },
  {
    from: 9,
    to: 9,
    foes: {
      '4-1': [512, 512],
      '4-2': [236, 236],
      '4-3': [360, 360],
      '4-4': [452, 452],
      '4-5': [364, 364],
      '4-6': [368, 368],
      '4-7': [412, 412],
      '4-8': [440, 440],
      '4-9': [280, 280],
      '4-10': [352, 352],
      '4-11': [312, 312],
      '4-12': [516, 516],
      '4-13': [308, 308],
      '4-14': [396, 396],
      '4-15': [412, 412],
      '4-16': [204, 204]
    }
  }
]

/** Everything else about a run follows from these, so a reload never rolls again. */
export type Trek = {
  seed: number
  won: number
  /** Losses the party can still take. Below zero the run is over. */
  lights: number
  /** In the order they joined. */
  party: string[]
  /** HP lost so far. As a loss it stays right when the most HP grows. */
  hurt: number
  /** Who acts, in turn. */
  order: string[]
  /** The orders of the rounds already fought against the enemy ahead. */
  past: string[][]
  relics: string[]
}

export function newTrek(seed: number): Trek {
  return { seed, won: 0, lights: LIGHTS, party: [], hurt: 0, order: [], past: [], relics: [] }
}

export type TrekStep = 'muster' | 'recruit' | 'relic' | 'fight' | 'cleared' | 'lost'

export function trekStep(trek: Trek): TrekStep {
  const { won, lights, party, relics } = trek
  if (lights < 0) return 'lost'
  if (won >= BATTLES) return 'cleared'
  if (!party.length) return 'muster'
  if (relics.length < Math.floor(won / RELIC_EVERY)) return 'relic'
  if (party.length < due(trek)) return 'recruit'
  return 'fight'
}

/** How many the party counts in the battle ahead: one more for every battle so far, lost ones too.
 * Without a new face the same party might have no way past the same enemy. */
function due({ won, lights, relics }: Trek) {
  const lit = LIGHTS + relicsFrom(relics).reduce((sum, { lights = 0 }) => sum + lights, 0)
  return FOUNDERS + won + lit - lights
}

/** Each kind of choice draws from its own numbers. */
const draw = (seed: number, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

/** Two of each role, so that any plan can be made up from them. Whoever wields a weapon strikes, so
 * there is always someone who can. */
export function aspirants({ seed }: Trek) {
  const random = draw(seed, 0, 0)
  return (Object.keys(roles) as Role[]).flatMap((role) => {
    const fit = units.filter((unit) => unit.role === role)
    return shuffled(fit, PER_ROLE, random).map(({ id }) => id)
  })
}

/** They act in the order they were chosen until told otherwise. */
export const muster = (trek: Trek, ids: string[]): Trek => ({ ...trek, party: ids, order: ids })

/** Five strangers with five different roles, so that there is always more than one way to grow. */
export function recruits(trek: Trek) {
  const random = draw(trek.seed, 1, trek.party.length)
  return shuffled(Object.keys(roles) as Role[], 5, random).flatMap((role) => {
    const strangers = units.filter((unit) => unit.role === role && !trek.party.includes(unit.id))
    return shuffled(strangers, 1, random).map(({ id }) => id)
  })
}

export function recruit(trek: Trek, id: string): Trek {
  const order = trek.order.length < LINE ? [...trek.order, id] : trek.order
  return { ...trek, party: [...trek.party, id], order }
}

export function relicOffers(trek: Trek) {
  const others = relics.filter(({ id }) => !trek.relics.includes(id))
  return shuffled(others, 3, draw(trek.seed, 2, trek.relics.length))
}

export function takeRelic(trek: Trek, { id, lights = 0 }: Relic): Trek {
  return { ...trek, relics: [...trek.relics, id], lights: trek.lights + lights }
}

const relicsFrom = (ids: string[]) => relics.filter(({ id }) => ids.includes(id))
export const relicsOf = (trek: Trek) => relicsFrom(trek.relics)

export const maxHp = (trek: Trek) =>
  partyHp(trek.won) + relicsOf(trek).reduce((sum, { hp = 0 }) => sum + hp, 0)

/** A round is over and the enemy still stands. */
export const hold = (trek: Trek): Trek => ({ ...trek, past: [...trek.past, trek.order] })

export function settle(trek: Trek, { won, hp }: Pick<Result, 'won' | 'hp'>): Trek {
  return won
    ? { ...trek, won: trek.won + 1, hurt: maxHp(trek) - hp, past: [] }
    : { ...trek, lights: trek.lights - 1, hurt: 0, past: [] }
}

/** Who waits in each battle up to this one. No one turns up twice. */
function foesUntil({ seed, won }: Trek) {
  const met: string[] = []
  for (let battle = 0; battle <= won; battle++) {
    const here = packs.filter(({ from, to }) => from <= battle && battle <= to)
    const fresh = here.flatMap(({ foes }) => Object.keys(foes)).filter((id) => !met.includes(id))
    met.push(...shuffled(fresh, 1, draw(seed, 3, battle)))
  }
  return met
}

function foeHp(id: string, battle: number) {
  const pack = packs.find(({ foes }) => id in foes)
  if (!pack) throw new Error(`No enemy from ${id}`)
  const [first, last] = pack.foes[id]
  const way = (battle - pack.from) / Math.max(1, pack.to - pack.from)
  // A party multiplies its damage as it grows, so the HP between the two grows by a factor too.
  return Math.round(first * (last / first) ** way)
}

const partyHp = (battle: number) => 60 + 4 * battle

/** Some enemies only wait for the end of the round. Here everyone has a blow of its own. */
const charge: EnemyAct = { name: '体当たり', wait: 3, magic: false, ops: [hit(12)] }
const armed = (acts: EnemyAct[]) =>
  acts.some(({ ops }) => attacks(ops)) ? acts : [...acts, charge]

/** The same blows against a party with other HP. */
const weigh = (ops: Op[], by: number) =>
  ops.map((op) => (op.do === 'hit' ? { ...op, power: Math.max(1, Math.round(op.power * by)) } : op))

/** The enemy of a stage as it stands in a battle of the trek. */
export function borrowedFoe(
  id: string,
  battle: number,
  total = foeHp(id, battle)
): Pick<Stage, 'chapter'> & Pick<Battle, 'forms'> {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(`Unknown stage: ${id}`)
  const { forms, hp } = stage.battle
  const whole = forms.reduce((sum, form) => sum + form.hp, 0)
  const by = partyHp(battle) / hp
  return {
    chapter: stage.chapter,
    forms: forms.map((form) => ({
      ...form,
      hp: Math.max(1, Math.round((form.hp * total) / whole)),
      acts: armed(form.acts).map((act) => ({ ...act, ops: weigh(act.ops, by) }))
    }))
  }
}

/** The battle ahead, already visible while choosing who joins. */
export function trekStage(trek: Trek): Stage {
  const { chapter, forms } = borrowedFoe(foesUntil(trek)[trek.won], trek.won)
  const carried = relicsOf(trek)
  return {
    id: `${trek.won + 1}/${BATTLES}`,
    chapter,
    name: forms[0].name,
    hint: '',
    pool: trek.party,
    pick: Math.min(LINE, trek.party.length),
    first: trek.order,
    battle: {
      hp: maxHp(trek),
      hurt: trek.hurt,
      rounds: Infinity,
      toll: TOLL,
      forms,
      start: Object.assign({}, ...carried.map(({ start }) => start))
    },
    best: 0
  }
}

// Kept apart from the record of the stages, whose format must outlive this mode.
const KEY = 'buff-de-buff-trek'

const strings = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((item) => typeof item === 'string'))] : []

/** The rules may have changed since the rounds were fought. If they no longer lead to where the
 * battle paused, it begins again. */
function stillFighting(trek: Trek, past: string[][]) {
  if (trekStep(trek) !== 'fight' || past.some(({ length }) => !length || length > LINE))
    return false
  const lines = past.map((line) => line.map(getUnit))
  const last = lines.pop()
  return !!last && simulate(trekStage(trek).battle, last, false, lines).end === 'paused'
}

/** A run that can still go on. Anything else starts over. */
export function readTrek(): Trek | undefined {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const known = new Set(units.map((unit) => unit.id))
    const { seed, won, lights } = stored
    const party = strings(stored.party).filter((id) => known.has(id))
    const carried = strings(stored.relics).filter((id) => relics.some((relic) => relic.id === id))
    const inParty = (value: unknown) => strings(value).filter((id) => party.includes(id))
    const order = inParty(stored.order)
    if (![seed, won, lights].every(Number.isSafeInteger) || won < 0) return
    if (carried.length > won / RELIC_EVERY) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    // Runs from before wounds were kept go on unhurt.
    const { hurt = 0 } = stored
    const trek = { seed, won, lights, party, hurt, order: line, past: [], relics: carried }
    if (!Number.isSafeInteger(hurt) || hurt < 0 || hurt >= maxHp(trek)) return
    // Nobody has been chosen yet, or this run is from when three set out. Those are up to two short
    // and choose more than once.
    const missing = due(trek) - party.length
    if (party.length ? missing < 0 || missing > 2 : missing !== FOUNDERS) return
    if (['cleared', 'lost'].includes(trekStep(trek))) return
    const past = Array.isArray(stored.past) ? stored.past.map(inParty) : []
    return stillFighting(trek, past) ? { ...trek, past } : trek
  } catch {
    return
  }
}

export function writeTrek(trek: Trek) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trek))
  } catch {
    // As with the stages, the run only fails to outlive the page.
  }
}
