import {
  type Battle,
  FOE,
  previewEffects,
  type Result,
  roundsPlayed,
  type StatusAmounts,
  type Team,
  type TurnLog,
  US
} from './engine.ts'
import { type FoeTiming, type FoeTurn, foeTurns } from './foe-turns.ts'
import { rootOf } from './growth.ts'
import { type Helper, helpersOf } from './helpers.ts'
import { type CardEffects, lineupEffects, position } from './lineup-effects.ts'
import { statuses } from './statuses.ts'
import { getUnit, type Unit } from './units.ts'

type Planned = {
  /** Not carried out: every action before a fight, then only those after its end. In a pause
   * between two rounds, every action of the next one. */
  planned: boolean
}
export type AllyCard = Planned & {
  kind: 'ally'
  turn: number
  slot: number
  unit: Unit
  effects?: CardEffects
  helpers: Helper[]
  /** Direct hits across all rounds of a finished fight. In a pause between two rounds it would
   * read as the damage of the next one. Status damage belongs to a turn, not to this unit. */
  damage: number
  turnDamage?: string
}
export type FoeCard = Planned & {
  kind: 'foe'
  turn: number
  at: FoeTiming
  move: FoeTurn
  effects: CardEffects
  helpers: Helper[]
  partyEffects?: StatusAmounts
}
export type ActionCard = AllyCard | FoeCard
type Turn = { ally: AllyCard; foe?: FoeCard; final?: FoeCard }
export type Timeline = ReturnType<typeof battleTimeline>

function enemyDamage({ events }: TurnLog) {
  let direct = 0
  let foeActing = false
  const amounts = new Map<string, number>()
  for (const event of events) {
    if (event.type === 'act') foeActing = event.team === FOE
    if ((event.type !== 'hit' && event.type !== 'hurt') || event.team !== FOE || !event.amount)
      continue
    let cause: string
    if (event.type === 'hurt') cause = event.by === 'pay' ? 'HP消費' : statuses[event.by].name
    else if (event.result === 'reflected') cause = statuses.reflect.name
    else if (foeActing) cause = '敵の自傷'
    else {
      cause = '直接攻撃'
      direct += event.amount
    }
    amounts.set(cause, (amounts.get(cause) ?? 0) + event.amount)
  }
  const detail = Array.from(amounts, ([label, amount]) => label + amount).join('、')
  return { direct, detail }
}

/** The lineup and the full battle list must agree on delays, form changes
 * and the two different enemy moves possible on the very last turn.
 * After a defeat, the forecast still shows what was coming. It matches the
 * battle up to the fatal blow. A defeated enemy has nothing left to do.
 * After a restart it is all a forecast again, except for the damage dealt last time.
 * The rounds of the past stay as they were fought. The order only tells the rest. */
export function battleTimeline(
  battle: Battle,
  order: readonly string[],
  fought?: Result,
  restarted = false,
  past: readonly (readonly string[])[] = []
) {
  const result = restarted ? undefined : fought
  const units = order.map(getUnit)
  const earlier = past.map((line) => line.map(getUnit))
  const count = roundsPlayed(battle, past)
  const lines = Array.from({ length: count }, (_, round) => earlier[round] ?? units)
  /** Who acts in each turn of the battle. */
  const actors = lines.flat()
  let end = 0
  const ends = lines.map((line) => {
    end += line.length
    return end
  })
  const held = earlier.flat().length
  const played = result?.turns ?? held

  const log = result?.won ? result.log : previewEffects(battle, units, earlier)
  const moves = foeTurns(battle, log.length, log, ends)
  const acted = foeTurns(battle, played, result?.log ?? log.slice(0, held), ends)
  const effects = lineupEffects(log)
  // A flash of insight between two rounds does not make someone else of them.
  const now = new Map(units.map((unit) => [rootOf(unit.id), unit]))
  const damage = new Map<string, number>()
  const breakdown = (fought?.log ?? log.slice(0, held)).map((turn, i) => {
    const { direct, detail } = enemyDamage(turn)
    const id = rootOf(actors[i].id)
    damage.set(id, (damage.get(id) ?? 0) + direct)
    return detail
  })

  // The enemy moves after the ally of the same turn. Its final strike gives nothing.
  function helpers(actor: Team, card?: CardEffects) {
    if (!card) return []
    return helpersOf(card, actor, (index) => {
      const turn = Math.floor(index / 2)
      if (index % 2 === FOE) return battle.forms[log[turn].effects[FOE]?.form ?? 0]
      return now.get(rootOf(actors[turn].id)) ?? actors[turn]
    })
  }

  function enemy(at: FoeTiming): FoeCard | undefined {
    const move = moves.get(at)
    if (!move) return
    const turn = at === 'final' ? log.length : at
    const card = effects[position(turn, at === 'final' ? 'final' : FOE)]
    return {
      kind: 'foe',
      turn,
      at,
      move,
      planned: !acted.has(at),
      effects: card,
      helpers: helpers(FOE, card),
      partyEffects: at === 'final' ? undefined : log[turn - 1]?.effects[FOE]?.used[US]
    }
  }

  const final = enemy('final')
  const rounds = lines.map((line, round) =>
    line.map((unit, slot): Turn => {
      const turn = ends[round] - line.length + slot + 1
      const card = effects[position(turn, US)]
      return {
        ally: {
          kind: 'ally',
          turn,
          unit,
          slot,
          planned: turn > played,
          effects: card,
          helpers: helpers(US, card),
          damage: (fought && damage.get(rootOf(unit.id))) ?? 0,
          turnDamage: breakdown[turn - 1]
        },
        foe: enemy(turn),
        final: turn === final?.turn ? final : undefined
      }
    })
  )
  /** Where the past has left both sides. */
  const standing = held ? log[held - 1].after : undefined
  return { units, actors, rounds, final, result, standing }
}

export type LineupCard = ActionCard | { kind: 'empty'; slot: number }

/** Balance the rows on an upright phone. If only the enemy is left after four or
 * more full rows, put its last move and final strike in a shorter row. */
export function phoneLineup(cards: readonly LineupCard[]) {
  const rows = Math.ceil(cards.length / 5)
  const columns = rows ? Math.ceil(cards.length / rows) : 0
  const last = cards.slice((rows - 1) * columns)
  const compact = rows > 4 && last.length <= 2 && last.every((card) => card.kind === 'foe')
  return { columns, rows, fullRows: compact ? rows - 1 : rows }
}

/** Keep what ends the round after all the open slots, even with a partial party. */
export function lineupCards(round: Turn[], capacity: number) {
  const cards: LineupCard[] = []
  for (const { ally, foe } of round) {
    cards.push(ally)
    if (foe && !foe.move.toll) cards.push(foe)
  }
  for (let slot = round.length; slot < capacity; slot++) cards.push({ kind: 'empty', slot })
  const last = round.at(-1)
  if (last?.foe?.move.toll) cards.push(last.foe)
  if (last?.final) cards.push(last.final)
  return cards
}
