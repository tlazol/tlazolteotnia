import { useCallback, useState } from 'react'
import {
  actionName,
  foeSkill,
  foeTiming,
  type StatusValue,
  skillText,
  statusText
} from '#/lib/ichiretsu/describe'
import type { FoeTiming } from '#/lib/ichiretsu/lineup'
import { BattleBar, BattleField } from './battle-field'
import { Inspector, useInspector } from './battle-inspector'
import { BattleLineup } from './battle-lineup'
import { Defeat, Victory } from './battle-result'
import { Flow } from './flow'
import { markLabel } from './lineup-effects'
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
  | 'roster'
  | { unit: string }
  | { enemy: FoeTiming }
  | { record: number }

export function BattleScreen(props: BattleProps) {
  const { stage, save, update, leave, go } = props
  const { step, finish } = useTutorial(stage.id, !!save.best[stage.id])
  // Let the player open the enemy's details when that is what the tutorial teaches.
  const [panel, setPanel] = useState<Panel>(step?.id === 'foe' ? null : 'foe')
  const [status, setStatus] = useState<StatusValue | null>(null)
  const model = useBattle(props, () => {
    setStatus(null)
    setPanel('result')
  })
  const { state, hud, refs, mode, order, timeline, active, change: changeOrder } = model
  const { phase, round } = state
  const { result, final } = timeline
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
    setStatus(null)
    model.fight()
  }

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
      <BattleBar stage={stage} save={save} update={update} leave={leave} />
      <div className="hi-caption" aria-live="polite">
        {active ? (
          <p>
            <b>
              {active.kind === 'foe'
                ? `${foeTiming(active.at)}　${active.move.form.name}「${actionName(active.move.act)}」`
                : `${active.turn}番目　${actionName(active.unit)}`}
            </b>
            {active.kind === 'foe' ? foeSkill(active.move) : skillText(active.unit.ops)}
          </p>
        ) : result && !result.won ? (
          <>
            <b>敗北　{result.turns}ターン</b>
            <button type="button" className="hi-tool" onClick={() => setPanel({ record: 0 })}>
              戦闘記録
            </button>
            <button type="button" className="hi-tool" onClick={() => setPanel('result')}>
              戦闘結果
            </button>
          </>
        ) : !order.length ? (
          <p>「編成」か空き枠の「＋」で味方を追加してください。</p>
        ) : null}
      </div>

      <BattleField
        refs={refs}
        battle={stage.battle}
        hud={hud}
        order={order}
        fallback={mode === 'fallback'}
        onFoe={() => openPanel('foe')}
        onPick={setStatus}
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

      {panel === 'foe' && <FoeInfo battle={stage.battle} initial={hud.form} close={close} />}
      {panel === 'hint' && (
        <Window title="ヒント" close={close}>
          <p>{stage.hint}</p>
        </Window>
      )}
      {selected && (
        <Inspector
          card={selected}
          result={result}
          picking={stage.pool.length > stage.pick}
          onPick={setStatus}
          statusOpen={!!status}
          leave={leaveInspector}
          remove={(id) => {
            leaveInspector(null)
            changeOrder(order.filter((member) => member !== id))
          }}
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
        <Flow timeline={timeline} round={round} onPick={setStatus} close={close} />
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
      {status && (
        <Window title={markLabel(status)} close={() => setStatus(null)}>
          <Glossary entries={[{ id: status.id, text: statusText(status) }]} />
        </Window>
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
            turns={state.result.turns}
            record={state.record}
          />
        ) : (
          <Defeat
            stage={stage}
            result={state.result}
            finalMove={final?.move}
            close={close}
            openRecord={() => setPanel({ record: 0 })}
          />
        ))}
    </main>
  )
}
