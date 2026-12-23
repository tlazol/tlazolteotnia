import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { actionName, foeSkill, type StatusValue, skillText } from '#/lib/ichiretsu/describe'
import { FOE, type TurnLog, US } from '#/lib/ichiretsu/engine'
import type { FoeTiming, FoeTurn } from '#/lib/ichiretsu/lineup'
import { type CardEffects, position } from '#/lib/ichiretsu/lineup-effects'
import { getUnit, roles } from '#/lib/ichiretsu/units'
import { StatusIcon } from './icon'
import { activeStatuses, FoeTurnDetail, StatusChips, UnitDetail } from './parts'
import { FoeSprite, Sprite } from './sprite'
import { Window } from './windows'

/** Every action of the battle from top to bottom, with the effects at work in each. */
export function Flow({
  order,
  rounds,
  round,
  log,
  moves,
  effects,
  won,
  onPick,
  close
}: {
  order: string[]
  rounds: number
  round: number
  log: TurnLog[]
  moves: Map<FoeTiming, FoeTurn>
  effects: CardEffects[]
  /** Only known after a battle. */
  won?: boolean
  onPick: (status: StatusValue) => void
  close: () => void
}) {
  const [detail, setDetail] = useState<ReactNode>(null)
  const list = useRef<HTMLOListElement>(null)
  // Open on the round shown behind the window.
  useLayoutEffect(() => {
    if (round) list.current?.querySelector(`[data-round="${round}"]`)?.scrollIntoView()
  }, [])

  function effectRow(card: CardEffects | undefined, side: string, across: StatusValue[] = []) {
    if (!card?.marks.length && !across.length) return null
    return (
      <div className="hi-flow__effects">
        {card && <StatusChips active={card.marks} onPick={onPick} />}
        {across.length > 0 && (
          <>
            <span className="hi-note">{side}</span>
            <StatusChips active={across} onPick={onPick} />
          </>
        )}
      </div>
    )
  }

  function foeRow(at: FoeTiming, move: FoeTurn) {
    const card = effects[at === 'final' ? position(log.length, 'final') : position(at, FOE)]
    // The party's defences and debuffs matter just as much to an enemy skill.
    const hit = at === 'final' ? undefined : log[at - 1]?.effects[FOE]?.used[US]
    return (
      <li key={`foe-${at}`} className="is-foe" data-blocked={move.blocked}>
        <button
          type="button"
          className="hi-row"
          onClick={() => setDetail(<FoeTurnDetail at={at} move={move} />)}
        >
          <FoeSprite art={move.form.art} />
          <span>
            <b>
              <span className="sr-only">{move.form.name}の</span>
              {actionName(move.act)}
            </b>
            {foeSkill(move)}
          </span>
          <Grants card={card} />
        </button>
        {effectRow(card, '味方', activeStatuses(US, hit))}
      </li>
    )
  }

  const rows: ReactNode[] = []
  for (let at = 1; at <= order.length * rounds; at++) {
    const slot = (at - 1) % order.length
    if (rounds > 1 && !slot) {
      const index = (at - 1) / order.length
      rows.push(
        <li key={`round-${index}`} className="hi-flow__mark" data-round={index}>
          {index + 1}周目
        </li>
      )
    }
    const unit = getUnit(order[slot])
    const card = effects[position(at, US)]
    rows.push(
      <li
        key={at}
        data-idle={at > log.length || undefined}
        style={{ '--role': roles[unit.role].color } as React.CSSProperties}
      >
        <button
          type="button"
          className="hi-row"
          onClick={() => setDetail(<UnitDetail unit={unit} />)}
        >
          <Sprite id={unit.id} />
          <span>
            <b>
              {at}. {actionName(unit)}
            </b>
            {skillText(unit.ops)}
          </span>
          <Grants card={card} />
        </button>
        {effectRow(card, '敵', card?.usedFoeDebuffs)}
      </li>
    )
    const move = moves.get(at)
    if (move) rows.push(foeRow(at, move))
    if (at === log.length) {
      const final = moves.get('final')
      if (final) rows.push(foeRow('final', final))
      if (won !== undefined)
        rows.push(
          <li key="end" className="hi-flow__mark">
            {at}ターン目で{won ? '勝利' : '敗北'}
          </li>
        )
    }
  }

  return (
    <Window title="戦闘の流れ" close={close}>
      <ol className="hi-flow" ref={list}>
        {rows}
      </ol>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          {detail}
        </Window>
      )}
    </Window>
  )
}

function Grants({ card }: { card?: CardEffects }) {
  if (!card?.grants.length) return null
  return (
    <span className="hi-grant" aria-hidden="true">
      {card.grants.map(({ team, id }) => (
        <StatusIcon key={team + id} id={id} />
      ))}
    </span>
  )
}
