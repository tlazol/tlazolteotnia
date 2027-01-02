import { useCallback, useState } from 'react'
import { type StatusValue, statusText } from '#/lib/buff-de-buff/describe'
import type { FoeTiming } from '#/lib/buff-de-buff/foe-turns'
import { levelOf } from '#/lib/buff-de-buff/trek'
import { chargesAttack, defeatLesson } from '#/lib/buff-de-buff/tutorial'
import { BattleBar, BattleField } from './battle-field'
import { Inspector, useInspector } from './battle-inspector'
import { BattleLineup } from './battle-lineup'
import { Defeat, TrekVictory, Victory } from './battle-result'
import { Caption } from './caption'
import { Flow } from './flow'
import { markLabel, type StatusList } from './lineup-effects'
import { Glossary } from './parts'
import { CarriedRelics } from './relic'
import { Roster } from './roster'
import { Bubble, Coach, hasLight, Spotlight, useTutorial } from './tutorial'
import { type BattleProps, useBattle } from './use-battle'
import { FoeInfo, RecordBook, Sheet, Window } from './windows'

export type Panel =
  | null
  | { kind: 'flow' | 'foe' | 'hint' | 'relics' | 'result' | 'roster' }
  | { kind: 'unit'; id: string }
  | { kind: 'enemy'; at: FoeTiming }
  | { kind: 'record'; index: number }

export function BattleScreen(props: BattleProps) {
  const { save, update, leave, go, trek } = props
  const [panel, setPanel] = useState<Panel>(null)
  // The ally just moved. Its reach shows on the cards without opening the details.
  const [placed, setPlaced] = useState<string>()
  // The order wiped by one tap. Any other edit gives it up.
  const [wiped, setWiped] = useState<string[]>()
  const [statusList, setStatusList] = useState<StatusList | null>(null)
  const openStatus = (status: StatusValue) =>
    setStatusList({
      title: markLabel(status),
      entries: [{ id: status.id, text: statusText(status) }]
    })
  const [nudges, setNudges] = useState(0)
  const model = useBattle(props, () => {
    setStatusList(null)
    setPanel({ kind: 'result' })
  })
  const { state, hud, refs, stage, timeline, lineup, change: changeOrder } = model
  const { phase, round, order } = state
  const { step, held, finish } = useTutorial(stage.id, !!save.best[stage.id], order)
  const { result } = timeline
  const undo = wiped?.join() === order.join() ? undefined : wiped
  // The bubble about the roster stands inside it.
  const spot = step && step.id !== 'members' && !panel && phase !== 'play' ? step.id : undefined
  const lit = !!spot && hasLight(spot)
  const openPanel = useCallback(
    (next: Panel) => {
      setPlaced(undefined)
      setPanel(next)
      const kind = next?.kind
      if (kind === 'foe' || kind === 'hint' || kind === 'roster') finish(kind)
      if (kind === 'unit' || kind === 'enemy') finish(kind)
      if (next?.kind === 'unit' && next.id === 'shieldbearer') finish('shield')
    },
    [finish]
  )
  const { selected, lineRef, leaveInspector } = useInspector(lineup.cards, panel, openPanel)
  const close = () => setPanel(null)

  const change = useCallback(
    (next: string[]) => {
      if (selected && (selected.kind === 'foe' || !next.includes(selected.unit.id))) setPanel(null)
      setPlaced(undefined)
      setWiped(undefined)
      finish('intro')
      finish('goal')
      if (chargesAttack(next)) finish('charge')
      changeOrder(next)
    },
    [changeOrder, finish, selected]
  )
  // Clearing the party and then resetting it still leads back to the order made by hand.
  const wipe = useCallback(
    (next: string[]) => {
      change(next)
      setWiped(wiped ?? order)
    },
    [change, wiped, order]
  )
  const { setRound } = lineup
  const showRound = useCallback(
    (next: number) => {
      if (selected?.kind === 'foe') setPanel(null)
      if (next > 0) finish('round')
      setRound(next)
    },
    [setRound, finish, selected]
  )

  function clearDetails() {
    setPlaced(undefined)
    setPanel(null)
    setStatusList(null)
  }

  function fight() {
    clearDetails()
    if (held) setNudges(nudges + 1)
    else model.fight()
  }

  const lost = state.phase === 'done' && !state.result.won
  function restart() {
    clearDetails()
    model.restart()
  }
  const [command, press] = trek?.command
    ? [trek.command, trek.next]
    : lost
      ? ['やり直す', restart]
      : [phase === 'done' ? '再戦' : '戦う', fight]

  return (
    <main
      ref={refs.screen}
      className="bdb-battle"
      data-chapter={stage.chapter + 1}
      data-phase={phase}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          !event.target.closest('dialog, button, .bdb-lineup')
        ) {
          setPlaced(undefined)
          if (selected) leaveInspector(null)
          // A lost player taps around in the dark.
          if (lit && !event.target.closest('.bdb-coach')) setNudges(nudges + 1)
        }
      }}
    >
      <div className="bdb-scenery" />
      <BattleBar
        stage={stage}
        save={save}
        update={update}
        leave={leave}
        trek={trek}
        openRelics={() => openPanel({ kind: 'relics' })}
      />
      <Caption active={lineup.active} />

      <BattleField
        refs={refs}
        battle={stage.battle}
        level={trek && levelOf(trek.run)}
        hud={hud}
        order={order}
        fallback={lineup.mode === 'fallback'}
        onFoe={() => openPanel({ kind: 'foe' })}
        onPick={openStatus}
      />
      <BattleLineup
        stage={stage}
        model={lineup}
        selected={selected}
        placed={placed}
        place={setPlaced}
        lineRef={lineRef}
        change={change}
        wipe={wipe}
        undo={undo}
        showRound={showRound}
        setPanel={openPanel}
        fight={press}
        command={command}
        held={held}
        ready={step?.id === 'fight'}
        pausing={!!trek}
      />
      {spot && lit && <Spotlight spot={spot} drag={step?.drag} />}
      {step && spot && (
        <Coach
          // Every new text makes an entrance.
          key={step.text}
          spot={spot}
          text={step.text}
          nudges={nudges}
          close={step.waits ? undefined : () => finish(spot)}
        />
      )}

      {panel?.kind === 'foe' && <FoeInfo stage={stage} initial={hud.form} close={close} />}
      {panel?.kind === 'hint' && (
        <Window title="ヒント" close={close}>
          <p>{stage.hint}</p>
        </Window>
      )}
      {panel?.kind === 'relics' && trek && (
        <Sheet title="形見" close={close} className="bdb-draft">
          <ul className="bdb-draft__list">
            <CarriedRelics trek={trek.run} />
          </ul>
        </Sheet>
      )}
      {selected && (
        <Inspector
          card={selected}
          timeline={timeline}
          onOpenStatuses={setStatusList}
          statusOpen={!!statusList}
          leave={leaveInspector}
        />
      )}
      {panel?.kind === 'record' && result && (
        <RecordBook
          log={result.log}
          actors={timeline.actors}
          battle={stage.battle}
          initial={panel.index}
          close={close}
        />
      )}
      {panel?.kind === 'flow' && (
        <Flow timeline={timeline} round={round} onPick={openStatus} close={close} />
      )}
      {panel?.kind === 'roster' && (
        <Roster
          pool={stage.pool}
          order={order}
          limit={stage.pick}
          guide={
            step?.id === 'members' && <Bubble text={step.text} close={() => finish('members')} />
          }
          change={change}
          wipe={wipe}
          undo={undo}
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
      {panel?.kind === 'result' &&
        state.phase === 'done' &&
        (state.result.won && trek ? (
          <TrekVictory
            result={state.result}
            maxHp={stage.battle.hp}
            spoils={trek.spoils}
            close={close}
            next={trek.next}
          />
        ) : state.result.won ? (
          <Victory
            stage={stage}
            order={order}
            save={save}
            go={go}
            leave={leave}
            close={close}
            turns={state.result.turns}
            record={state.record}
          />
        ) : (
          <Defeat
            stage={stage}
            result={state.result}
            lesson={defeatLesson(stage.id, order)}
            close={close}
            command={command}
            press={press}
            openRecord={() => setPanel({ kind: 'record', index: state.result.turns - 1 })}
            openHint={() => openPanel({ kind: 'hint' })}
          />
        ))}
    </main>
  )
}
