import { act, run } from './engine/actions.ts'
import {
  type Battle,
  FOE,
  finalStrike,
  type Result,
  type Skill,
  type TurnLog,
  US
} from './engine/model.ts'
import { BattleState } from './engine/state.ts'
import { advanceStatuses } from './engine/time.ts'
import { statusIndex as I } from './statuses.ts'

export { attacks } from './engine/actions.ts'
export {
  type ActionEffects,
  type Battle,
  type BattleEvent,
  type Condition,
  type Element,
  type EnemyAct,
  type EnemyForm,
  elementNames,
  FOE,
  finalStrike,
  type Nature,
  natureNames,
  type Op,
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

// The solver and the screen resolve the same battle. No clock, randomness or shared state.
export function simulate(
  battle: Battle,
  order: readonly Skill[],
  withLog = false,
  names?: readonly string[]
): Result {
  const state = new BattleState(battle, order.length * battle.rounds, withLog ? 'play' : 'solve')
  const log = playTurns(state, order, names)
  const whole = battle.forms.reduce((sum, item) => sum + item.hp, 0)
  let left = state.hp[FOE]
  for (let i = state.form + 1; i < battle.forms.length; i++) left += battle.forms[i].hp
  return {
    won: state.won,
    turns: state.turn,
    end: state.won ? 'won' : state.hp[US] <= 0 ? 'fell' : 'timeout',
    progress: 1 - left / whole,
    dealt: state.dealt,
    hp: state.hp[US],
    log
  }
}

/** Keep both sides alive through the planned order, allowing earlier forms to fall. */
export function previewEffects(battle: Battle, order: readonly Skill[]): TurnLog[] {
  return playTurns(new BattleState(battle, order.length * battle.rounds, 'preview'), order)
}

// Advance the schedule before acting. Even a blocked enemy spends its turn.
function scheduledMove(state: BattleState) {
  const { acts } = state.enemy
  if (!acts.length) return
  if (!state.status[FOE].amounts[I.stop]) state.wait--
  if (state.wait > 0) return
  const chosen = acts[state.actIndex]
  state.actIndex = (state.actIndex + 1) % acts.length
  state.wait = acts[state.actIndex].wait
  return chosen
}

function playTurns(state: BattleState, order: readonly Skill[], names?: readonly string[]) {
  const log: TurnLog[] = []
  while (state.turn < state.total && !state.over) {
    const slot = state.turn % order.length
    const record = state.beginTurn()
    record?.say({ type: 'act', team: US, slot, name: names?.[slot] })
    act(state, US, order[slot])

    const move = !state.over && scheduledMove(state)
    if (move) {
      record?.beginFoeAction()
      record?.say({ type: 'act', team: FOE, slot, name: move.name })
      act(state, FOE, move)
    }

    // End-of-turn effects belong to neither card.
    record?.endActions()
    if (!state.over) advanceStatuses(state, FOE)
    if (!state.over) advanceStatuses(state, US)

    // Poison and counters can still win on the last turn. Only then does the enemy
    // strike, outside its normal schedule and regardless of statuses.
    if (!state.over && state.turn === state.total && state.mode !== 'preview') {
      record?.say({ type: 'act', team: FOE, slot, name: finalStrike.name, final: true })
      run(state, FOE, finalStrike.ops)
    }
    if (record) log.push(record.finish(slot))
  }
  return log
}
