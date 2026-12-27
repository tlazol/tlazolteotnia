import { memo, type ReactNode, type RefObject, useMemo } from 'react'
import { moveNote } from '#/lib/buff-de-buff/helpers'
import type { Stage } from '#/lib/buff-de-buff/stages'
import { type ActionCard, type LineupCard, phoneLineup } from '#/lib/buff-de-buff/timeline'
import type { Panel } from './battle'
import { Icon } from './icon'
import { LineupCards } from './lineup-cards'
import { Sprite, UnitFace } from './sprite'
import type { LineupModel } from './use-battle'
import { type Drag, useLineupEdit } from './use-lineup-edit'

type LineupProps = {
  lineRef: RefObject<HTMLOListElement | null>
  selected?: ActionCard
  placed?: string
  place: (id?: string) => void
  change: (next: string[]) => void
  /** Replaces the whole order at once, and keeps the old one as `undo`. */
  wipe: (next: string[]) => void
  undo?: string[]
  showRound: (next: number) => void
  setPanel: (panel: Panel) => void
  stage: Stage
  model: LineupModel
  /** What the main button does and says while nothing is being played. */
  fight: () => void
  command: string
  held: boolean
  ready: boolean
  /** The battle waits after every round for the order of the next, so there is only one to show. */
  pausing: boolean
}

export function BattleLineup({
  stage,
  model,
  selected,
  placed,
  place,
  lineRef,
  change,
  wipe,
  undo,
  showRound,
  setPanel,
  fight,
  command,
  held,
  ready,
  pausing
}: LineupProps) {
  const { order, past, phase, mode, cards, active, skip } = model
  const picking = stage.pool.length > stage.pick
  const loading = mode === 'loading'
  const grid = useMemo(() => lineupGrid(cards), [cards])
  const { drag, controls } = useLineupEdit({
    lineRef,
    order,
    picking,
    playing: phase === 'play',
    selected: selected?.kind === 'ally' ? selected.unit.id : undefined,
    inspect: setPanel,
    change,
    place
  })
  const target = drag?.drop?.kind === 'remove' ? null : drag?.drop
  return (
    <>
      <section
        className="bdb-lineup"
        aria-label="編成と戦闘"
        style={grid.style}
        data-dense={grid.dense || undefined}
      >
        <LineupTools
          stage={stage}
          model={model}
          picking={picking}
          change={change}
          wipe={wipe}
          undo={undo}
          showRound={showRound}
          setPanel={setPanel}
          placed={selected ? undefined : placed}
          pausing={pausing}
        />
        <LineupCards
          compactFrom={grid.compactFrom}
          dragging={drag?.id}
          targetSlot={target?.index}
          targetKind={target?.kind}
          controls={controls}
          lineRef={lineRef}
          cards={cards}
          selected={selected}
          placed={placed}
          active={active}
          phase={phase}
          resumed={past.length > 0}
          setPanel={setPanel}
        />
        {phase === 'play' ? (
          <button type="button" className="bdb-button is-quiet bdb-go" onClick={skip}>
            <Icon name="skip" /> <span>結果へ</span>
          </button>
        ) : (
          <button
            type="button"
            className="bdb-button bdb-go"
            onClick={fight}
            disabled={loading || !order.length}
            // Still answers a tap, so that the tutorial can say what to do first.
            aria-disabled={held || undefined}
            data-ready={ready || undefined}
          >
            {command}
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
  picking,
  change,
  wipe,
  undo,
  showRound,
  setPanel,
  placed,
  pausing
}: Omit<LineupProps, 'lineRef' | 'selected' | 'place' | 'fight' | 'command' | 'held' | 'ready'> & {
  picking: boolean
}) {
  const { order, past, phase, round } = model
  const { rounds } = stage.battle
  const first = past.at(-1) ?? stage.first
  const atStart = order.length === first.length && order.every((id, i) => id === first[i])
  // The way back takes the place of a button that has nothing left to do.
  const back = atStart ? undo : undefined
  return (
    <>
      <div className="bdb-linebar">
        <h2>行動順</h2>
        {picking && (
          <span className="bdb-linebar__count">
            <b>{order.length}</b>/{stage.pick}人
          </span>
        )}
        {pausing && (
          <p className="bdb-rounds">
            <span>
              <b>{round + 1}</b>/{rounds}周目
            </span>
          </p>
        )}
        {!pausing && rounds > 1 && (
          <div className="bdb-rounds">
            {Array.from({ length: rounds }, (_, i) => (
              <button
                key={i}
                type="button"
                disabled={phase === 'play'}
                aria-pressed={round === i}
                aria-label={`${i + 1}周目`}
                onClick={() => showRound(i)}
              >
                {/* Many rounds leave room for one label. */}
                <b>{i + 1}</b>
                {(rounds < 3 || round === i) && '周目'}
              </button>
            ))}
          </div>
        )}
        {phase !== 'play' && model.cards.some((card) => card.kind === 'ally' && card.damage) && (
          <span className="bdb-damage-key">
            {past.length > 0 && phase === 'plan'
              ? 'ここまでの直接攻撃'
              : `${phase === 'plan' ? '前回の' : ''}直接攻撃${rounds > 1 ? '（全周）' : ''}`}
          </span>
        )}
        {!order.length && (
          <p className="bdb-linebar__empty">「編成」か「＋」で味方を追加してください。</p>
        )}
        <MovedNote cards={model.cards} placed={placed}>
          {phase === 'plan' && past.length > 0 && atStart && (
            <span>ここで{picking && '編成と'}行動順を変えられる</span>
          )}
        </MovedNote>
      </div>
      <div className="bdb-commands">
        {phase !== 'play' && (
          <>
            {phase === 'done' && (
              <button
                type="button"
                className="bdb-tool"
                onClick={() => setPanel({ kind: 'result' })}
              >
                <Icon name="record" /> 結果
              </button>
            )}
            <button
              type="button"
              className="bdb-tool"
              disabled={atStart && !back}
              aria-label={
                back ? '行動順を元に戻す' : past.length ? '前の周の行動順に戻す' : '初期配置に戻す'
              }
              onClick={() => (back ? change(back) : wipe(first))}
            >
              <Icon name={back ? 'undo' : 'reset'} />{' '}
              {back ? '元に戻す' : past.length ? '前の順番' : '初期配置'}
            </button>
            <button
              type="button"
              className="bdb-tool"
              disabled={!order.length}
              aria-label="戦闘の流れ"
              onClick={() => setPanel({ kind: 'flow' })}
            >
              <Icon name="flow" /> 流れ
            </button>
            {picking && (
              <button
                type="button"
                className="bdb-tool bdb-reserves"
                onClick={() => setPanel({ kind: 'roster' })}
              >
                <Icon name="party" /> 編成
              </button>
            )}
            {stage.hint && (
              <button
                type="button"
                className="bdb-tool bdb-hint"
                onClick={() => setPanel({ kind: 'hint' })}
              >
                <Icon name="hint" /> ヒント
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
})

/** Says in words what the ally just moved does from the new place. Until then, whatever else
 * there is to say. */
function MovedNote({
  cards,
  placed,
  children
}: {
  cards: LineupCard[]
  placed?: string
  children: ReactNode
}) {
  const party = cards.filter((card) => card.kind === 'ally')
  const card = party.find(({ unit }) => unit.id === placed)
  const note =
    card?.effects &&
    moveNote(
      card.unit,
      card.effects,
      party.map(({ unit }) => unit)
    )
  // The empty element stays, so that a screen reader hears the next text.
  return (
    <p className="bdb-moved" role="status">
      {note ? (
        <span key={note.map(({ text }) => text).join('')}>
          <UnitFace id={card.unit.id} />
          <span>{note.map(({ text, strong }) => (strong ? <b key={text}>{text}</b> : text))}</span>
        </span>
      ) : (
        children
      )}
    </p>
  )
}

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
      {removing && <div className="bdb-removal" aria-hidden="true" />}
      <div
        className="bdb-ghost"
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
