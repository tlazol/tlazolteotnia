import { useEffect, useLayoutEffect, useRef } from 'react'
import type { StatusValue } from '#/lib/ichiretsu/describe'
import type { Result } from '#/lib/ichiretsu/engine'
import type { ActionCard, LineupCard } from '#/lib/ichiretsu/timeline'
import type { Panel } from './battle'
import { EffectIcons } from './lineup-effects'
import { FoeTurnDetail, UnitDetail } from './parts'

// Store only the identity. The selected unit can move or change effects while
// its inspector stays open, including when the player switches rounds.
function inspectedCard(cards: LineupCard[], panel: Panel): ActionCard | undefined {
  if (!panel || typeof panel === 'string') return
  if ('unit' in panel)
    return cards.find((c): c is ActionCard => c.kind === 'ally' && c.unit.id === panel.unit)
  if ('enemy' in panel)
    return cards.find((c): c is ActionCard => c.kind === 'foe' && c.at === panel.enemy)
}

export function useInspector(cards: LineupCard[], panel: Panel, setPanel: (panel: Panel) => void) {
  const lineRef = useRef<HTMLOListElement>(null)
  const selected = inspectedCard(cards, panel)
  const returnTo = useRef<ActionCard | undefined>(undefined)

  // The inspector unmounts before a modal opens, so the browser cannot
  // restore focus to the button inside it. Return to the same lineup slot
  // even if the player replaced the ally or left the slot empty.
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
  result,
  picking,
  onPick,
  statusOpen,
  leave,
  remove
}: {
  card: ActionCard
  result?: Result
  picking: boolean
  onPick: (status: StatusValue) => void
  statusOpen: boolean
  leave: (panel: Panel) => void
  remove: (id: string) => void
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
  const icons = <EffectIcons marks={effects?.marks} onPick={onPick} />
  return (
    <div className="hi-inspector">
      <dialog open id="hi-unit-panel" className="hi-window hi-unit-panel" aria-label="技の詳細">
        <button
          type="button"
          className="hi-tool hi-unit-panel__close"
          onClick={() => leave(null)}
          aria-label="閉じる"
        >
          ✕
        </button>
        {card.kind === 'foe' ? (
          <>
            <FoeTurnDetail key={card.at} at={card.at} move={card.move} icons={icons} />
            <button type="button" className="hi-tool" onClick={() => leave('foe')}>
              敵の情報
            </button>
          </>
        ) : (
          <>
            <UnitDetail key={card.unit.id} unit={card.unit} icons={icons}>
              {!!effects?.usedFoeDebuffs.length && (
                <div className="hi-detail__debuffs hi-note">
                  技に影響する敵のデバフ
                  <EffectIcons marks={effects.usedFoeDebuffs} onPick={onPick} />
                </div>
              )}
              {result?.log.map(
                (item, i) =>
                  item.slot === card.slot && (
                    <button
                      type="button"
                      key={i}
                      className="hi-tool"
                      onClick={() => leave({ record: i })}
                    >
                      {i + 1}ターン目の記録
                    </button>
                  )
              )}
            </UnitDetail>
            {picking && (
              <div className="hi-edits">
                <button type="button" className="hi-tool" onClick={() => remove(card.unit.id)}>
                  外す
                </button>
                <button
                  type="button"
                  className="hi-tool"
                  onClick={() => leave({ bench: card.unit.id })}
                >
                  編成
                </button>
              </div>
            )}
          </>
        )}
      </dialog>
    </div>
  )
}
