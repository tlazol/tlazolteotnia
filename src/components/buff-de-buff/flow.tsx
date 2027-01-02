import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { actionName, orderNotes, type StatusValue } from '#/lib/buff-de-buff/describe'
import { US } from '#/lib/buff-de-buff/engine'
import type { CardEffects } from '#/lib/buff-de-buff/lineup-effects'
import type { ActionCard, AllyCard, FoeCard, Timeline } from '#/lib/buff-de-buff/timeline'
import { roles } from '#/lib/buff-de-buff/units'
import { StatusIcon } from './icon'
import { activeStatuses, FoeTurnDetail, StatusChips, UnitDetail } from './parts'
import { FoeSkillText, SkillText } from './skill-text'
import { FoeFace, Sprite } from './sprite'
import { UnitName } from './unit-name'
import { Sheet, Window } from './windows'

/** Every action of the battle from top to bottom, with the effects at work in each. */
export function Flow({
  timeline: { rounds, result },
  round,
  onPick,
  close
}: {
  timeline: Timeline
  round: number
  onPick: (status: StatusValue) => void
  close: () => void
}) {
  const [detail, setDetail] = useState<ActionCard | null>(null)
  const list = useRef<HTMLOListElement>(null)
  // Open on the round shown behind the window.
  useLayoutEffect(() => {
    if (round) list.current?.querySelector(`[data-round="${round}"]`)?.scrollIntoView()
  }, [])

  function effectRow(card: CardEffects | undefined, side: string, across: StatusValue[] = []) {
    if (!card?.marks.length && !across.length) return null
    return (
      <div className="bdb-flow__effects">
        {card && <StatusChips active={card.marks} onPick={onPick} />}
        {across.length > 0 && (
          <>
            <span className="bdb-note">{side}</span>
            <StatusChips active={across} onPick={onPick} />
          </>
        )}
      </div>
    )
  }

  function foeRow(foe: FoeCard) {
    const { at, move, effects: card, partyEffects, planned } = foe
    return (
      <li
        key={`foe-${at}`}
        className="is-foe"
        data-blocked={move.blocked}
        data-idle={(result && planned) || undefined}
      >
        <button type="button" className="bdb-row" onClick={() => setDetail(foe)}>
          <span className="bdb-bust is-foe">
            <FoeFace art={move.form.art} />
          </span>
          <span>
            <b>
              <span className="sr-only">{move.form.name}の</span>
              {actionName(move.act)}
            </b>
            <FoeSkillText move={move} />
          </span>
          <Grants card={card} />
        </button>
        {effectRow(card, '相手', activeStatuses(US, partyEffects))}
      </li>
    )
  }

  function allyRow(ally: AllyCard) {
    const { turn: at, unit, effects: card, turnDamage, planned } = ally
    const notes = orderNotes(unit.ops, card)
    return (
      <li
        key={at}
        data-idle={(result && planned) || undefined}
        style={{ '--role': roles[unit.role].color } as React.CSSProperties}
      >
        <button type="button" className="bdb-row" onClick={() => setDetail(ally)}>
          <span className="bdb-bust">
            <Sprite id={unit.id} />
          </span>
          <span>
            <b>
              <span className="bdb-row__turn">{at}. </span>
              <UnitName unit={unit} whole />
            </b>
            <SkillText ops={unit.ops} />
            {notes && <span className="bdb-row__notes">{notes}</span>}
            {turnDamage && (
              <span className="bdb-row__damage">
                {planned && '前回、'}このターンの敵へのダメージ　{turnDamage}
              </span>
            )}
          </span>
          <Grants card={card} />
        </button>
        {effectRow(card, '敵', card?.usedFoeStatuses)}
      </li>
    )
  }

  const rows: ReactNode[] = []
  for (const [index, turns] of rounds.entries()) {
    if (rounds.length > 1) {
      rows.push(
        <li key={`round-${index}`} className="bdb-flow__mark" data-round={index}>
          {index + 1}周目
        </li>
      )
    }
    for (const { ally, foe, final } of turns) {
      const cards = [ally, foe, final].filter((card) => card !== undefined)
      // An ally can fall to its own attack, before the enemy's move that turn.
      const last = ally.turn === result?.turns && cards.filter((card) => !card.planned).at(-1)
      for (const card of cards) {
        rows.push(card.kind === 'ally' ? allyRow(card) : foeRow(card))
        if (card === last)
          rows.push(
            <li key="end" className="bdb-flow__mark">
              {card.turn}ターン目で{result?.won ? '勝利' : '敗北'}
            </li>
          )
      }
    }
  }

  return (
    <Sheet title="戦闘の流れ" close={close} className="bdb-course">
      <ol className="bdb-flow" ref={list}>
        {rows}
      </ol>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          {detail.kind === 'ally' ? (
            <UnitDetail unit={detail.unit} effects={detail.effects} />
          ) : (
            <FoeTurnDetail at={detail.at} move={detail.move} />
          )}
        </Window>
      )}
    </Sheet>
  )
}

function Grants({ card }: { card?: CardEffects }) {
  if (!card?.grants.length) return null
  return (
    <span className="bdb-grant" aria-hidden="true">
      {card.grants.map(({ team, id }) => (
        <StatusIcon key={team + id} id={id} />
      ))}
    </span>
  )
}
