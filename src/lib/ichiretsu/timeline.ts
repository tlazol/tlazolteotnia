import { type Battle, FOE, previewEffects, type Result, type StatusAmounts, US } from './engine.ts'
import { type FoeTiming, type FoeTurn, foeTurns } from './lineup.ts'
import { type CardEffects, lineupEffects, position } from './lineup-effects.ts'
import { getUnit, type Unit } from './units.ts'

export type AllyCard = {
  kind: 'ally'
  turn: number
  slot: number
  unit: Unit
  effects?: CardEffects
  damage: number
}
export type FoeCard = {
  kind: 'foe'
  turn: number
  at: FoeTiming
  move: FoeTurn
  effects: CardEffects
  partyEffects?: StatusAmounts
}
export type ActionCard = AllyCard | FoeCard
type Turn = { ally: AllyCard; foe?: FoeCard; final?: FoeCard }
export type Timeline = ReturnType<typeof battleTimeline>

/** The lineup and the full battle list must agree on delays, form changes
 * and the two different enemy moves possible on the very last turn. */
export function battleTimeline(battle: Battle, order: readonly string[], result?: Result) {
  const units = order.map(getUnit)
  const log = result?.log ?? previewEffects(battle, units)
  const moves = foeTurns(battle, log.length, log)
  const effects = lineupEffects(log)
  const damage = units.map(() => 0)
  if (result) {
    for (const { slot, events } of log) {
      for (const event of events) {
        if ((event.type === 'hit' || event.type === 'hurt') && event.team === FOE)
          damage[slot] += event.amount
      }
    }
  }

  function enemy(at: FoeTiming): FoeCard | undefined {
    const move = moves.get(at)
    if (!move) return
    const turn = at === 'final' ? log.length : at
    return {
      kind: 'foe',
      turn,
      at,
      move,
      effects: effects[position(turn, at === 'final' ? 'final' : FOE)],
      partyEffects: at === 'final' ? undefined : log[turn - 1]?.effects[FOE]?.used[US]
    }
  }

  const final = enemy('final')
  const rounds = Array.from({ length: battle.rounds }, (_, round) =>
    units.map((unit, slot): Turn => {
      const turn = round * units.length + slot + 1
      return {
        ally: {
          kind: 'ally',
          turn,
          unit,
          slot,
          effects: effects[position(turn, US)],
          damage: damage[slot]
        },
        foe: enemy(turn),
        final: turn === final?.turn ? final : undefined
      }
    })
  )
  return { rounds, final, result }
}

export type LineupCard = ActionCard | { kind: 'empty'; slot: number }

/** Keep the final strike after all the open slots, even with a partial party. */
export function lineupCards(round: Turn[], capacity: number) {
  const cards: LineupCard[] = []
  for (const { ally, foe } of round) {
    cards.push(ally)
    if (foe) cards.push(foe)
  }
  for (let slot = round.length; slot < capacity; slot++) cards.push({ kind: 'empty', slot })
  const final = round.at(-1)?.final
  if (final) cards.push(final)
  return cards
}
