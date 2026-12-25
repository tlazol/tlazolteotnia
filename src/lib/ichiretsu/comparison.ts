import type { Battle, Result } from './engine.ts'

/** One completed battle, scoped to the open stage. Never keep its event log in history. */
export type Attempt = { order: string[]; turns: number; won: boolean; left: number }

export function attempt(battle: Battle, order: string[], result: Result): Attempt {
  const whole = battle.forms.reduce((sum, form) => sum + form.hp, 0)
  return {
    order,
    turns: result.turns,
    won: result.won,
    left: Math.round(whole * (1 - result.progress))
  }
}

export function compareAttempts(previous: Attempt, current: Attempt) {
  if (previous.won !== current.won)
    return previous.won ? `前回は${previous.turns}ターンで勝利` : '前回は敗北'
  if (current.won) {
    const delta = current.turns - previous.turns
    if (!delta) return '前回と同じターン数'
    return `${Math.abs(delta)}ターン${delta < 0 ? '早く' : '遅く'}なった`
  }
  const delta = current.left - previous.left
  if (!delta) return '敵の残りHPは同じ'
  return `敵の残りHPが${Math.abs(delta)}${delta < 0 ? '減った' : '増えた'}`
}
