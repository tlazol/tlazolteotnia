import { useEffect, useLayoutEffect, useRef } from 'react'
import { rootOf } from '#/lib/buff-de-buff/growth'
import type { ActionCard, LineupCard, Timeline } from '#/lib/buff-de-buff/timeline'
import type { Panel } from './battle'
import { Icon } from './icon'
import { EffectIcons, type StatusList } from './lineup-effects'
import { FoeTurnDetail, UnitDetail } from './parts'

// Store only the identity. The selected unit can move or change effects while
// its inspector stays open, including when the player switches rounds.
function inspectedCard(cards: LineupCard[], panel: Panel): ActionCard | undefined {
  if (panel?.kind === 'unit')
    return cards.find((c): c is ActionCard => c.kind === 'ally' && c.unit.id === panel.id)
  if (panel?.kind === 'enemy')
    return cards.find((c): c is ActionCard => c.kind === 'foe' && c.at === panel.at)
}

export function useInspector(cards: LineupCard[], panel: Panel, setPanel: (panel: Panel) => void) {
  const lineRef = useRef<HTMLOListElement>(null)
  const selected = inspectedCard(cards, panel)
  const returnTo = useRef<ActionCard | undefined>(undefined)

  // The inspector unmounts before a modal opens, so the browser cannot
  // restore focus to the button inside it. Return to the lineup card instead.
  function leaveInspector(next: Panel) {
    returnTo.current = selected
    setPanel(next)
  }
  useLayoutEffect(() => {
    const card = returnTo.current
    if (panel || !card) return
    returnTo.current = undefined
    const line = lineRef.current
    const button =
      card.kind === 'ally'
        ? line?.querySelectorAll<HTMLButtonElement>('[data-slot] button')[card.slot]
        : line?.querySelector<HTMLButtonElement>(`[data-foe-at="${card.at}"]`)
    button?.focus()
  }, [panel])

  return { lineRef, selected, leaveInspector }
}

export function Inspector({
  card,
  timeline: { result, actors },
  onOpenStatuses,
  statusOpen,
  leave
}: {
  card: ActionCard
  timeline: Timeline
  onOpenStatuses: (list: StatusList) => void
  statusOpen: boolean
  leave: (panel: Panel) => void
}) {
  // A non-modal dialog leaves focus on the cards so arrow keys still work.
  useEffect(() => {
    if (statusOpen) return
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      leave(null)
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [statusOpen, leave])

  const { effects } = card
  const icons = effects && (
    <EffectIcons title="かかっているバフ・デバフ" marks={effects.marks} onOpen={onOpenStatuses} />
  )
  return (
    <dialog
      open
      id="bdb-unit-panel"
      className="bdb-inspector"
      data-side={card.kind}
      aria-label="技の詳細"
    >
      <button
        type="button"
        className="bdb-tool bdb-close"
        onClick={() => leave(null)}
        aria-label="閉じる"
      >
        <Icon name="close" />
      </button>
      {card.kind === 'foe' ? (
        <FoeTurnDetail key={card.at} at={card.at} move={card.move} icons={icons} />
      ) : (
        <UnitDetail key={card.unit.id} unit={card.unit} effects={effects} icons={icons}>
          {!!effects?.usedFoeStatuses.length && (
            <div className="bdb-detail__foe-effects bdb-note">
              技に影響する敵の状態
              <EffectIcons
                title="技に影響する敵の状態"
                marks={effects.usedFoeStatuses}
                onOpen={onOpenStatuses}
              />
            </div>
          )}
          {card.turnDamage && (
            <p className="bdb-detail__damage">
              {card.planned && '前回、'}
              {card.turn}ターン目の敵へのダメージ　{card.turnDamage}
            </p>
          )}
          {result?.log.map(
            (_, i) =>
              rootOf(actors[i].id) === rootOf(card.unit.id) && (
                <button
                  type="button"
                  key={i}
                  className="bdb-tool"
                  onClick={() => leave({ kind: 'record', index: i })}
                >
                  {i + 1}ターン目の記録
                </button>
              )
          )}
        </UnitDetail>
      )}
    </dialog>
  )
}
