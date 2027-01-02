import type { StatusId } from '../statuses.ts'

/** The three natures of an attack. It can have more than one: a magic sword is physical and magic. */
export type Nature = 'physical' | 'magic' | 'mind'
export const natures = ['physical', 'magic', 'mind'] as const satisfies readonly Nature[]
export const natureNames: Record<Nature, string> = {
  physical: '物理',
  magic: '魔法',
  mind: '精神'
}
/** What an attack looks and sounds like. No rule asks for it. */
export type Element = 'fire' | 'ice' | 'bolt' | 'holy' | 'dark'
/** Whose side an effect lands on, seen from whoever acts. */
export type Target = 'own' | 'foe'

/** What triples the next hit of each nature. */
export const weakSpots = {
  physical: 'brittle',
  magic: 'conductor',
  mind: 'guilt'
} as const satisfies Record<Nature, StatusId>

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
    | 'natures'
  add: number
}
export type Condition =
  | { is: 'hpAtMost'; on: Target; percent: number }
  | { is: 'hpFull'; on: Target }
  | { is: 'has'; on: Target; any: StatusId[] }
  /** Whether the last attack of its side was of this nature. */
  | { is: 'follows'; nature: Nature }

export type Op =
  | {
      do: 'hit'
      power: number
      times?: number
      /** `last` is what the last attack of its side was, and `weak` what its target is weak to.
       * Without any, the attack is physical. */
      nature?: Nature | 'last' | 'weak'
      /** An attack of another nature that is physical as well. */
      blade?: boolean
      element?: Element
      pierce?: boolean
      sure?: boolean
      scale?: Scale
    }
  | { do: 'give'; to: Target; status: StatusId; n: number }
  /** Give the enemy whichever of `weakSpots` fits what it is weak to. */
  | { do: 'attune'; n: number }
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
  /** Whether silence stops it. */
  spell: boolean
  /** What the battle record calls it. */
  name?: string
  /** What an ally does for the party. Nothing but a boon asks for it. */
  role?: string
  /** What it turns into as soon as they get to act. Nobody is told before: no plan shows it. */
  becomes?: Skill
}
export type EnemyAct = Skill & { name: string; wait: number }
export const finalStrike: EnemyAct = {
  name: 'とどめの一撃',
  wait: 0,
  spell: false,
  ops: [{ do: 'finish' }]
}
export type EnemyForm = {
  name: string
  art: string
  hp: number
  weak?: Nature[]
  resist?: Nature[]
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
/** What a hit was. */
export type Strike = { natures: Nature[]; element?: Element }
// After reflection and absorption, before applying endurance or an HP cap.
export type ResolvedHit = {
  victim: Team
  amount: number
  guarded: boolean
  reflected: boolean
  terms?: string[]
}

export type Outcome =
  | { type: 'act'; team: Team; slot: number; name?: string; final?: boolean }
  | { type: 'blocked'; team: Team; by: StatusId }
  /** A flash of insight: from here on, whoever acts uses a better skill. */
  | { type: 'spark'; team: Team }
  | ({
      type: 'hit'
      team: Team
      amount: number
      hp: number
      terms: string[]
      by?: StatusId
      result: 'hit' | 'miss' | 'reflected'
      /** Whether the enemy's weakness doubled it. */
      weak?: true
    } & Strike)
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
  /** Of what was used and made for one nature of attack: whether it met that one or only others. */
  suited?: [Partial<Record<StatusId, boolean>>, Partial<Record<StatusId, boolean>>]
  /** What can decide the nature of an attack, before the action: what the last one of this side was,
   * and what the other side is weak to. */
  last?: Nature[]
  weak?: Nature[]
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
