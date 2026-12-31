import type { StatusId } from '../statuses.ts'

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
/** Which of them a skill can give without naming the element. */
export type Attunement = 'blade' | 'weakness'
/** Everything an attunement may turn out to give. */
export const attunements = (kind: Attunement): StatusId[] =>
  Object.values(elementStatuses).map((own) => own[kind])

export type Scale = {
  by:
    | 'foeBuffs'
    | 'foeDebuffs'
    | 'ownBuffs'
    | 'ownDebuffs'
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
  /** Whether the element its side used last is this one. */
  | { is: 'follows'; element: Element }

export type Op =
  | {
      do: 'hit'
      power: number
      times?: number
      /** `last` is the element its side used last, and `weak` one that its target is weak to.
       * While there is none, the attack is physical. */
      element?: Element | 'last' | 'weak'
      /** An elemental attack that also counts as physical. */
      blade?: boolean
      pierce?: boolean
      sure?: boolean
      scale?: Scale
    }
  | { do: 'give'; to: Target; status: StatusId; n: number }
  /** Give the status of this kind for an element the battle decides: `blade` follows the one used
   * last, and `weakness` whatever the enemy is weak to. */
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
  | { do: 'double'; to: Target; statuses: StatusId[]; most: number }
  | { do: 'burst'; status: StatusId; power: number }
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
  /** What an ally does for the party. Nothing but a boon asks for it. */
  role?: string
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
/** Whom a boon comes before: whoever acts at a place in the line, counted from 0, or from the end
 * with -1 for the last. Or every other one, or everyone of a role. */
export type Place = number | 'odd' | 'even' | { role: string }
/** A status that comes back in every round, just before someone acts. */
export type Boon = {
  at: Place
  to: Target
  status: StatusId
  n: number
  /** The first and the last round it comes in, counted from 1. */
  from?: number
  until?: number
  /** Whether it comes is seen each time, from the side of the party. */
  when?: Condition
}

/** Rounds already fought, each in the order it was fought in. The battle has no randomness, so
 * these orders are all it takes to stand where it was left. */
export type Past = readonly (readonly Skill[])[]

export type Team = 0 | 1
export const US = 0
export const FOE = 1
/** What the battle record calls each side. */
export const sideNames = ['味方', '敵'] as const

export type StatusAmounts = Partial<Record<StatusId, number>>
/** What each side has at some moment. */
export type Held = {
  statuses: [StatusAmounts, StatusAmounts]
  /** How many grants a fuse holds, where it is more than one. Left out while there is none. */
  stacks?: [StatusAmounts, StatusAmounts]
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
  stacks?: Held['stacks']
  given: [StatusAmounts, StatusAmounts]
  used: [StatusAmounts, StatusAmounts]
  /** What can decide an element, before the action: the one this side used last, and what the other
   * side is weak to. */
  last?: Element[]
  weak?: Element[]
  /** Turns left immediately before and after an extension, before the end-of-turn tick. */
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

export const elementNames: Record<Element, string> = {
  fire: '炎',
  ice: '氷',
  bolt: '雷',
  holy: '聖',
  dark: '闇'
}

export const natureNames: Record<Nature, string> = { physical: '物理', ...elementNames }
