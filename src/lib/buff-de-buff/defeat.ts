import { FOE, type Result, US } from './engine.ts'
import { statuses } from './statuses.ts'

/** The last enemy action may have ended before poison or a counter finished the party. */
export function defeatCause({ won, end, turns, log }: Result): string {
  if (won) return ''
  const limit = `${turns}ターン以内に敵を倒せなかった。`
  if (end === 'timeout') return limit

  const fell = (cause: string) => `${turns}ターン目に${cause}で全滅した。`
  let move = ''
  let replacement = ''
  for (const event of log.at(-1)?.events ?? []) {
    if (event.type === 'act') {
      // The unavoidable final strike is recorded as a normal HP loss.
      if (event.final) return limit
      move = event.team === FOE && event.name ? `敵の「${event.name}」` : ''
      replacement = ''
    } else if (event.type === 'note') {
      if (event.by === 'haste') replacement = ''
      if (event.by === 'frog') replacement = 'カエルの体当たり'
      if (event.team === US && (event.by === 'charm' || event.by === 'confuse'))
        replacement = statuses[event.by].name
    } else if (event.type === 'hurt' && event.team === US && event.hp === 0) {
      if (event.by !== 'pay') return fell(statuses[event.by].name)
    } else if (event.type === 'hit' && event.team === US && event.hp === 0) {
      if (event.result === 'reflected') return fell(statuses.reflect.name)
      if (replacement || move) return fell(replacement || move)
    }
  }
  return `${turns}ターン目に味方のHPが0になった。`
}
