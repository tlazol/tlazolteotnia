import type { CountedId, StatusId } from '../statuses.ts'

export type Element = 'fire' | 'ice' | 'bolt' | 'holy' | 'dark'
/** What a body can be weak to or shrug off. */
export type Nature = Element | 'physical'
/** Whose side an effect lands on, seen from whoever acts. */
export type Target = 'own' | 'foe'

/** Every element has one status of each kind: `blade` puts it on physical attacks, `power` adds to
 * its attacks and `weakness` multiplies the next one. */
export const elementStatuses = {
  fire: { blade: 'fireblade', power: 'ember', weakness: 'oil' },
  ice: { blade: 'iceblade', power: 'sleet', weakness: 'frostbite' },
  bolt: { blade: 'boltblade', power: 'spark', weakness: 'conductor' },
  holy: { blade: 'holyblade', power: 'radiance', weakness: 'judgment' },
  dark: { blade: 'darkblade', power: 'abyss', weakness: 'eclipse' }
} as const satisfies Record<Element, Record<string, StatusId>>
export type Attunement = keyof (typeof elementStatuses)[Element]
/** Everything an attunement may turn out to give. */
export const attunements = (kind: Attunement): StatusId[] =>
  Object.values(elementStatuses).map((own) => own[kind])

export type Scale = {
  by:
    | 'foeDebuffs'
    | 'ownBuffs'
    | 'lost'
    | 'turn'
    | 'left'
    | 'combo'
    | 'barrier'
    | 'burn'
    | 'shock'
    | 'elements'
  add: number
}
export type Condition =
  | { is: 'hpAtMost'; on: Target; percent: number }
  | { is: 'hpFull'; on: Target }
  | { is: 'has'; on: Target; any: StatusId[] }

export type Op =
  | {
      do: 'hit'
      power: number
      times?: number
      /** `last` is the element its side used last. Before there is any, the attack is physical. */
      element?: Element | 'last'
      /** An elemental attack that also counts as physical. */
      blade?: boolean
      pierce?: boolean
      sure?: boolean
      scale?: Scale
    }
  | { do: 'give'; to: Target; status: StatusId; n: number }
  /** Give the status of this kind that belongs to the element used last. */
  | { do: 'attune'; kind: Attunement; n: number }
  | { do: 'heal'; n: number }
  | { do: 'pay'; n: number }
  | { do: 'cleanse' }
  | { do: 'dispel' }
  | { do: 'steal' }
  | { do: 'pass' }
  | { do: 'flip' }
  | { do: 'swap' }
  | { do: 'extend'; to: Target; n: number }
  | { do: 'double'; to: Target; statuses: CountedId[]; most: number }
  | { do: 'burst'; status: CountedId; power: number }
  | { do: 'forward'; n: number }
  | { do: 'delay'; n: number }
  | { do: 'finish' }
  | { do: 'mimic' }
  | { do: 'if'; when: Condition; then: Op[]; else: Op[] }

export type Skill = {
  ops: Op[]
  magic: boolean
  /** What the battle record calls it. */
  name?: string
}
export type EnemyAct = Skill & { name: string; wait: number }
export const finalStrike: EnemyAct = {
  name: 'とどめの一撃',
  wait: 0,
  magic: false,
  ops: [{ do: 'finish' }]
}
export type EnemyForm = {
  name: string
  art: string
  hp: number
  weak?: Nature[]
  /** Never an element: choosing one should pay off against some enemies, not fail against others. */
  resist?: 'physical'[]
  start?: StatusAmounts
  acts: EnemyAct[]
}
export type Battle = {
  hp: number
  /** How many times the order is repeated. A battle without a limit (`Infinity`) stops after every
   * round instead, for the order of the next. */
  rounds: number
  forms: EnemyForm[]
  start?: StatusAmounts
  /** HP the party has already lost when the battle begins. */
  hurt?: number
  /** The power of a blow that ends every round but the last. With it, every attack of the enemy
   * also lands once more for every two rounds gone by. */
  toll?: number
  boons?: Boon[]
}
/** A status that comes back in every round, just before whoever acts at this place in the line.
 * Counted from 0, or from the end with -1 for the last. */
export type Boon = { at: number; to: Target; status: StatusId; n: number }

/** Rounds already fought, each in the order it was fought in. The battle has no randomness, so
 * these orders are all it takes to stand where it was left. */
export type Past = readonly (readonly Skill[])[]

export type Team = 0 | 1
export const US = 0
export const FOE = 1
/** What the battle record calls each side. */
export const sideNames = ['味方', '敵'] as const

export type StatusAmounts = Partial<Record<StatusId, number>>
/** One grant of a status that goes off at zero. `by` is the card it came from (`position`). */
export type Fuse = { id: StatusId; n: number; by?: number }
/** What each side has. For a fuse, the amount is the one that goes off first. */
export type Held = {
  statuses: [StatusAmounts, StatusAmounts]
  /** Every fuse, the soonest of its kind first. Left out while neither side has any. */
  fuses?: [Fuse[], Fuse[]]
}
export type FlipChange = { from: StatusId; to: StatusId; n: number }
export type Snapshot = Held & {
  hp: [number, number]
  form: number
  /** Turns until the enemy acts, and which of its acts comes next. */
  wait: number
  act: number
}
// After reflection and absorption, before applying endurance or an HP cap.
export type ResolvedHit = {
  victim: Team
  amount: number
  element?: Element
  physical: boolean
  guarded: boolean
  reflected: boolean
  terms?: string[]
}

export type Outcome =
  | { type: 'act'; team: Team; slot: number; name?: string; final?: boolean }
  | { type: 'blocked'; team: Team; by: StatusId }
  | {
      type: 'hit'
      team: Team
      amount: number
      hp: number
      element?: Element
      physical: boolean
      terms: string[]
      by?: StatusId
      result: 'hit' | 'miss' | 'reflected'
    }
  | { type: 'hurt'; team: Team; amount: number; hp: number; by: StatusId | 'pay' }
  | { type: 'heal'; team: Team; amount: number; hp: number; by?: StatusId }
  | { type: 'status'; team: Team; status: StatusId; n: number; by?: StatusId }
  | { type: 'resist'; team: Team; status: StatusId; by: StatusId }
  | { type: 'note'; team: Team; text: string; by?: StatusId; flip?: FlipChange[] }
  | { type: 'form'; form: number }
/** A hit can wake a sleeper, spend a charge or break a barrier before the next hit.
 * Record both sides at contact so playback never has to simulate those rules again. */
export type BattleEvent = Outcome & Held

/** Each pair is indexed by the side carrying the status, even when the other side acts. */
export type ActionEffects = {
  form: number
  before: [StatusAmounts, StatusAmounts]
  fuses?: Held['fuses']
  given: [StatusAmounts, StatusAmounts]
  used: [StatusAmounts, StatusAmounts]
  /** Timer or stack values immediately before and after an extension, before the end-of-turn tick. */
  extensions?: { team: Team; id: StatusId; from: number; to: number }[]
  /** One entry per cast, including a second cast that reverses the first. */
  flips?: { team: Team; changes: FlipChange[] }[]
}
export type TurnLog = {
  slot: number
  events: BattleEvent[]
  effects: [ActionEffects, ActionEffects?]
  after: Snapshot
}
export type Result = {
  won: boolean
  /** Turns taken until the battle ended. */
  turns: number
  /** A battle without a limit is `paused` while both sides stand. */
  end: 'won' | 'fell' | 'paused'
  /** Share of the enemy's total HP that was removed, 0 to 1. */
  progress: number
  dealt: number
  hp: number
  log: TurnLog[]
}

export function opposite(team: Team): Team {
  return team === US ? FOE : US
}

/** Every action has a place in the battle: an ally's turn, then the enemy's in the same turn, plus
 * one after the last scheduled enemy move. */
export const position = (at: number, slot: Team | 'final') =>
  slot === 'final' ? 2 * at : 2 * (at - 1) + slot

export const elementNames: Record<Element, string> = {
  fire: '炎',
  ice: '氷',
  bolt: '雷',
  holy: '聖',
  dark: '闇'
}

export const natureNames: Record<Nature, string> = { physical: '物理', ...elementNames }
