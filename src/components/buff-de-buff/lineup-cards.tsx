import { type ButtonHTMLAttributes, memo, type RefObject, useEffect, useMemo } from 'react'
import type { BattleSession } from '#/lib/buff-de-buff/battle-session'
import { actionName, foeSkill, foeTiming, skillText } from '#/lib/buff-de-buff/describe'
import { isGrown, rootOf } from '#/lib/buff-de-buff/growth'
import type { DropTarget } from '#/lib/buff-de-buff/lineup'
import type { ActionCard, AllyCard, LineupCard } from '#/lib/buff-de-buff/timeline'
import { roles } from '#/lib/buff-de-buff/units'
import type { Panel } from './battle'
import { Icon } from './icon'
import { CardContents, type CardLink, effectsText, traceEffects } from './lineup-effects'
import { FoeFace, Sprite } from './sprite'
import { nameLength, UnitName } from './unit-name'

type Controls = {
  phase: BattleSession['phase']
  controls: (slot: number) => ButtonHTMLAttributes<HTMLButtonElement>
  setPanel: (panel: Panel) => void
}

type CardsProps = Controls & {
  lineRef: RefObject<HTMLOListElement | null>
  cards: LineupCard[]
  compactFrom: number
  selected?: ActionCard
  placed?: string
  active?: ActionCard
  dragging?: string
  targetSlot?: number
  targetKind?: DropTarget['kind']
}

// Keep pointer coordinates and HP out of the card list.
export const LineupCards = memo(function LineupCards({
  lineRef,
  cards,
  compactFrom,
  selected,
  placed,
  active,
  dragging,
  targetSlot,
  targetKind,
  phase,
  controls,
  setPanel
}: CardsProps) {
  const now = active ? cards.indexOf(active) : 0
  useEffect(() => {
    const line = lineRef.current
    if (active && line && line.scrollHeight > line.clientHeight)
      line.querySelector('[data-state="acting"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, lineRef])

  const path = useMemo(() => {
    const source = selected ?? cards.find((card) => card.kind === 'ally' && card.unit.id === placed)
    if (source && source.kind !== 'empty' && source.effects)
      return traceEffects(
        source.effects,
        cards.map((card) => (card.kind === 'empty' ? undefined : card.effects)),
        !selected
      )
  }, [selected, placed, cards])

  return (
    <ol
      ref={lineRef}
      className="bdb-line"
      aria-label="行動順"
      style={path ? ({ '--hop': `${path.hop}ms` } as React.CSSProperties) : undefined}
    >
      {cards.map((card, i) => {
        if (card.kind === 'empty')
          return (
            <li key={`empty-${card.slot}`} className="bdb-slot" data-slot>
              <button
                type="button"
                disabled={phase === 'play'}
                aria-label="味方を追加"
                onClick={() => setPanel({ kind: 'roster' })}
              >
                <Icon name="plus" />
              </button>
            </li>
          )
        const ally = card.kind === 'ally'
        const moving = ally && dragging === card.unit.id
        return (
          <li
            key={ally ? rootOf(card.unit.id) : card.at}
            data-slot={ally || undefined}
            data-compact={(!ally && i >= compactFrom) || undefined}
            data-drop={ally && card.slot === targetSlot ? targetKind : undefined}
          >
            <ActionButton
              card={card}
              phase={phase}
              controls={controls}
              setPanel={setPanel}
              trace={path?.links[i]}
              expanded={selected === card}
              state={moving ? 'dragging' : active === card ? 'acting' : undefined}
              spent={i < now}
            />
          </li>
        )
      })}
    </ol>
  )
})

function allyLabel(
  { turn, unit, effects, helpers, damage, turnDamage }: AllyCard,
  restarted: boolean
) {
  const skill = skillText(unit.ops, effects)
  const when = restarted ? '前回、' : ''
  const total = damage ? `。${when}直接攻撃で敵に合計${damage}ダメージ` : ''
  const detail = turnDamage ? `。${when}このターンの内訳は${turnDamage}` : ''
  const wiser = isGrown(unit.id) ? '（ひらめき済み）' : ''
  return `${turn}番目 ${actionName(unit)}${wiser}。${skill}${effectsText(effects, helpers)}${total}${detail}`
}

type ButtonProps = Controls & {
  card: ActionCard
  trace?: CardLink
  expanded: boolean
  state?: 'dragging' | 'acting'
  spent: boolean
}

// An acting card changes on each move. Keep the other cards' status icons,
// descriptions and pointer bindings intact until those cards change too.
const ActionButton = memo(function ActionButton({
  card,
  trace,
  expanded,
  state,
  spent,
  phase,
  controls,
  setPanel
}: ButtonProps) {
  const common = {
    'data-state': state,
    'data-spent': spent || undefined,
    'data-idle': (phase === 'done' && card.planned) || undefined,
    style: {
      '--role': card.kind === 'ally' ? roles[card.unit.role].color : undefined,
      '--steps': trace === 'dim' ? undefined : trace?.step
    } as React.CSSProperties,
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': expanded,
    'aria-controls': expanded ? 'bdb-unit-panel' : undefined,
    disabled: phase === 'play'
  }

  if (card.kind === 'foe') {
    const { at, move, effects, helpers } = card
    const label = `${move.form.name}「${actionName(move.act)}」。${foeSkill(move)}`
    const timing = card.planned ? '行動予定' : '行動'
    return (
      <button
        type="button"
        className="bdb-card is-foe"
        data-foe-at={at}
        {...common}
        data-blocked={move.blocked}
        aria-label={`敵の${timing}　${foeTiming(at)}、${label}${effectsText(effects, helpers)}`}
        title={label}
        onClick={() => setPanel(expanded ? null : { kind: 'enemy', at })}
      >
        <CardContents card={effects} helpers={helpers} trace={trace} ops={move.act.ops}>
          <FoeFace art={move.form.art} />
          {move.shots && <span className="bdb-card__number">×{move.shots}</span>}
          <span
            className="bdb-card__name"
            data-long={move.act.name.length > 4 ? move.act.name.length : undefined}
          >
            {move.act.name}
          </span>
        </CardContents>
      </button>
    )
  }

  const { unit, turn, damage, slot, effects, helpers } = card
  return (
    <button
      type="button"
      className="bdb-card"
      data-unit={unit.id}
      {...common}
      aria-label={allyLabel(card, phase === 'plan')}
      {...controls(slot)}
    >
      <CardContents
        card={effects}
        helpers={helpers}
        trace={trace}
        ops={damage ? undefined : unit.ops}
      >
        <span className="bdb-card__number">{turn}</span>
        <Sprite id={unit.id} />
        <span
          className="bdb-card__name"
          data-long={nameLength(unit) > 4 ? nameLength(unit) : undefined}
          data-grown={isGrown(unit.id) || undefined}
        >
          <UnitName unit={unit} />
        </span>
        {damage ? <span className="bdb-card__dealt">{damage}</span> : null}
      </CardContents>
    </button>
  )
})
