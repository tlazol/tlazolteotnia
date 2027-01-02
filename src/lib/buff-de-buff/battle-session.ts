import type { Result } from './engine.ts'
import { inspire } from './growth.ts'
import type { Frame } from './playback.ts'

/** The displayed round is selectable before and after a fight. During playback
 * it follows the turn, even if a shortened party leaves empty slots.
 * `past` holds the orders of the rounds already fought when the battle pauses between them.
 * `last` stays after a restart until the order changes. */
export type BattleSession = { past: string[][]; order: string[]; round: number } & (
  | { phase: 'plan'; last?: Result }
  | { phase: 'play'; frame: Frame }
  | { phase: 'done'; result: Result; record: boolean }
)

type Action =
  | { type: 'edit'; order: string[] }
  | { type: 'round'; round: number }
  | { type: 'display'; frame: Frame }
  /** Who had a flash of insight, by the ids of before. */
  | { type: 'inspire'; ids: string[] }
  | { type: 'pause' }
  | { type: 'finish'; result: Result; previousBest?: number }
  | { type: 'restart' }

export function planBattle(order: string[], round = 0, last?: Result): BattleSession {
  return { phase: 'plan', past: [], order, round, last }
}

/** The plan for the round after those already fought. */
export function planRound(past: string[][], order: string[]): BattleSession {
  return { ...planBattle(order, past.length), past }
}

export function battleSession(state: BattleSession, action: Action): BattleSession {
  const { past, order, round } = state
  const roundOf = (turn: number) =>
    past.length + Math.floor((turn - past.flat().length - 1) / order.length)
  switch (action.type) {
    case 'edit':
      if (state.phase === 'play') return state
      // Once a paused battle is over, an edit can only be about the next one.
      if (!past.length) return planBattle(action.order, round)
      return state.phase === 'plan' ? planRound(past, action.order) : planBattle(action.order)
    case 'round':
      return state.phase === 'play' ? state : { ...state, round: action.round }
    case 'display':
      return {
        phase: 'play',
        past,
        order,
        round: roundOf(action.frame.turn),
        frame: action.frame
      }
    case 'inspire':
      return state.phase === 'play' ? { ...state, order: inspire(order, action.ids) } : state
    case 'pause':
      return state.phase === 'play' ? planRound([...past, order], order) : state
    case 'finish': {
      const { result, previousBest } = action
      return {
        phase: 'done',
        past,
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
