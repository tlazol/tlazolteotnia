import { useCallback, useEffect, useState } from 'react'
import { type StatusValue, statusText } from '#/lib/ichiretsu/describe'
import type { FoeTiming } from '#/lib/ichiretsu/lineup'
import { BattleBar, BattleField } from './battle-field'
import { Inspector, useInspector } from './battle-inspector'
import { BattleLineup } from './battle-lineup'
import { Defeat, Victory } from './battle-result'
import { Caption } from './caption'
import { Comparison } from './comparison'
import { Flow } from './flow'
import { markLabel, type StatusList } from './lineup-effects'
import { Glossary } from './parts'
import { Bubble, Coach, useTutorial } from './tutorial'
import { type BattleProps, useBattle } from './use-battle'
import { FoeInfo, RecordBook, Roster, Window } from './windows'

export type Panel =
  | null
  | 'flow'
  | 'foe'
  | 'hint'
  | 'result'
  | 'compare'
  | 'roster'
  | { unit: string }
  | { enemy: FoeTiming }
  | { record: number }

export function BattleScreen(props: BattleProps) {
  const { stage, save, update, leave, go } = props
  const { step, finish } = useTutorial(stage.id, !!save.best[stage.id])
  const [panel, setPanel] = useState<Panel>(null)
  const [statusList, setStatusList] = useState<StatusList | null>(null)
  const openStatus = (status: StatusValue) =>
    setStatusList({
      title: markLabel(status),
      entries: [{ id: status.id, text: statusText(status) }]
    })
  const model = useBattle(props, () => {
    setStatusList(null)
    setPanel('result')
  })
  const { state, hud, refs, mode, order, timeline, active, change: changeOrder } = model
  const { phase, round } = state
  const { result } = timeline
  const previous = state.phase === 'play' ? undefined : state.previous
  const compare = previous ? () => setPanel('compare') : undefined
  const detail = typeof panel === 'object' ? panel : null
  const openPanel = useCallback(
    (next: Panel) => {
      setPanel(next)
      if (next === 'foe' || next === 'roster') finish(next)
      else if (next && typeof next === 'object' && 'unit' in next) finish('unit')
    },
    [finish]
  )
  const { selected, lineRef, leaveInspector } = useInspector(model.cards, panel, openPanel)
  const close = () => setPanel(null)

  const change = useCallback(
    (next: string[]) => {
      if (selected && (selected.kind === 'foe' || !next.includes(selected.unit.id))) setPanel(null)
      finish('move')
      changeOrder(next)
    },
    [changeOrder, finish, selected]
  )

  function fight() {
    setPanel(null)
    setStatusList(null)
    model.fight()
  }

  // As on the other screens, Enter takes the main command while nothing is focused.
  useEffect(() => {
    function start(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || document.activeElement !== document.body) return
      if (document.querySelector('.hi dialog[open]')) return
      refs.screen.current?.querySelector<HTMLElement>('.hi-go')?.click()
    }
    addEventListener('keydown', start)
    return () => removeEventListener('keydown', start)
  }, [refs.screen])

  return (
    <main
      ref={refs.screen}
      className="hi-battle"
      data-chapter={stage.chapter + 1}
      data-phase={phase}
      onClick={(event) => {
        if (
          selected &&
          event.target instanceof Element &&
          !event.target.closest('dialog, button, .hi-lineup')
        )
          leaveInspector(null)
      }}
    >
      <div className="hi-scenery" />
      <BattleBar stage={stage} save={save} update={update} leave={leave} />
      <Caption active={active} />

      <BattleField
        refs={refs}
        battle={stage.battle}
        hud={hud}
        order={order}
        fallback={mode === 'fallback'}
        onFoe={() => openPanel('foe')}
        onPick={openStatus}
      />
      <BattleLineup
        stage={stage}
        model={model}
        selected={selected}
        lineRef={lineRef}
        change={change}
        setPanel={openPanel}
        fight={fight}
      />
      {step && step.id !== 'members' && !panel && phase !== 'play' && (
        <Coach spot={step.id} text={step.text} close={() => finish(step.id)} />
      )}

      {panel === 'foe' && <FoeInfo stage={stage} initial={hud.form} close={close} />}
      {panel === 'hint' && (
        <Window title="ヒント" close={close}>
          <p>{stage.hint}</p>
        </Window>
      )}
      {selected && (
        <Inspector
          card={selected}
          result={result}
          onOpenStatuses={setStatusList}
          statusOpen={!!statusList}
          leave={leaveInspector}
        />
      )}
      {detail && 'record' in detail && result && (
        <RecordBook
          log={result.log}
          order={order}
          battle={stage.battle}
          initial={detail.record}
          close={close}
        />
      )}
      {panel === 'flow' && (
        <Flow timeline={timeline} round={round} onPick={openStatus} close={close} />
      )}
      {panel === 'roster' && (
        <Roster
          pool={stage.pool}
          order={order}
          limit={stage.pick}
          guide={
            step?.id === 'members' && <Bubble text={step.text} close={() => finish('members')} />
          }
          change={change}
          close={() => {
            finish('members')
            close()
          }}
        />
      )}
      {statusList && (
        <Window title={statusList.title} close={() => setStatusList(null)}>
          <Glossary entries={statusList.entries} />
        </Window>
      )}
      {panel === 'compare' && previous && (
        <Comparison
          previous={previous}
          order={order}
          current={state.phase === 'done' ? state.current : undefined}
          restore={() => {
            change(previous.order)
            close()
          }}
          close={() => setPanel(result ? 'result' : null)}
        />
      )}
      {panel === 'result' &&
        state.phase === 'done' &&
        (state.result.won ? (
          <Victory
            stage={stage}
            order={order}
            save={save}
            go={go}
            leave={leave}
            close={close}
            turns={state.result.turns}
            record={state.record}
            compare={compare}
          />
        ) : (
          <Defeat
            stage={stage}
            result={state.result}
            compare={compare}
            left={state.current.left}
            close={close}
            openRecord={() => setPanel({ record: state.result.turns - 1 })}
            openHint={() => setPanel('hint')}
          />
        ))}
    </main>
  )
}
