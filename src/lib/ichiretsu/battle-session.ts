import type { Result } from './engine.ts'
import type { Frame } from './playback.ts'

/** The displayed round is selectable before and after a fight. During playback
 * it follows the turn, even if a shortened party leaves empty slots.
 * `last` stays after a restart until the order changes. */
export type BattleSession = { order: string[]; round: number } & (
  | { phase: 'plan'; last?: Result }
  | { phase: 'play'; frame: Frame }
  | { phase: 'done'; result: Result; record: boolean }
)

type Action =
  | { type: 'edit'; order: string[] }
  | { type: 'round'; round: number }
  | { type: 'display'; frame: Frame }
  | { type: 'finish'; result: Result; previousBest?: number }
  | { type: 'restart' }

export function planBattle(order: string[], round = 0, last?: Result): BattleSession {
  return { phase: 'plan', order, round, last }
}

export function battleSession(state: BattleSession, action: Action): BattleSession {
  const { order, round } = state
  const roundOf = (turn: number) => Math.floor((turn - 1) / order.length)
  switch (action.type) {
    case 'edit':
      return state.phase === 'play' ? state : planBattle(action.order, round)
    case 'round':
      return state.phase === 'play' ? state : { ...state, round: action.round }
    case 'display':
      return { phase: 'play', order, round: roundOf(action.frame.turn), frame: action.frame }
    case 'finish': {
      const { result, previousBest } = action
      return {
        phase: 'done',
        order,
        round: roundOf(result.turns),
        result,
        record: result.won && previousBest !== undefined && result.turns < previousBest
      }
    }
    case 'restart':
      return state.phase === 'done' ? planBattle(order, 0, state.result) : state
  }
}
