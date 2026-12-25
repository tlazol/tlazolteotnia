import { memo, type RefObject, useEffect, useMemo, useState } from 'react'
import { actionName, foeSkill, foeTiming, skillText } from '#/lib/ichiretsu/describe'
import type { DropTarget } from '#/lib/ichiretsu/lineup'
import type { Stage } from '#/lib/ichiretsu/stages'
import {
  type ActionCard,
  type AllyCard,
  type FoeCard,
  type LineupCard,
  phoneLineup
} from '#/lib/ichiretsu/timeline'
import { roles } from '#/lib/ichiretsu/units'
import type { Panel } from './battle'
import { Icon } from './icon'
import { CardContents, effectsText } from './lineup-effects'
import { FoeFace, Sprite } from './sprite'
import type { BattleModel } from './use-battle'
import { type Drag, useLineupEdit } from './use-lineup-edit'

type LineupModel = Pick<
  BattleModel,
  'order' | 'state' | 'mode' | 'cards' | 'active' | 'setRound' | 'skip'
>
type CardControls = {
  lineRef: RefObject<HTMLOListElement | null>
  selected?: ActionCard
  change: (next: string[]) => void
  setPanel: (panel: Panel) => void
}

type LineupProps = CardControls & {
  stage: Stage
  model: LineupModel
  fight: () => void
}

type CardsProps = CardControls &
  Pick<LineupModel, 'cards' | 'active' | 'order'> & {
    compactFrom: number
    dragging?: string
    targetSlot?: number
    targetKind?: DropTarget['kind']
    setDrag: (drag: Drag | null) => void
    picking: boolean
    phase: LineupModel['state']['phase']
  }

export function BattleLineup({
  stage,
  model,
  selected,
  lineRef,
  change,
  setPanel,
  fight
}: LineupProps) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const { order, state, mode, cards, active, skip } = model
  const { phase } = state
  const picking = stage.pool.length > stage.pick
  const loading = mode === 'loading'
  const grid = useMemo(() => lineupGrid(cards), [cards])
  const target = drag?.drop?.kind === 'remove' ? null : drag?.drop
  return (
    <>
      <section
        className="hi-lineup"
        aria-label="編成と戦闘"
        style={grid.style}
        data-dense={grid.dense || undefined}
      >
        <LineupTools
          stage={stage}
          model={model}
          selected={selected}
          picking={picking}
          change={change}
          setPanel={setPanel}
        />
        <Cards
          compactFrom={grid.compactFrom}
          dragging={drag?.id}
          targetSlot={target?.index}
          targetKind={target?.kind}
          setDrag={setDrag}
          lineRef={lineRef}
          cards={cards}
          selected={selected}
          active={active}
          order={order}
          picking={picking}
          phase={phase}
          change={change}
          setPanel={setPanel}
        />
        {phase === 'play' ? (
          <button type="button" className="hi-button is-quiet hi-go" onClick={skip}>
            <Icon name="skip" /> <span>結果へ</span>
          </button>
        ) : (
          <button
            type="button"
            className="hi-button hi-go"
            onClick={fight}
            disabled={loading || !order.length}
          >
            {phase === 'done' ? '再戦' : '戦う'}
          </button>
        )}
      </section>
      {/* The floating sprite must sit above the inspector, outside the isolated card grid. */}
      {drag && <DragPreview drag={drag} />}
    </>
  )
}

// Dragging only changes the floating sprite and the drop indicator.
const LineupTools = memo(function LineupTools({
  stage,
  model,
  selected,
  picking,
  change,
  setPanel
}: Omit<LineupProps, 'lineRef' | 'fight'> & { picking: boolean }) {
  const { order, state, setRound } = model
  const { phase, round } = state
  const atStart =
    order.length === stage.first.length && order.every((id, i) => id === stage.first[i])
  return (
    <>
      <div className="hi-linebar">
        <h2>行動順</h2>
        {picking && (
          <span className="hi-linebar__count">
            <b>{order.length}</b>/{stage.pick}人
          </span>
        )}
        {stage.battle.rounds > 1 && (
          <div className="hi-rounds">
            {Array.from({ length: stage.battle.rounds }, (_, i) => (
              <button
                key={i}
                type="button"
                disabled={phase === 'play'}
                aria-pressed={round === i}
                onClick={() => {
                  if (selected?.kind === 'foe') setPanel(null)
                  setRound(i)
                }}
              >
                <b>{i + 1}</b>周目
              </button>
            ))}
          </div>
        )}
        {state.phase === 'done' &&
          model.cards.some((card) => card.kind === 'ally' && card.damage) && (
            <span className="hi-damage-key">直接攻撃{stage.battle.rounds > 1 && '（全周）'}</span>
          )}
        {!order.length && (
          <p className="hi-linebar__empty">「編成」か「＋」で味方を追加してください。</p>
        )}
      </div>
      <div className="hi-commands">
        {phase !== 'play' && (
          <>
            {state.phase === 'done' && (
              <button type="button" className="hi-tool" onClick={() => setPanel('result')}>
                <Icon name="record" /> 結果
              </button>
            )}
            {state.phase === 'plan' && state.previous && (
              <button type="button" className="hi-tool" onClick={() => setPanel('compare')}>
                <Icon name="record" /> 前回
              </button>
            )}
            <button
              type="button"
              className="hi-tool"
              disabled={atStart}
              aria-label="初期配置に戻す"
              onClick={() => change(stage.first)}
            >
              <Icon name="reset" /> 初期配置
            </button>
            <button
              type="button"
              className="hi-tool"
              disabled={!order.length}
              aria-label="戦闘の流れ"
              onClick={() => setPanel('flow')}
            >
              <Icon name="flow" /> 流れ
            </button>
            {picking && (
              <button
                type="button"
                className="hi-tool hi-reserves"
                onClick={() => setPanel('roster')}
              >
                <Icon name="party" /> 編成
              </button>
            )}
            <button type="button" className="hi-tool" onClick={() => setPanel('hint')}>
              <Icon name="hint" /> ヒント
            </button>
          </>
        )}
      </div>
    </>
  )
})

function lineupGrid(cards: LineupCard[]) {
  const size = cards.length
  const wide = size > 12 ? 2 : 1
  const middle = Math.ceil(size / 9)
  const phone = phoneLineup(cards)
  return {
    dense: phone.rows >= 4,
    compactFrom: phone.fullRows * phone.columns,
    style: {
      '--wide': Math.ceil(size / wide),
      '--wide-rows': wide,
      '--middle': Math.ceil(size / middle),
      '--middle-rows': middle,
      '--narrow': phone.columns,
      '--narrow-rows': phone.rows,
      '--full-rows': phone.fullRows
    } as React.CSSProperties
  }
}

function DragPreview({ drag }: { drag: Drag }) {
  const removing = drag.drop?.kind === 'remove'
  return (
    <>
      {removing && <div className="hi-removal" aria-hidden="true" />}
      <div
        className="hi-ghost"
        style={{
          left: `clamp(4.8rem, ${drag.x}px, 100% - 4.8rem)`,
          top: `max(15rem, ${drag.y}px)`
        }}
        aria-hidden="true"
      >
        <Sprite id={drag.id} />
        {removing && <b>外す</b>}
      </div>
    </>
  )
}

// Keep pointer coordinates and HP out of this list. Only the drop indicator
// and acting card change while dragging and during playback, respectively.
const Cards = memo(function Cards({
  compactFrom,
  dragging,
  targetSlot,
  targetKind,
  setDrag,
  lineRef,
  cards,
  selected,
  active,
  order,
  picking,
  phase,
  change,
  setPanel
}: CardsProps) {
  const controls = useLineupEdit({
    lineRef,
    order,
    picking,
    playing: phase === 'play',
    selected: selected?.kind === 'ally' ? selected.unit.id : undefined,
    inspect: (unit) => setPanel(unit ? { unit } : null),
    change,
    setDrag
  })

  // Whoever has acted steps back into the dark.
  const now = active ? cards.indexOf(active) : 0
  useEffect(() => {
    const line = lineRef.current
    if (active && line && line.scrollHeight > line.clientHeight)
      line.querySelector('[data-state="acting"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, lineRef])

  // Animate in displayed order, skipping empty slots and absent enemy turns.
  const effects = selected?.effects
  const end = Math.max(...(effects?.grants.map(({ through }) => through) ?? []))
  const linked =
    effects && end > effects.index
      ? cards.filter(
          (card) =>
            card.kind !== 'empty' &&
            card.effects &&
            card.effects.index >= effects.index &&
            card.effects.index <= end
        )
      : []
  const hop = Math.min(180, 720 / Math.max(1, linked.length - 1))

  function cardState(card: ActionCard, index: number) {
    const expanded = card === selected
    const moving = card.kind === 'ally' && dragging === card.unit.id
    return {
      'data-state': moving ? 'dragging' : active === card ? 'acting' : undefined,
      'data-spent': index < now || undefined,
      style: {
        '--role': card.kind === 'ally' ? roles[card.unit.role].color : undefined,
        '--steps': linked.length ? linked.indexOf(card) : undefined
      } as React.CSSProperties,
      'aria-haspopup': 'dialog' as const,
      'aria-expanded': expanded,
      'aria-controls': expanded ? 'hi-unit-panel' : undefined,
      disabled: phase === 'play'
    }
  }

  function foeButton(card: FoeCard, index: number) {
    const { at, move, effects: action } = card
    const label = `${move.form.name}「${actionName(move.act)}」。${foeSkill(move)}`
    return (
      <li key={at} data-compact={index >= compactFrom || undefined}>
        <button
          type="button"
          className="hi-card is-foe"
          data-foe-at={at}
          {...cardState(card, index)}
          data-blocked={move.blocked}
          aria-label={`敵の${phase === 'done' ? '行動' : '行動予定'}　${foeTiming(at)}、${label}${effectsText(action)}`}
          title={label}
          onClick={() => setPanel(card === selected ? null : { enemy: at })}
        >
          <CardContents card={action} selected={effects} ops={move.act.ops}>
            <FoeFace art={move.form.art} />
            <span
              className="hi-card__name"
              data-long={move.act.name.length > 4 ? move.act.name.length : undefined}
            >
              {move.act.name}
            </span>
          </CardContents>
        </button>
      </li>
    )
  }

  function allyButton(card: AllyCard, index: number) {
    const { slot: i, unit: member, turn: at, effects: action, damage: dealt } = card
    const { id } = member
    return (
      <li key={id} data-slot data-drop={targetSlot === i ? targetKind : undefined}>
        <button
          type="button"
          className="hi-card"
          {...cardState(card, index)}
          aria-label={`${at}番目 ${actionName(member)}。${skillText(member.ops, action)}${effectsText(action)}${dealt ? `。直接攻撃で敵に合計${dealt}ダメージ` : ''}${card.turnDamage ? `。このターンの内訳は${card.turnDamage}` : ''}`}
          {...controls(i)}
        >
          <CardContents card={action} selected={effects} ops={dealt ? undefined : member.ops}>
            <span className="hi-card__number">{at}</span>
            <Sprite id={id} />
            <span className="hi-card__name" data-long={member.name.length > 4 || undefined}>
              {member.name}
            </span>
            {dealt ? <span className="hi-card__dealt">{dealt}</span> : null}
          </CardContents>
        </button>
      </li>
    )
  }
  return (
    <ol
      ref={lineRef}
      className="hi-line"
      aria-label="行動順"
      style={linked.length ? ({ '--hop': `${hop}ms` } as React.CSSProperties) : undefined}
    >
      {cards.map((card, i) => {
        if (card.kind === 'foe') return foeButton(card, i)
        if (card.kind === 'ally') return allyButton(card, i)
        return (
          <li key={`empty-${card.slot}`} className="hi-slot" data-slot>
            <button
              type="button"
              disabled={phase === 'play'}
              aria-label="味方を追加"
              onClick={() => setPanel('roster')}
            >
              <Icon name="plus" />
            </button>
          </li>
        )
      })}
    </ol>
  )
})
