import type { Battle, StatusAmounts } from './engine.ts'
import { randomFrom, shuffled } from './random.ts'
import { type Stage, stages } from './stages.ts'
import { units } from './units.ts'

// 遠征: ten battles in a row. The party grows by one ally before each, and a loss costs a light.
// Skills never grow. Whatever a player learned about someone on the stages stays true here, so
// the party grows as a whole instead: in number, in HP and through what it carries from the start.

export const BATTLES = 10
/** How many of the party act in one battle. */
const LINE = 10
const LIGHTS = 3
const RELIC_EVERY = 3
const founders = ['warrior', 'priest', 'wizard']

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

/** The stages whose enemy can turn up in each battle, and its HP there over all forms. The HP is
 * the same for every party: if it followed the party, choosing well would mean nothing. Losing
 * gives no new ally, so an enemy out of reach ends the run. The first can be beaten whoever joins,
 * and the next two by all but the unluckiest. */
export const encounters: Record<string, number>[] = [
  { '1-1': 45, '1-3': 45, '1-5': 45 },
  { '1-7': 60, '1-8': 60, '1-9': 48 },
  { '1-6': 65, '2-2': 85, '2-6': 85 },
  { '2-1': 90, '2-7': 75, '3-1': 115 },
  { '2-4': 90, '2-10': 130, '3-2': 130 },
  { '2-8': 70, '2-9': 165, '2-12': 90 },
  { '2-11': 175, '3-7': 210, '3-10': 90 },
  { '3-3': 160, '3-5': 115, '3-11': 190 },
  { '3-4': 135, '3-8': 105, '3-12': 95 },
  { '4-4': 190 }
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
  return { seed, won: 0, lights: LIGHTS, party: founders, order: founders, relics: [] }
}

export type TrekStep = 'recruit' | 'relic' | 'fight' | 'cleared' | 'lost'

export function trekStep({ won, lights, party, relics }: Trek): TrekStep {
  if (lights < 0) return 'lost'
  if (won >= BATTLES) return 'cleared'
  if (relics.length < Math.floor(won / RELIC_EVERY)) return 'relic'
  if (party.length < founders.length + won + 1) return 'recruit'
  return 'fight'
}

/** Each kind of choice draws from its own numbers. */
const draw = ({ seed }: Trek, kind: number, count: number) =>
  randomFrom(seed ^ Math.imul(kind * 100 + count + 1, 0x9e3779b1))

export function recruits(trek: Trek) {
  const strangers = units.map((unit) => unit.id).filter((id) => !trek.party.includes(id))
  return shuffled(strangers, 5, draw(trek, 1, trek.party.length))
}

export function recruit(trek: Trek, id: string): Trek {
  const order = trek.order.length < LINE ? [...trek.order, id] : trek.order
  return { ...trek, party: [...trek.party, id], order }
}

export function relicOffers(trek: Trek) {
  const others = relics.filter(({ id }) => !trek.relics.includes(id))
  return shuffled(others, 3, draw(trek, 2, trek.relics.length))
}

export function takeRelic(trek: Trek, { id, lights = 0 }: Relic): Trek {
  return { ...trek, relics: [...trek.relics, id], lights: trek.lights + lights }
}

export const relicsOf = (trek: Trek) => relics.filter(({ id }) => trek.relics.includes(id))

export function settle(trek: Trek, victory: boolean): Trek {
  return victory ? { ...trek, won: trek.won + 1 } : { ...trek, lights: trek.lights - 1 }
}

/** An enemy from the stages with other HP. */
export function borrowedBattle(
  id: string,
  total: number
): Pick<Stage, 'chapter'> & Pick<Battle, 'forms'> {
  const stage = stages.find((item) => item.id === id)
  if (!stage) throw new Error(`Unknown stage: ${id}`)
  const { chapter, battle } = stage
  // The last battle is against the dragon alone, as everyone knows it from the title picture.
  const forms = id === '4-4' ? battle.forms.slice(0, 1) : battle.forms
  const whole = forms.reduce((sum, form) => sum + form.hp, 0)
  return {
    chapter,
    forms: forms.map((form) => ({ ...form, hp: Math.round((form.hp * total) / whole) }))
  }
}

/** The battle ahead, already visible while choosing who joins. */
export function trekStage(trek: Trek): Stage {
  const options = Object.entries(encounters[trek.won])
  const [[id, hp]] = shuffled(options, 1, draw(trek, 3, trek.won))
  const { chapter, forms } = borrowedBattle(id, hp)
  const carried = relicsOf(trek)
  // Whoever is still to be chosen counts too, so that the enemy's sheet and the battle agree.
  const members = founders.length + trek.won + 1
  return {
    id: `${trek.won + 1}/${BATTLES}`,
    chapter,
    name: forms[forms.length - 1].name,
    hint: '',
    pool: trek.party,
    pick: Math.min(LINE, trek.party.length),
    first: trek.order,
    battle: {
      hp: 22 + 2 * members + carried.reduce((sum, { hp = 0 }) => sum + hp, 0),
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
    const missing = founders.length + won - party.length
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
