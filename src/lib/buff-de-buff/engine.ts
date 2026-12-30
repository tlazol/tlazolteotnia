import { act } from './engine/actions.ts'
import {
  type Battle,
  FOE,
  finalStrike,
  type Past,
  type Result,
  type Skill,
  type TurnLog,
  US
} from './engine/model.ts'
import { run } from './engine/operations.ts'
import { BattleState } from './engine/state.ts'
import { advanceStatuses } from './engine/time.ts'

export { attacks } from './engine/actions.ts'
export {
  type ActionEffects,
  type Attunement,
  attunements,
  type Battle,
  type BattleEvent,
  type Boon,
  type Condition,
  type Element,
  type EnemyAct,
  type EnemyForm,
  elementNames,
  elementStatuses,
  type FlipChange,
  FOE,
  type Fuse,
  finalStrike,
  type Nature,
  natureNames,
  type Op,
  type Past,
  position,
  type Result,
  type Scale,
  type Skill,
  type Snapshot,
  type StatusAmounts,
  sideNames,
  type Target,
  type Team,
  type TurnLog,
  US
} from './engine/model.ts'
export { GROWS_EVERY, shotsAdded } from './engine/schedule.ts'

// The solver and the screen resolve the same battle. No clock, randomness or shared state.
/** The order repeats for every round after those in the past. Without a limit, it is fought once. */
export function simulate(
  battle: Battle,
  order: readonly Skill[],
  withLog = false,
  past: Past = []
): Result {
  const state = new BattleState(battle, withLog ? 'play' : 'solve')
  const log = playTurns(state, order, past)
  const whole = battle.forms.reduce((sum, item) => sum + item.hp, 0)
  let left = state.hp[FOE]
  for (let i = state.form + 1; i < battle.forms.length; i++) left += battle.forms[i].hp
  return {
    won: state.won,
    turns: state.turn,
    end: state.won ? 'won' : state.hp[US] <= 0 ? 'fell' : 'paused',
    progress: 1 - left / whole,
    dealt: state.dealt,
    hp: state.hp[US],
    log
  }
}

/** Keep both sides alive through the planned order, allowing earlier forms to fall. */
export function previewEffects(
  battle: Battle,
  order: readonly Skill[],
  past: Past = []
): TurnLog[] {
  return playTurns(new BattleState(battle, 'preview'), order, past)
}

export const roundsPlayed = ({ rounds }: Battle, past: readonly unknown[]) =>
  rounds === Infinity ? past.length + 1 : rounds

function playTurns(state: BattleState, order: readonly Skill[], past: Past) {
  const log: TurnLog[] = []
  const rounds = roundsPlayed(state.battle, past)
  while (state.round < rounds && !state.over) {
    const line = past[state.round] ?? order
    state.beginRound(line.length)
    for (let slot = 0; slot < line.length && !state.over; slot++) {
      playTurn(state, slot, line[slot])
      if (state.record) log.push(state.record.finish())
    }
  }
  return log
}

function playTurn(state: BattleState, slot: number, skill: Skill) {
  const record = state.beginTurn(slot, skill.name)
  act(state, US, skill)

  const move = !state.over && state.scheduledMove()
  if (move) {
    record?.beginFoeAction(move.name)
    act(state, FOE, move)
  }

  // End-of-turn effects belong to neither card.
  record?.endActions()
  if (!state.over) advanceStatuses(state, FOE)
  if (!state.over) advanceStatuses(state, US)

  // Poison and counters can still win on the last turn. Only then does the enemy
  // strike, outside its normal schedule and regardless of statuses.
  if (!state.over && state.lastTurn && state.mode !== 'preview') {
    record?.say({ type: 'act', team: FOE, slot, name: finalStrike.name, final: true })
    run(state, FOE, finalStrike.ops)
  }
}
