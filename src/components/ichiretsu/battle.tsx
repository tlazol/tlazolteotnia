import { createClientOnlyFn } from '@tanstack/react-start'
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { skillText } from '#/lib/ichiretsu/describe'
import {
  type BattleEvent,
  type Result,
  type Snapshot,
  simulate,
  type TurnLog
} from '#/lib/ichiretsu/engine'
import { type DropTarget, dropTarget, reorder } from '#/lib/ichiretsu/lineup'
import { encodeLine, type Save } from '#/lib/ichiretsu/save'
import type { BattleScene } from '#/lib/ichiretsu/scene.client'
import { playEnd, playEvent, wakeSound } from '#/lib/ichiretsu/sound'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import type { StatusId } from '#/lib/ichiretsu/statuses'
import { getUnit, roles } from '#/lib/ichiretsu/units'
import { Icon } from './icon'
import { Glossary, HealthBar, StatusChips, UnitDetail } from './parts'
import { FoeSprite, Sprite } from './sprite'
import { FoeInfo, RecordBook, Roster, Window } from './windows'

const loadScene = createClientOnlyFn(() => import('#/lib/ichiretsu/scene.client'))

type Run = { order: string[]; result: Result }
type Phase = 'plan' | 'play' | 'done'
type Drag = { id: string; x: number; y: number; target: DropTarget | null }
type Panel = 'roster' | 'bench' | 'foe' | 'hint' | 'unit' | { record: number } | 'result'

function opening(stage: Stage): Snapshot {
  const [form] = stage.battle.forms
  return {
    hp: [stage.battle.hp, form.hp],
    statuses: [{ ...stage.battle.start }, { ...form.start }],
    form: 0,
    wait: form.acts[0]?.wait ?? 0,
    act: 0
  }
}

function applyEvent(hud: Snapshot, event: BattleEvent, stage: Stage): Snapshot {
  if (event.type === 'form') {
    const form = stage.battle.forms[event.form]
    return {
      ...hud,
      form: event.form,
      hp: [hud.hp[0], form.hp],
      statuses: [hud.statuses[0], { ...form.start }],
      wait: form.acts[0]?.wait ?? 0,
      act: 0
    }
  }
  if (event.type === 'hit' || event.type === 'hurt' || event.type === 'heal') {
    const hp: [number, number] = [...hud.hp]
    hp[event.team] = event.hp
    return { ...hud, hp }
  }
  if (event.type === 'status') {
    const next: Snapshot['statuses'] = [...hud.statuses]
    next[event.team] = { ...next[event.team], [event.status]: event.n }
    return { ...hud, statuses: next }
  }
  return hud
}

/** Turns on which the first body plans to act, if nothing interferes. */
function plannedActs(stage: Stage, turns: number) {
  const { acts } = stage.battle.forms[0]
  const found = new Map<number, string>()
  if (!acts.length) return found
  let at = 0
  for (let i = 0; at < turns; i++) {
    const act = acts[i % acts.length]
    at += act.wait
    if (at <= turns) found.set(at, act.name)
  }
  return found
}

const foeActIn = (turn: TurnLog) => {
  const event = turn.events.find((item) => item.type === 'act' && item.team === 1)
  return event?.type === 'act' ? event.name : undefined
}
const damageIn = (turn: TurnLog) =>
  turn.events.reduce(
    (sum, event) =>
      (event.type === 'hit' || event.type === 'hurt') && event.team === 1
        ? sum + event.amount
        : sum,
    0
  )

export function BattleScreen({
  stage,
  initial,
  save,
  update,
  leave,
  go
}: {
  stage: Stage
  initial: string[]
  save: Save
  update: (change: Partial<Save>) => void
  leave: () => void
  go: (stage: Stage) => void
}) {
  const [order, setOrder] = useState(initial)
  const [phase, setPhase] = useState<Phase>('plan')
  const [hud, setHud] = useState(() => opening(stage))
  const [turn, setTurn] = useState(0)
  const [last, setLast] = useState<Run | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [record, setRecord] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [status, setStatus] = useState<StatusId | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [shareUrl, setShareUrl] = useState('')
  const [toast, setToast] = useState('')
  const [fallback, setFallback] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLOListElement>(null)
  const press = useRef({ x: 0, y: 0, moved: false })
  const orderRef = useRef(order)
  const sceneRef = useRef<BattleScene | null>(null)
  const speed = useRef({ value: save.speed })
  const token = useRef(0)
  const sound = useRef(save.sound)
  speed.current.value = save.speed
  sound.current = save.sound

  const picking = stage.pool.length > stage.pick
  const chapterIndex = stage.chapter
  const current = stage.battle.forms[hud.form]

  // ---- The stage in 3D ---------------------------------------------------------
  useEffect(() => {
    let gone = false
    void loadScene()
      .then(({ createBattleScene }) => {
        if (gone || !canvasRef.current || !overlayRef.current) return
        const scene = createBattleScene(canvasRef.current, overlayRef.current, speed.current)
        sceneRef.current = scene
        scene.setTheme(chapterIndex)
        void scene.setFoe(stage.battle.forms[0].art)
        scene.preload(stage.battle.forms.map((form) => form.art))
        scene.setLine(orderRef.current.map(getUnit))
      })
      // Without WebGL the cards, numbers and records still work.
      .catch(() => {
        if (!gone) setFallback(true)
      })
    return () => {
      gone = true
      token.current++
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    orderRef.current = order
    sceneRef.current?.setLine(order.map(getUnit))
  }, [order])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  function backToPlan() {
    if (phase === 'plan') return
    token.current++
    setPhase('plan')
    setHud(opening(stage))
    setTurn(0)
    void sceneRef.current?.setFoe(stage.battle.forms[0].art)
    sceneRef.current?.reset()
  }

  function change(next: string[]) {
    backToPlan()
    setOrder(next)
    update({ orders: { ...save.orders, [stage.id]: next } })
  }

  // ---- Running a battle ----------------------------------------------------------
  async function fight() {
    if (!order.length) return
    if (sound.current) wakeSound()
    backToPlan()
    const units = order.map(getUnit)
    const result = simulate(
      stage.battle,
      units,
      true,
      units.map((unit) => unit.name)
    )
    const mine = ++token.current
    setPhase('play')
    setPanel(null)
    setSelected(null)
    setStatus(null)
    setLast({ order, result })
    setHud(opening(stage))
    const scene = sceneRef.current
    void scene?.setFoe(stage.battle.forms[0].art)
    scene?.reset()
    const artOf = (form: number) => stage.battle.forms[form].art
    for (const [i, item] of result.log.entries()) {
      if (token.current !== mine) return
      setTurn(i + 1)
      if (item.slot === 0 && i) scene?.newRound()
      for (const event of item.events) {
        if (token.current !== mine) return
        if (sound.current) playEvent(event)
        setHud((before) => applyEvent(before, event, stage))
        if (scene) await scene.show(event, artOf)
        else await new Promise((resolve) => setTimeout(resolve, 120 / speed.current.value))
      }
      if (token.current !== mine) return
      setHud(item.after)
      await scene?.endTurn(item.slot)
    }
    if (token.current === mine) void conclude({ order, result }, mine)
  }

  async function conclude(run: Run, mine: number) {
    const { result } = run
    const final = result.log[result.log.length - 1]
    setHud(final.after)
    setTurn(result.turns)
    if (sound.current) playEnd(result.won)
    if (result.won) {
      const best = save.best[stage.id]
      const better = !best || result.turns < best
      setRecord(better && !!best)
      if (better) update({ best: { ...save.best, [stage.id]: result.turns } })
    }
    const scene = sceneRef.current
    void scene?.setFoe(stage.battle.forms[final.after.form].art)
    await scene?.finish(result.won)
    if (token.current !== mine) return
    setStatus(null)
    setPhase('done')
    setPanel('result')
  }

  function skip() {
    if (phase !== 'play' || !last) return
    const mine = ++token.current
    sceneRef.current?.reset()
    void conclude(last, mine)
  }

  // ---- Arranging the line ---------------------------------------------------------
  function stepBy(from: number, step: number) {
    const index = from + step
    if (index >= 0 && index < order.length) change(reorder(order, from, { index, kind: 'swap' }))
  }

  function select(id: string) {
    setSelected((before) => (before === id ? null : id))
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
    if (!start.moved && Math.hypot(x - start.x, y - start.y) < 7) return
    start.moved = true

    // Keep the targets still until release, even when crossing several rows.
    const slots = Array.from(lineRef.current?.querySelectorAll('[data-slot]') ?? [], (slot) =>
      slot.getBoundingClientRect()
    )
    const target = dropTarget(slots, order.length, x, y)
    const next = target ? reorder(order, from, target) : order
    if (event.type === 'pointerup') {
      setDrag(null)
      if (next !== order) change(next)
    } else {
      setDrag({ id: order[from], x, y, target: next === order ? null : target })
    }
  }

  async function share() {
    const url = `${location.origin}${location.pathname}#${encodeLine(stage.id, order)}`
    try {
      await navigator.clipboard.writeText(url)
      setPanel(null)
      setToast('編成のリンクをコピーしました')
    } catch {
      setPanel(null)
      setShareUrl(url)
    }
  }

  // ---- What the cards show ----------------------------------------------------------
  const total = order.length * stage.battle.rounds
  const planned = useMemo(() => plannedActs(stage, total), [stage, total])
  const foeActs = useMemo(() => {
    if (!last || phase !== 'done') return null
    const found = new Map<number, string>()
    last.result.log.forEach((item, i) => {
      const name = foeActIn(item)
      if (name) found.set(i + 1, name)
    })
    return found
  }, [last, phase])
  const damage = useMemo(() => {
    const sums = new Map<string, number>()
    if (last && phase === 'done')
      for (const item of last.result.log)
        sums.set(last.order[item.slot], (sums.get(last.order[item.slot]) ?? 0) + damageIn(item))
    return sums
  }, [last, phase])

  const columns = (max: number) => {
    const slots = picking ? stage.pick : order.length
    const rows = Math.ceil(slots / max)
    return Math.ceil(slots / rows)
  }
  const unit = selected && order.includes(selected) ? getUnit(selected) : null
  const slot = unit ? order.indexOf(unit.id) : -1
  const acting = phase === 'play' && turn ? getUnit(order[(turn - 1) % order.length]) : null
  const close = () => setPanel(null)
  const next = stages[stages.findIndex((item) => item.id === stage.id) + 1]
  const nextAct = current.acts[hud.act]
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)
  const best = save.best[stage.id]
  const nextSpeed = save.speed === 4 ? 1 : save.speed * 2

  return (
    <main
      className="hi-battle"
      data-chapter={stage.chapter + 1}
      data-phase={phase}
      data-crowd={stage.pick > 12 || undefined}
    >
      <header className="hi-bar">
        <button type="button" className="hi-tool" onClick={leave}>
          ‹ 面を選ぶ
        </button>
        <h1>
          <small>{stage.id}</small> {stage.name}
        </h1>
        <div className="hi-bar__tools">
          <button
            type="button"
            className="hi-tool"
            aria-label={`戦闘速度 ${save.speed}倍。次は${nextSpeed}倍`}
            onClick={() => update({ speed: nextSpeed })}
          >
            <Icon name="speed" />
            {save.speed}倍
          </button>
          <button
            type="button"
            className="hi-tool"
            aria-label="効果音"
            aria-pressed={save.sound}
            onClick={() => {
              if (!save.sound) wakeSound()
              update({ sound: !save.sound })
            }}
          >
            <Icon name={save.sound ? 'sound' : 'mute'} />
          </button>
        </div>
      </header>

      <div className="hi-field">
        <canvas ref={canvasRef} aria-hidden="true" tabIndex={-1} />
        {fallback && (
          <div className="hi-fallback">
            <FoeSprite art={current.art} />
            <div>
              {order.map((id) => (
                <Sprite key={id} id={id} />
              ))}
            </div>
          </div>
        )}
        <div className="hi-field__pops" ref={overlayRef} aria-hidden="true" />
        <div className="hi-plate is-foe">
          <button type="button" className="hi-plate__name" onClick={() => setPanel('foe')}>
            {current.name} ›
          </button>
          {stage.battle.forms.length > 1 ? (
            <span
              className="hi-forms"
              role="img"
              aria-label={`全${stage.battle.forms.length}形態のうち第${hud.form + 1}形態`}
            >
              {stage.battle.forms.map((form, i) => (
                <i
                  key={form.name}
                  data-state={i < hud.form ? 'gone' : i === hud.form ? 'now' : ''}
                />
              ))}
            </span>
          ) : null}
          <HealthBar value={hud.hp[1]} max={current.hp} label="敵のHP" />
          <StatusChips amounts={hud.statuses[1]} onPick={setStatus} />
          {phase !== 'done' && nextAct && hud.hp[1] > 0 ? (
            <p className="hi-next">
              <span>
                あと<b>{hud.wait}</b>手
              </span>{' '}
              <span>{nextAct.name}</span>
            </p>
          ) : null}
        </div>
        <div className="hi-plate is-party">
          <span className="hi-plate__name">味方</span>
          <HealthBar value={hud.hp[0]} max={stage.battle.hp} label="味方のHP" />
          <StatusChips amounts={hud.statuses[0]} onPick={setStatus} />
        </div>
      </div>

      <section
        className="hi-deck"
        aria-label="編成と戦闘"
        style={
          {
            '--wide': columns(10),
            '--narrow': columns(stage.pick > 12 ? 7 : stage.pick > 8 ? 6 : 5)
          } as React.CSSProperties
        }
      >
        <div className="hi-lineup">
          <div className="hi-linebar">
            <h2>行動順</h2>
            {picking && (
              <span>
                {order.length}/{stage.pick}人
                {stage.battle.rounds > 1 && `・${stage.battle.rounds}周`}
              </span>
            )}
            {phase === 'play' ? (
              <b>{turn}手目</b>
            ) : (
              <>
                <button
                  type="button"
                  className="hi-tool"
                  disabled={order.join() === stage.first.join()}
                  aria-label="初期配置に戻す"
                  onClick={() => {
                    change(stage.first)
                    setSelected(null)
                  }}
                >
                  初期配置
                </button>
                <button
                  type="button"
                  className="hi-tool"
                  disabled={!order.length}
                  onClick={() => setPanel('roster')}
                >
                  技一覧
                </button>
                {picking && (
                  <button
                    type="button"
                    className="hi-tool hi-reserves"
                    onClick={() => setPanel('bench')}
                  >
                    編成
                  </button>
                )}
              </>
            )}
          </div>
          <ol ref={lineRef} className="hi-line" aria-label="行動する順番">
            {Array.from({ length: Math.max(order.length, picking ? stage.pick : 0) }, (_, i) => {
              const id = order[i]
              if (!id)
                return (
                  <li key={`empty-${i}`} className="hi-slot" data-slot>
                    <button
                      type="button"
                      disabled={phase === 'play'}
                      aria-label="味方を追加"
                      onClick={() => setPanel('bench')}
                    >
                      ＋
                    </button>
                  </li>
                )
              const member = getUnit(id)
              const rounds = Array.from(
                { length: stage.battle.rounds },
                (_, r) => i + 1 + r * order.length
              )
              const marks = rounds
                .map((at) => (foeActs ?? planned).get(at))
                .filter((name): name is string => !!name)
              const dealt = damage.get(id)
              return (
                <li
                  key={id}
                  data-slot
                  data-drop={drag?.target?.index === i ? drag.target.kind : undefined}
                >
                  <button
                    type="button"
                    className="hi-card"
                    data-state={[
                      selected === id ? 'selected' : '',
                      drag?.id === id ? 'dragging' : '',
                      phase === 'play' && (turn - 1) % order.length === i ? 'acting' : ''
                    ].join(' ')}
                    style={{ '--role': roles[member.role].color } as React.CSSProperties}
                    aria-pressed={selected === id}
                    aria-label={`${i + 1}番目 ${member.name}。${skillText(member.ops)}${dealt ? `。敵に合計${dealt}ダメージ` : ''}`}
                    disabled={phase === 'play'}
                    onPointerDown={startDrag}
                    onPointerMove={(event) => dragCard(event, i)}
                    onPointerUp={(event) => dragCard(event, i)}
                    onLostPointerCapture={() => setDrag(null)}
                    onClick={(event) => {
                      if (!press.current.moved || event.detail === 0) select(id)
                    }}
                    onKeyDown={(event) => {
                      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
                      if (!step || phase === 'play') return
                      event.preventDefault()
                      setSelected(id)
                      stepBy(i, step)
                    }}
                  >
                    <span className="hi-card__number">{i + 1}</span>
                    <Sprite id={id} />
                    <span className="hi-card__name" data-long={member.name.length > 4 || undefined}>
                      {member.name}
                    </span>
                    {dealt ? <span className="hi-card__dealt">{dealt}</span> : null}
                  </button>
                  {marks.length ? (
                    <span
                      className="hi-foe-mark"
                      data-sure={foeActs ? true : undefined}
                      title={`${foeActs ? '敵の行動' : '敵の行動予定'}　${marks.join('、')}`}
                    >
                      敵
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </div>
        <div className="hi-command">
          <div className="hi-message" aria-live="polite">
            {acting ? (
              <>
                <b>{acting.name}</b>
                <p>{skillText(acting.ops)}</p>
              </>
            ) : unit ? (
              <>
                <p>
                  <b>{unit.name}</b>　{skillText(unit.ops)}
                </p>
                <div className="hi-edits">
                  <button
                    type="button"
                    className="hi-tool"
                    disabled={slot === 0}
                    onClick={() => stepBy(slot, -1)}
                  >
                    ‹ 前へ
                  </button>
                  <button
                    type="button"
                    className="hi-tool"
                    disabled={slot === order.length - 1}
                    onClick={() => stepBy(slot, 1)}
                  >
                    後ろへ ›
                  </button>
                  {picking && (
                    <button
                      type="button"
                      className="hi-tool"
                      onClick={() => {
                        change(order.filter((id) => id !== unit.id))
                        setSelected(null)
                      }}
                    >
                      外す
                    </button>
                  )}
                  <button type="button" className="hi-tool" onClick={() => setPanel('unit')}>
                    技の詳細
                  </button>
                </div>
              </>
            ) : phase === 'done' && last ? (
              <>
                <p>
                  <b>
                    {last.result.won ? '勝利' : '敗北'}　{last.result.turns}手
                  </b>
                  {last.result.dealt > 0 && (
                    <span className="hi-note hi-damage-key">
                      敵へのダメージ{stage.battle.rounds > 1 && '（全周合計）'}
                    </span>
                  )}
                </p>
                <div className="hi-edits">
                  <button type="button" className="hi-tool" onClick={() => setPanel({ record: 0 })}>
                    戦闘記録
                  </button>
                  <button type="button" className="hi-tool" onClick={() => setPanel('result')}>
                    戦闘結果
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {order.length ? stage.lead : '「編成」か空き枠の「＋」で味方を追加してください。'}
                </p>
                {stage.id === '1-1' && (
                  <p className="hi-note">味方を選んで技を確認。ドラッグで並べ替え。</p>
                )}
              </>
            )}
          </div>
          <div className="hi-actions">
            <button type="button" className="hi-button is-quiet" onClick={() => setPanel('foe')}>
              敵の情報
            </button>
            <button type="button" className="hi-button is-quiet" onClick={() => setPanel('hint')}>
              <Icon name="bulb" />
              ヒント
            </button>
            {phase === 'play' ? (
              <button type="button" className="hi-button" onClick={skip}>
                結果へ
              </button>
            ) : (
              <button type="button" className="hi-button" onClick={fight} disabled={!order.length}>
                <Icon name="sword" />
                {phase === 'done' ? '再戦' : '戦う'}
              </button>
            )}
          </div>
        </div>
      </section>

      {panel === 'foe' && <FoeInfo battle={stage.battle} initial={hud.form} close={close} />}
      {panel === 'hint' && (
        <Window title="ヒント" close={close}>
          <p>{stage.hint}</p>
        </Window>
      )}
      {panel === 'unit' && unit && (
        <Window title="技の詳細" close={close}>
          <UnitDetail unit={unit}>
            {phase === 'done' &&
              last &&
              last.result.log.map(
                (item, i) =>
                  item.slot === slot && (
                    <button
                      type="button"
                      key={i}
                      className="hi-tool"
                      onClick={() => setPanel({ record: i })}
                    >
                      {i + 1}手目の記録
                    </button>
                  )
              )}
          </UnitDetail>
        </Window>
      )}
      {panel && typeof panel === 'object' && last && (
        <RecordBook
          log={last.result.log}
          order={last.order}
          battle={stage.battle}
          initial={panel.record}
          close={close}
        />
      )}
      {(panel === 'bench' || panel === 'roster') && (
        <Roster
          pool={panel === 'bench' ? stage.pool : undefined}
          order={order}
          limit={stage.pick}
          selected={selected}
          change={(next, id) => {
            change(next)
            setSelected(id)
          }}
          close={close}
        />
      )}
      {status && (
        <Window title="状態の効果" close={() => setStatus(null)}>
          <Glossary ids={[status]} />
        </Window>
      )}
      {panel === 'result' && last && (
        <Window title={last.result.won ? '勝利' : '敗北'} close={close}>
          {last.result.won ? (
            <dl className="hi-result">
              <div>
                <dt>今回</dt>
                <dd>{last.result.turns}手</dd>
              </div>
              <div>
                <dt>{record ? '自己ベスト更新' : '自己ベスト'}</dt>
                <dd>{best}手</dd>
              </div>
              <div>
                <dt>作者の記録</dt>
                <dd>{stage.best}手</dd>
              </div>
            </dl>
          ) : (
            <div className="hi-defeat">
              <p>
                {last.result.end === 'fell'
                  ? `${last.result.turns}手目に味方のHPが0になった。`
                  : `${last.result.turns}手で味方の行動が終了。`}
              </p>
              <p>
                敵の残りHP{stage.battle.forms.length > 1 && '（全形態）'}{' '}
                <span>
                  <b>{Math.round(whole * (1 - last.result.progress))}</b> / {whole}
                </span>
              </p>
            </div>
          )}
          <div className="hi-result__actions">
            <button
              type="button"
              className="hi-button"
              onClick={last.result.won && next ? () => go(next) : close}
            >
              {last.result.won && next ? '次の面へ' : '並べ替える'}
            </button>
            <button
              type="button"
              className="hi-button is-quiet"
              onClick={() => setPanel({ record: 0 })}
            >
              戦闘記録
            </button>
            {last.result.won && (
              <button type="button" className="hi-button is-quiet" onClick={share}>
                リンクをコピー
              </button>
            )}
          </div>
        </Window>
      )}
      {shareUrl && (
        <Window title="編成のリンク" close={() => setShareUrl('')}>
          <p>リンクを開くと、この面と並び順を再現できます。</p>
          <input
            type="text"
            className="hi-share"
            aria-label="編成のリンク"
            readOnly
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </Window>
      )}
      {drag ? (
        <div
          className="hi-ghost"
          style={{ left: `clamp(34px, ${drag.x}px, 100% - 34px)`, top: drag.y }}
          aria-hidden="true"
        >
          <Sprite id={drag.id} />
        </div>
      ) : null}
      {toast ? (
        <p className="hi-toast" role="status">
          {toast}
        </p>
      ) : null}
    </main>
  )
}
