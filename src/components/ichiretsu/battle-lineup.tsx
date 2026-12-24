import {
  memo,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState
} from 'react'
import { actionName, foeSkill, foeTiming, skillText } from '#/lib/ichiretsu/describe'
import { type DropTarget, dropIndex, dropTarget, reorder } from '#/lib/ichiretsu/lineup'
import type { Stage } from '#/lib/ichiretsu/stages'
import type { ActionCard, AllyCard, FoeCard, LineupCard } from '#/lib/ichiretsu/timeline'
import { roles } from '#/lib/ichiretsu/units'
import type { Panel } from './battle'
import { Icon } from './icon'
import { EffectStrip, effectsText } from './lineup-effects'
import { FoeSprite, Sprite } from './sprite'
import type { BattleModel } from './use-battle'

type Drag = { id: string; x: number; y: number; target: DropTarget | null; removing: boolean }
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

type CardsProps = CardControls & {
  dragging?: string
  targetSlot?: number
  targetKind?: DropTarget['kind']
  setDrag: (drag: Drag | null) => void
  cards: LineupCard[]
  active?: ActionCard
  order: string[]
  picking: boolean
  phase: BattleModel['state']['phase']
}

export function BattleLineup({
  stage,
  model,
  selected,
  lineRef,
  change,
  setPanel,
  fight
}: CardControls & {
  stage: Stage
  model: LineupModel
  fight: () => void
}) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const { order, state, mode, cards, active, setRound, skip } = model
  const { phase, round } = state
  const picking = stage.pool.length > stage.pick
  const loading = mode === 'loading'
  // A new form can add another attack. Keep the field visible even with 20 allies.
  const narrowRows = Math.min(4, Math.ceil(cards.length / (cards.length > 18 ? 7 : 6)))
  const wideRows = Math.ceil(cards.length / 10)
  return (
    <>
      <section
        className="hi-lineup"
        aria-label="編成と戦闘"
        style={
          {
            '--wide': Math.ceil(cards.length / wideRows),
            '--narrow': Math.ceil(cards.length / narrowRows),
            '--wide-rows': wideRows,
            '--narrow-rows': narrowRows
          } as React.CSSProperties
        }
      >
        <div className="hi-linebar">
          <h2>行動順</h2>
          {picking && (
            <span>
              {order.length}/{stage.pick}人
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
                  {i + 1}周目
                </button>
              ))}
            </div>
          )}
          {state.phase === 'done' && state.result.dealt > 0 && (
            <span className="hi-damage-key">
              敵へのダメージ{stage.battle.rounds > 1 && '（全周合計）'}
            </span>
          )}
        </div>
        <div className="hi-tools">
          {phase !== 'play' && (
            <>
              <button
                type="button"
                className="hi-tool"
                disabled={order.join() === stage.first.join()}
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
                <Icon name="book" /> 流れ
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
            </>
          )}
        </div>

        <Cards
          dragging={drag?.id}
          targetSlot={drag?.target?.index}
          targetKind={drag?.target?.kind}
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
        <div className="hi-actions">
          <button type="button" className="hi-button is-quiet" onClick={() => setPanel('hint')}>
            <Icon name="lantern" />
            ヒント
          </button>
          {phase === 'play' ? (
            <button type="button" className="hi-button hi-fight" onClick={skip}>
              結果へ
            </button>
          ) : (
            <button
              type="button"
              className="hi-button hi-fight"
              onClick={fight}
              disabled={loading || !order.length}
            >
              <Icon name="sword" />
              {phase === 'done' ? '再戦' : '戦う'}
            </button>
          )}
        </div>
      </section>
      {/* The floating sprite must sit above the inspector, outside the isolated card grid. */}
      {drag ? (
        <>
          {drag.removing && <div className="hi-removal" aria-hidden="true" />}
          <div
            className="hi-ghost"
            style={{
              left: `clamp(34px, ${drag.x}px, 100% - 34px)`,
              top: `max(130px, ${drag.y}px)`
            }}
            aria-hidden="true"
          >
            <Sprite id={drag.id} />
            {drag.removing && <b>外す</b>}
          </div>
        </>
      ) : null}
    </>
  )
}

// Keep pointer coordinates and HP out of this list. Only the drop indicator
// and acting card change while dragging and during playback, respectively.
const Cards = memo(function Cards({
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
  const press = useRef({ x: 0, y: 0, moved: false })
  useEffect(() => {
    const line = lineRef.current
    if (active && line && line.scrollHeight > line.clientHeight)
      line.querySelector('[data-state="acting"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, lineRef])

  function stepBy(from: number, step: number) {
    const index = from + step
    if (index >= 0 && index < order.length) change(reorder(order, from, { index, kind: 'swap' }))
  }

  function startDrag(event: ReactPointerEvent) {
    if (event.button || !event.isPrimary || phase === 'play') return
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { x: event.clientX, y: event.clientY, moved: false }
  }

  function dragCard(event: ReactPointerEvent, from: number) {
    if (!event.isPrimary || phase === 'play') return
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { clientX: x, clientY: y } = event
    const start = press.current
    const id = order[from]
    if (!start.moved) {
      if (Math.hypot(x - start.x, y - start.y) < 7) return
      start.moved = true
      if (selected?.kind === 'ally' && selected.unit.id !== id) setPanel({ unit: id })
    }

    // Keep the targets still until release, even when crossing several rows.
    const slots = Array.from(lineRef.current?.querySelectorAll('[data-slot]') ?? [], (slot) =>
      slot.getBoundingClientRect()
    )
    const target = dropTarget(slots, order.length, x, y)
    const moved = target && dropIndex(from, target) !== from
    // A fixed party has no bench to go to. The heading above the cards absorbs small overshoots.
    const top = event.currentTarget.closest('.hi-lineup')?.getBoundingClientRect().top ?? 0
    const removing = picking && !target && y < top
    if (event.type === 'pointerup') {
      setDrag(null)
      if (removing) change(order.filter((member) => member !== id))
      else if (moved) change(reorder(order, from, target))
    } else {
      setDrag({ id, x, y, target: moved ? target : null, removing })
    }
  }

  function foeButton(card: FoeCard) {
    const { at, move, effects: action } = card
    const expanded = card === selected
    const label = `${move.form.name}「${actionName(move.act)}」。${foeSkill(move)}`
    return (
      <li key={at}>
        <button
          type="button"
          className="hi-card is-foe"
          data-foe-at={at}
          data-state={active === card ? 'acting' : undefined}
          data-blocked={move.blocked}
          aria-label={`敵の${phase === 'done' ? '行動' : '行動予定'}　${foeTiming(at)}、${label}${effectsText(action)}`}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          aria-controls={expanded ? 'hi-unit-panel' : undefined}
          title={label}
          disabled={phase === 'play'}
          onClick={() => setPanel(expanded ? null : { enemy: at })}
        >
          <span className="hi-card__face">
            <FoeSprite art={move.form.art} />
            <span
              className="hi-card__name"
              data-long={move.act.name.length > 4 ? move.act.name.length : undefined}
            >
              {move.act.name}
            </span>
          </span>
          <EffectStrip card={action} selected={selected?.effects} ops={move.act.ops} />
        </button>
      </li>
    )
  }

  function allyButton(card: AllyCard) {
    const { slot: i, unit: member, turn: at, effects: action, damage: dealt } = card
    const { id } = member
    const expanded = card === selected
    return (
      <li key={id} data-slot data-drop={targetSlot === i ? targetKind : undefined}>
        <button
          type="button"
          className="hi-card"
          data-state={dragging === id ? 'dragging' : active === card ? 'acting' : undefined}
          style={{ '--role': roles[member.role].color } as React.CSSProperties}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          aria-controls={expanded ? 'hi-unit-panel' : undefined}
          aria-label={`${at}番目 ${actionName(member)}。${skillText(member.ops)}${effectsText(action)}${dealt ? `。敵に合計${dealt}ダメージ` : ''}`}
          disabled={phase === 'play'}
          onPointerDown={startDrag}
          onPointerMove={(event) => dragCard(event, i)}
          onPointerUp={(event) => dragCard(event, i)}
          onLostPointerCapture={() => setDrag(null)}
          onClick={(event) => {
            if (!press.current.moved || event.detail === 0) setPanel(expanded ? null : { unit: id })
          }}
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
            if (!step || phase === 'play') return
            event.preventDefault()
            stepBy(i, step)
          }}
        >
          <span className="hi-card__face">
            <span className="hi-card__number">{at}</span>
            <Sprite id={id} />
            <span className="hi-card__name" data-long={member.name.length > 4 || undefined}>
              {member.name}
            </span>
            {dealt ? <span className="hi-card__dealt">{dealt}</span> : null}
          </span>
          <EffectStrip
            card={action}
            selected={selected?.effects}
            ops={dealt ? undefined : member.ops}
          />
        </button>
      </li>
    )
  }
  return (
    <ol ref={lineRef} className="hi-line" aria-label="行動順">
      {cards.map((card) => {
        if (card.kind === 'foe') return foeButton(card)
        if (card.kind === 'ally') return allyButton(card)
        return (
          <li key={`empty-${card.slot}`} className="hi-slot" data-slot>
            <button
              type="button"
              disabled={phase === 'play'}
              aria-label="味方を追加"
              onClick={() => setPanel('roster')}
            >
              ＋
            </button>
          </li>
        )
      })}
    </ol>
  )
})
