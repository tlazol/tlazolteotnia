import {
  attacks,
  type Battle,
  type EnemyAct,
  type Op,
  type Result,
  type StatusAmounts
} from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { type Stage, stages } from './stages.ts'
import { hit, type Role, roles, units } from './units.ts'

// 出撃: ten battles in a row. The party grows by one ally before each, and carries its wounds from
// one to the next. An enemy still standing once everyone has acted strikes hard and the order
// starts over, so a slow win costs HP instead of the battle. A loss costs a light. The party
// recovers, and one more ally joins before the same enemy is fought again.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries from the start.

export const BATTLES = 10
/** How many of the party act in one battle. */
const LINE = 10
const LIGHTS = 3
const RELIC_EVERY = 3
/** The strike that ends a round. It grows by as much each time, so no party can heal forever. */
const TOLL = 40
/** Only what stops every strike lasts this long. The last round ends as it does on the stages. */
const ROUNDS = 5
const FOUNDERS = 3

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
      '1-1': [32, 80],
      '1-2': [32, 80],
      '1-3': [20, 32],
      '1-4': [32, 80],
      '1-5': [32, 80],
      '1-6': [32, 68],
      '1-7': [28, 60],
      '1-8': [28, 56],
      '1-9': [20, 80]
    }
  },
  {
    from: 1,
    to: 8,
    foes: {
      '2-1': [24, 172],
      '2-2': [44, 632],
      '2-4': [44, 584],
      '2-5': [40, 640],
      '2-6': [40, 504],
      '2-7': [40, 964],
      '2-8': [40, 472],
      '2-9': [40, 700],
      '2-10': [40, 552],
      '2-11': [36, 464],
      '2-12': [48, 480]
    }
  },
  {
    from: 3,
    to: 8,
    foes: {
      '3-1': [84, 484],
      '3-2': [100, 652],
      '3-3': [76, 448],
      '3-4': [80, 240],
      '3-7': [160, 1012],
      '3-11': [108, 516]
    }
  },
  {
    from: 5,
    to: 8,
    foes: {
      '2-3': [172, 660],
      '3-5': [124, 244],
      '3-6': [96, 284],
      '3-8': [88, 176],
      '3-9': [112, 512],
      '3-10': [160, 596],
      '3-12': [76, 164]
    }
  },
  {
    from: 9,
    to: 9,
    foes: {
      '4-1': [1020, 1020],
      '4-2': [312, 312],
      '4-3': [660, 660],
      '4-4': [768, 768],
      '4-5': [332, 332],
      '4-6': [568, 568],
      '4-7': [568, 568],
      '4-8': [804, 804],
      '4-9': [292, 292],
      '4-10': [560, 560],
      '4-11': [536, 536],
      '4-12': [1020, 1020],
      '4-13': [364, 364],
      '4-14': [648, 648],
      '4-15': [724, 724],
      '4-16': [280, 280]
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
  relics: string[]
}

export function newTrek(seed: number): Trek {
  const party = founders(seed)
  return { seed, won: 0, lights: LIGHTS, party, hurt: 0, order: party, relics: [] }
}

export type TrekStep = 'recruit' | 'relic' | 'fight' | 'cleared' | 'lost'

export function trekStep(trek: Trek): TrekStep {
  const { won, lights, party, relics } = trek
  if (lights < 0) return 'lost'
  if (won >= BATTLES) return 'cleared'
  if (relics.length < Math.floor(won / RELIC_EVERY)) return 'relic'
  if (party.length <= before(trek)) return 'recruit'
  return 'fight'
}

/** The party without whoever joins for the battle ahead: one more for every battle so far, lost
 * ones too. Without a new face the same party might have no way past the same enemy. */
function before({ won, lights, relics }: Trek) {
  const lit = LIGHTS + relicsFrom(relics).reduce((sum, { lights = 0 }) => sum + lights, 0)
  return FOUNDERS + won + lit - lights
}

/** Each kind of choice draws from its own numbers. */
const draw = (seed: number, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

/** Someone who strikes, someone who strengthens and someone who hinders. Three of a kind could end
 * a run before anything was chosen. */
function founders(seed: number) {
  const parts: Role[][] = [['blade', 'spell'], ['boost'], ['trick']]
  return parts.map((part, i) => {
    const fit = units.filter(({ role, ops }) => part.includes(role) && (i > 0 || attacks(ops)))
    return shuffled(fit, 1, draw(seed, 0, i))[0].id
  })
}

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

export function settle(trek: Trek, { won, hp }: Pick<Result, 'won' | 'hp'>): Trek {
  return won
    ? { ...trek, won: trek.won + 1, hurt: maxHp(trek) - hp }
    : { ...trek, lights: trek.lights - 1, hurt: 0 }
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

const partyHp = (battle: number) => 44 + 4 * (FOUNDERS + battle + 1)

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
      rounds: ROUNDS,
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

/** A run that can still go on. Anything else starts over. */
export function readTrek(): Trek | undefined {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const known = new Set(units.map((unit) => unit.id))
    const { seed, won, lights } = stored
    const party = strings(stored.party).filter((id) => known.has(id))
    const carried = strings(stored.relics).filter((id) => relics.some((relic) => relic.id === id))
    const order = strings(stored.order).filter((id) => party.includes(id))
    if (![seed, won, lights].every(Number.isSafeInteger) || won < 0) return
    if (carried.length > won / RELIC_EVERY) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    // Runs from before wounds were kept go on unhurt.
    const { hurt = 0 } = stored
    const trek = { seed, won, lights, party, hurt, order: line, relics: carried }
    if (!Number.isSafeInteger(hurt) || hurt < 0 || hurt >= maxHp(trek)) return
    const joined = party.length - before(trek)
    if (joined < 0 || joined > 1) return
    return ['cleared', 'lost'].includes(trekStep(trek)) ? undefined : trek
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
