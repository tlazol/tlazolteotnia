import { attacks, type Battle, type Op, type StatusAmounts } from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { type Stage, stages } from './stages.ts'
import { type Role, units } from './units.ts'

// 遠征: ten battles in a row. The party grows by one ally before each, and a loss costs a light.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries from the start.

export const BATTLES = 10
/** How many of the party act in one battle. */
const LINE = 10
const LIGHTS = 3
const RELIC_EVERY = 3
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
  { id: 'cup', name: '王の銀杯', hp: 20 },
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
 * is part of the mode. Only the first battle, before there was much to choose, is kept gentle. */
export const packs: Pack[] = [
  {
    from: 0,
    to: 2,
    foes: {
      '1-1': [20, 68],
      '1-2': [20, 68],
      '1-3': [16, 24],
      '1-4': [20, 68],
      '1-5': [20, 68],
      '1-6': [20, 52],
      '1-7': [24, 68],
      '1-8': [24, 68],
      '1-9': [12, 44]
    }
  },
  {
    from: 1,
    to: 8,
    foes: {
      '2-1': [40, 140],
      '2-2': [44, 208],
      '2-4': [40, 176],
      '2-5': [28, 160],
      '2-6': [44, 192],
      '2-7': [24, 164],
      '2-8': [28, 124],
      '2-9': [32, 156],
      '2-10': [32, 136],
      '2-11': [28, 144],
      '2-12': [40, 136]
    }
  },
  {
    from: 3,
    to: 8,
    foes: {
      '3-1': [92, 176],
      '3-2': [96, 184],
      '3-3': [68, 144],
      '3-4': [88, 168],
      '3-7': [96, 204],
      '3-11': [88, 168]
    }
  },
  {
    from: 5,
    to: 8,
    foes: {
      '2-3': [44, 92],
      '3-5': [84, 120],
      '3-6': [64, 108],
      '3-8': [80, 112],
      '3-9': [56, 88],
      '3-10': [64, 112],
      '3-12': [64, 100]
    }
  },
  {
    from: 9,
    to: 9,
    foes: {
      '4-1': [220, 220],
      '4-2': [76, 76],
      '4-3': [136, 136],
      '4-4': [152, 152],
      '4-5': [108, 108],
      '4-6': [152, 152],
      '4-7': [112, 112],
      '4-8': [212, 212],
      '4-9': [92, 92],
      '4-10': [136, 136],
      '4-11': [108, 108],
      '4-12': [124, 124],
      '4-13': [144, 144],
      '4-14': [140, 140],
      '4-15': [124, 124],
      '4-16': [72, 72]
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
  /** Who acts, in turn. */
  order: string[]
  relics: string[]
}

export function newTrek(seed: number): Trek {
  const party = founders(seed)
  return { seed, won: 0, lights: LIGHTS, party, order: party, relics: [] }
}

export type TrekStep = 'recruit' | 'relic' | 'fight' | 'cleared' | 'lost'

export function trekStep({ won, lights, party, relics }: Trek): TrekStep {
  if (lights < 0) return 'lost'
  if (won >= BATTLES) return 'cleared'
  if (relics.length < Math.floor(won / RELIC_EVERY)) return 'relic'
  if (party.length < FOUNDERS + won + 1) return 'recruit'
  return 'fight'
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

export function recruits(trek: Trek) {
  const strangers = units.map((unit) => unit.id).filter((id) => !trek.party.includes(id))
  return shuffled(strangers, 5, draw(trek.seed, 1, trek.party.length))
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

export const relicsOf = (trek: Trek) => relics.filter(({ id }) => trek.relics.includes(id))

export function settle(trek: Trek, victory: boolean): Trek {
  return victory ? { ...trek, won: trek.won + 1 } : { ...trek, lights: trek.lights - 1 }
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
  return Math.round(first + (last - first) * way)
}

const partyHp = (battle: number) => 22 + 2 * (FOUNDERS + battle + 1)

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
      acts: form.acts.map((act) => ({ ...act, ops: weigh(act.ops, by) }))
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
      hp: partyHp(trek.won) + carried.reduce((sum, { hp = 0 }) => sum + hp, 0),
      rounds: 1,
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
    const missing = FOUNDERS + won - party.length
    if (![seed, won, lights].every(Number.isSafeInteger) || won < 0) return
    if (missing > 0 || missing < -1 || carried.length > won / RELIC_EVERY) return
    // Until there is a bench, everyone has to be in line.
    const benched = party.length > LINE
    const line = benched || order.length === party.length ? order.slice(0, LINE) : party
    const trek = { seed, won, lights, party, order: line, relics: carried }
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
