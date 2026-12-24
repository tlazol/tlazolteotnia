import { createClientOnlyFn } from '@tanstack/react-start'
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  actionName,
  foeSkill,
  foeTiming,
  type StatusValue,
  skillText,
  statusText
} from '#/lib/ichiretsu/describe'
import {
  type BattleEvent,
  FOE,
  previewEffects,
  type Result,
  type Snapshot,
  simulate,
  type TurnLog,
  US
} from '#/lib/ichiretsu/engine'
import { omensOf } from '#/lib/ichiretsu/juice'
import {
  type DropTarget,
  dropTarget,
  type FoeTiming,
  type FoeTurn,
  foeTurns,
  reorder
} from '#/lib/ichiretsu/lineup'
import { lineupEffects, position } from '#/lib/ichiretsu/lineup-effects'
import { encodeLine, type Save, stageProgress } from '#/lib/ichiretsu/save'
import type { BattleScene } from '#/lib/ichiretsu/scene.client'
import { muteSound, playEnd, playEvent, playOmen, wakeSound } from '#/lib/ichiretsu/sound'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import { getUnit, roles } from '#/lib/ichiretsu/units'
import { Flow } from './flow'
import { Icon } from './icon'
import { EffectIcons, EffectStrip, effectsText, markLabel } from './lineup-effects'
import {
  activeStatuses,
  FoeTurnDetail,
  Glossary,
  HealthBar,
  StatusChips,
  UnitDetail
} from './parts'
import { FoeSprite, Sprite } from './sprite'
import { FoeInfo, RecordBook, Roster, Window } from './windows'

const loadScene = createClientOnlyFn(() => import('#/lib/ichiretsu/scene.client'))

type Run = { order: string[]; result: Result }
type Phase = 'plan' | 'play' | 'done'
type Drag = { id: string; x: number; y: number; target: DropTarget | null }
type FoeCard = { at: FoeTiming; move: FoeTurn }
type Panel =
  | 'flow'
  | 'foe'
  | 'hint'
  | 'result'
  | { unit: string }
  | FoeCard
  | { record: number }
  | { bench: string | null }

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
  const [round, setRound] = useState(0)
  const [foeActing, setFoeActing] = useState<FoeTiming | null>(null)
  const [last, setLast] = useState<Run | null>(null)
  const [panel, setPanel] = useState<Panel | null>('foe')
  const [record, setRecord] = useState(false)
  const [status, setStatus] = useState<StatusValue | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [shareUrl, setShareUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [loading, setLoading] = useState(true)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLElement>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const foeRef = useRef<HTMLDivElement>(null)
  const partyRef = useRef<HTMLDivElement>(null)
  const foeTargetRef = useRef<HTMLButtonElement>(null)
  const lineRef = useRef<HTMLOListElement>(null)
  const press = useRef({ x: 0, y: 0, moved: false })
  const orderRef = useRef(order)
  const sceneRef = useRef<BattleScene | null>(null)
  const speed = useRef({ value: save.speed })
  const token = useRef(0)
  const finishing = useRef(false)
  const cheered = useRef(false)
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
        const screen = screenRef.current
        const canvas = canvasRef.current
        const fx = fxRef.current
        const overlay = overlayRef.current
        const foeHud = foeRef.current
        const partyHud = partyRef.current
        const foeTarget = foeTargetRef.current
        if (gone || !screen || !canvas || !fx || !overlay || !foeHud || !partyHud || !foeTarget)
          return
        const scene = createBattleScene(
          { screen, canvas, fx, overlay, foeHud, partyHud, foeTarget },
          speed.current
        )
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
      .finally(() => {
        if (!gone) setLoading(false)
      })
    return () => {
      gone = true
      muteSound()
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
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2600)
    return () => clearTimeout(timer)
  }, [copied])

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
    if (enemy || (unit && !next.includes(unit.id))) setPanel(null)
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
    finishing.current = cheered.current = false
    setPhase('play')
    setPanel(null)
    setStatus(null)
    setLast({ order, result })
    setHud(opening(stage))
    const scene = sceneRef.current
    void scene?.setFoe(stage.battle.forms[0].art)
    scene?.reset()
    scene?.begin(stage.battle)
    const artOf = (form: number) => stage.battle.forms[form].art
    for (const [i, item] of result.log.entries()) {
      if (token.current !== mine) return
      setTurn(i + 1)
      setRound(Math.floor(i / order.length))
      setFoeActing(null)
      if (item.slot === 0 && i) scene?.newRound()
      const omens = omensOf(item, stage.battle, result.won && i === result.log.length - 1)
      scene?.startTurn(omens)
      let chain = 0
      for (const event of item.events) {
        if (token.current !== mine) return
        const land = () => {
          if (token.current !== mine) return
          if (event.type === 'act') chain = 0
          if (sound.current) {
            playEvent(event, speed.current.value, chain)
            const omen = event.type === 'act' && omens[event.team]
            if (omen && scene?.lively) playOmen(omen, speed.current.value)
          }
          if (event.type === 'hit') chain++
          if (event.type === 'act' && event.team === FOE)
            setFoeActing(event.final ? 'final' : i + 1)
          setHud((before) => applyEvent(before, event, stage))
        }
        if (scene) await scene.show(event, artOf, land)
        else {
          land()
          await new Promise((resolve) => setTimeout(resolve, 120 / speed.current.value))
        }
      }
      if (token.current !== mine) return
      setHud(item.after)
      await scene?.endTurn(item.slot, item.after)
    }
    if (token.current === mine) void conclude({ order, result }, mine)
  }

  async function conclude(run: Run, mine: number, skipped = false) {
    const { result } = run
    const final = result.log[result.log.length - 1]
    setHud(final.after)
    setTurn(result.turns)
    setRound(Math.floor((result.turns - 1) / run.order.length))
    // A skip during the victory animation must not replay the fanfare or
    // overwrite a new record with the same score.
    if (!finishing.current) {
      finishing.current = true
      if (result.won) {
        const best = save.best[stage.id]
        const better = !best || result.turns < best
        setRecord(better && !!best)
        if (better) update({ best: { ...save.best, [stage.id]: result.turns } })
      }
    }
    const cheer = () => {
      if (cheered.current || token.current !== mine) return
      cheered.current = true
      if (!sound.current) return
      if (skipped) {
        muteSound()
        wakeSound()
      }
      playEnd(result.won, speed.current.value)
    }
    const scene = sceneRef.current
    void scene?.setFoe(stage.battle.forms[final.after.form].art)
    if (scene) await scene.finish(result.won, skipped, cheer)
    else cheer()
    if (token.current !== mine) return
    setStatus(null)
    setPhase('done')
    setPanel('result')
  }

  function skip() {
    if (phase !== 'play' || !last) return
    const mine = ++token.current
    sceneRef.current?.reset()
    void conclude(last, mine, true)
  }

  // ---- Arranging the line ---------------------------------------------------------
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
      if (unit && unit.id !== id) setPanel({ unit: id })
    }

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
      setDrag({ id, x, y, target: next === order ? null : target })
    }
  }

  async function share() {
    const url = `${location.origin}${location.pathname}#${encodeLine(stage.id, order)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
      setShareUrl(url)
    }
  }

  // ---- What the cards show ----------------------------------------------------------
  // Keep the enemy cards on the same timeline as the effects, including delays
  // and form changes. Only show where the fight ended after playback.
  const forecast = useMemo(() => previewEffects(stage.battle, order.map(getUnit)), [stage, order])
  const log = phase === 'done' && last ? last.result.log : forecast
  const moves = useMemo(() => foeTurns(stage.battle, log.length, log), [stage, log])
  const effects = useMemo(() => lineupEffects(log), [log])
  const cards: (number | FoeCard)[] = []
  for (let i = 0; i < stage.pick; i++) {
    cards.push(i)
    const at = round * order.length + i + 1
    const move = moves.get(at)
    if (move && i < order.length) cards.push({ at, move })
  }
  const finalMove = moves.get('final')
  if (finalMove && round === stage.battle.rounds - 1) cards.push({ at: 'final', move: finalMove })
  const damage = useMemo(() => {
    const sums = new Map<string, number>()
    if (last && phase === 'done')
      for (const item of last.result.log)
        sums.set(last.order[item.slot], (sums.get(last.order[item.slot]) ?? 0) + damageIn(item))
    return sums
  }, [last, phase])

  // A new form can add another attack. Keep the field visible even with 20 allies.
  const narrowRows = Math.min(4, Math.ceil(cards.length / (cards.length > 18 ? 7 : 6)))
  const wideRows = Math.ceil(cards.length / 10)
  const detail = typeof panel === 'object' ? panel : null
  const unit = detail && 'unit' in detail ? getUnit(detail.unit) : null
  const slot = unit ? order.indexOf(unit.id) : -1
  const enemy = detail && 'move' in detail ? detail : null
  const inspecting = !!(unit || enemy)
  const foeEffects = (at: FoeTiming) =>
    effects[at === 'final' ? position(log.length, 'final') : position(at, FOE)]
  const selected = enemy
    ? foeEffects(enemy.at)
    : unit
      ? effects[position(round * order.length + slot + 1, US)]
      : undefined
  const acting = phase === 'play' && turn ? getUnit(order[(turn - 1) % order.length]) : null
  const foeMove = acting && foeActing ? moves.get(foeActing) : null
  const close = () => setPanel(null)
  const following = stages[stages.findIndex(({ id }) => id === stage.id) + 1]
  const next =
    last?.result.won && following && stageProgress(save.best).canPlay(following) ? following : null
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)
  const best = save.best[stage.id]
  const nextSpeed = save.speed === 4 ? 1 : save.speed * 2

  const activeCard = foeMove ?? acting
  useEffect(() => {
    const line = lineRef.current
    if (activeCard && line && line.scrollHeight > line.clientHeight)
      line.querySelector('[data-state="acting"]')?.scrollIntoView({ block: 'nearest' })
  }, [activeCard])

  function closeInspector() {
    lineRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus()
    setPanel(null)
  }

  // A non-modal dialog leaves focus on the cards so arrow keys still work.
  useEffect(() => {
    if (!inspecting || status) return
    function dismissInspector(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      closeInspector()
    }
    document.addEventListener('keydown', dismissInspector)
    return () => document.removeEventListener('keydown', dismissInspector)
  }, [inspecting, status])

  return (
    <main
      ref={screenRef}
      className="hi-battle"
      data-chapter={stage.chapter + 1}
      data-phase={phase}
      onClick={(event) => {
        if (
          inspecting &&
          event.target instanceof Element &&
          !event.target.closest('dialog, button, .hi-lineup')
        )
          closeInspector()
      }}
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
              if (save.sound) muteSound()
              else wakeSound()
              update({ sound: !save.sound })
            }}
          >
            <Icon name={save.sound ? 'sound' : 'mute'} />
          </button>
        </div>
      </header>

      <div className="hi-caption" aria-live="polite">
        {acting ? (
          <p>
            <b>
              {foeMove
                ? `${foeTiming(foeActing ?? turn)}　${foeMove.form.name}「${actionName(foeMove.act)}」`
                : `${turn}番目　${actionName(acting)}`}
            </b>
            {foeMove ? foeSkill(foeMove) : skillText(acting.ops)}
          </p>
        ) : phase === 'done' && last && !last.result.won ? (
          <>
            <b>敗北　{last.result.turns}ターン</b>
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

      <div className="hi-fx" ref={fxRef} aria-hidden="true" />
      <canvas className="hi-stage" ref={canvasRef} aria-hidden="true" tabIndex={-1} />
      <div className="hi-field">
        <div className="hi-field__enemy">
          <button
            type="button"
            ref={foeTargetRef}
            aria-label={`${current.name}の情報`}
            aria-haspopup="dialog"
            onClick={() => setPanel('foe')}
          >
            {fallback && <FoeSprite art={current.art} />}
          </button>
        </div>
        {fallback && (
          <div className="hi-fallback">
            {order.map((id) => (
              <Sprite key={id} id={id} />
            ))}
          </div>
        )}
        <div className="hi-field__pops" ref={overlayRef} aria-hidden="true" />
        <div className="hi-plate is-foe" ref={foeRef}>
          <StatusChips active={activeStatuses(FOE, hud.statuses[FOE])} onPick={setStatus} />
          <button
            type="button"
            className="hi-plate__name"
            aria-haspopup="dialog"
            onClick={() => setPanel('foe')}
          >
            {current.name} ›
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
          </button>
          <HealthBar value={hud.hp[1]} max={current.hp} label="敵のHP" />
        </div>
        <div className="hi-plate is-party" ref={partyRef}>
          <span className="hi-plate__name">味方</span>
          <HealthBar value={hud.hp[0]} max={stage.battle.hp} label="味方のHP" />
          <StatusChips active={activeStatuses(US, hud.statuses[US])} onPick={setStatus} />
        </div>
      </div>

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
                    if (enemy) close()
                    setRound(i)
                  }}
                >
                  {i + 1}周目
                </button>
              ))}
            </div>
          )}
          {phase === 'plan' && stage.id === '1-1' && (
            <span className="hi-guide">選んで技と範囲を確認。ドラッグで並べ替え。</span>
          )}
          {phase === 'done' && last && last.result.dealt > 0 && (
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
                初期配置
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
                  onClick={() => setPanel({ bench: null })}
                >
                  編成
                </button>
              )}
            </>
          )}
        </div>
        <ol ref={lineRef} className="hi-line" aria-label="行動順">
          {cards.map((card) => {
            if (typeof card !== 'number') {
              const { at, move } = card
              const action = foeEffects(at)
              const label = `${move.form.name}「${actionName(move.act)}」。${foeSkill(move)}`
              return (
                <li key={at}>
                  <button
                    type="button"
                    className="hi-card is-foe"
                    data-state={foeMove && foeActing === at ? 'acting' : undefined}
                    data-blocked={move.blocked}
                    aria-label={`敵の${phase === 'done' ? '行動' : '行動予定'}　${foeTiming(at)}、${label}${effectsText(action)}`}
                    aria-haspopup="dialog"
                    aria-expanded={enemy?.at === at}
                    aria-controls={enemy?.at === at ? 'hi-unit-panel' : undefined}
                    title={label}
                    disabled={phase === 'play'}
                    onClick={() =>
                      phase === 'done'
                        ? setPanel({ record: (at === 'final' ? log.length : at) - 1 })
                        : setPanel(enemy?.at === at ? null : card)
                    }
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
                    <EffectStrip card={action} selected={selected} showGrant />
                  </button>
                </li>
              )
            }
            const i = card
            const id = order[i]
            if (!id)
              return (
                <li key={`empty-${i}`} className="hi-slot" data-slot>
                  <button
                    type="button"
                    disabled={phase === 'play'}
                    aria-label="味方を追加"
                    onClick={() => setPanel({ bench: null })}
                  >
                    ＋
                  </button>
                </li>
              )
            const member = getUnit(id)
            const at = round * order.length + i + 1
            const action = effects[position(at, US)]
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
                  data-state={
                    drag?.id === id
                      ? 'dragging'
                      : acting?.id === id && !foeActing
                        ? 'acting'
                        : undefined
                  }
                  style={{ '--role': roles[member.role].color } as React.CSSProperties}
                  aria-haspopup="dialog"
                  aria-expanded={unit?.id === id}
                  aria-controls={unit?.id === id ? 'hi-unit-panel' : undefined}
                  aria-label={`${at}番目 ${actionName(member)}。${skillText(member.ops)}${effectsText(action)}${dealt ? `。敵に合計${dealt}ダメージ` : ''}`}
                  disabled={phase === 'play'}
                  onPointerDown={startDrag}
                  onPointerMove={(event) => dragCard(event, i)}
                  onPointerUp={(event) => dragCard(event, i)}
                  onLostPointerCapture={() => setDrag(null)}
                  onClick={(event) => {
                    if (!press.current.moved || event.detail === 0)
                      setPanel(unit?.id === id ? null : { unit: id })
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
                  <EffectStrip card={action} selected={selected} showGrant={!dealt} />
                </button>
              </li>
            )
          })}
        </ol>
        <div className="hi-actions">
          <button type="button" className="hi-button is-quiet" onClick={() => setPanel('foe')}>
            敵の情報
          </button>
          <button type="button" className="hi-button is-quiet" onClick={() => setPanel('hint')}>
            <Icon name="bulb" />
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

      {panel === 'foe' && <FoeInfo battle={stage.battle} initial={hud.form} close={close} />}
      {panel === 'hint' && (
        <Window title="ヒント" close={close}>
          <p>{stage.hint}</p>
        </Window>
      )}
      {inspecting && (
        <div className="hi-inspector">
          <dialog open id="hi-unit-panel" className="hi-window hi-unit-panel" aria-label="技の詳細">
            <button
              type="button"
              className="hi-tool hi-unit-panel__close"
              onClick={closeInspector}
              aria-label="閉じる"
            >
              ✕
            </button>
            {enemy && (
              <>
                <FoeTurnDetail
                  key={enemy.at}
                  at={enemy.at}
                  move={enemy.move}
                  icons={<EffectIcons marks={selected?.marks} onPick={setStatus} />}
                />
                <button type="button" className="hi-tool" onClick={() => setPanel('foe')}>
                  敵の情報
                </button>
              </>
            )}
            {unit && (
              <UnitDetail
                key={unit.id}
                unit={unit}
                icons={<EffectIcons marks={selected?.marks} onPick={setStatus} />}
              >
                {!!selected?.usedFoeDebuffs.length && (
                  <div className="hi-detail__debuffs hi-note">
                    技に影響する敵のデバフ
                    <EffectIcons marks={selected.usedFoeDebuffs} onPick={setStatus} />
                  </div>
                )}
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
                          {i + 1}ターン目の記録
                        </button>
                      )
                  )}
              </UnitDetail>
            )}
            {unit && picking && (
              <div className="hi-edits">
                <button
                  type="button"
                  className="hi-tool"
                  onClick={() => change(order.filter((id) => id !== unit.id))}
                >
                  外す
                </button>
                <button
                  type="button"
                  className="hi-tool"
                  onClick={() => setPanel({ bench: unit.id })}
                >
                  編成
                </button>
              </div>
            )}
          </dialog>
        </div>
      )}
      {detail && 'record' in detail && last && (
        <RecordBook
          log={last.result.log}
          order={last.order}
          battle={stage.battle}
          initial={detail.record}
          close={close}
        />
      )}
      {panel === 'flow' && (
        <Flow
          order={order}
          rounds={stage.battle.rounds}
          round={round}
          log={log}
          moves={moves}
          effects={effects}
          won={phase === 'done' ? last?.result.won : undefined}
          onPick={setStatus}
          close={close}
        />
      )}
      {detail && 'bench' in detail && (
        <Roster
          pool={stage.pool}
          order={order}
          limit={stage.pick}
          selected={detail.bench}
          change={change}
          close={close}
        />
      )}
      {status && (
        <Window title={markLabel(status)} close={() => setStatus(null)}>
          <Glossary entries={[{ id: status.id, text: statusText(status) }]} />
        </Window>
      )}
      {panel === 'result' && last?.result.won && (
        <Window title="勝利">
          <dl className="hi-result">
            <div>
              <dt>今回</dt>
              <dd>{last.result.turns}ターン</dd>
            </div>
            <div>
              <dt>{record ? '自己ベスト更新' : '自己ベスト'}</dt>
              <dd>{best}ターン</dd>
            </div>
          </dl>
          <div className="hi-result__actions">
            {next && (
              <button type="button" className="hi-button" onClick={() => go(next)}>
                次の面へ
              </button>
            )}
            <button
              type="button"
              className={next ? 'hi-button is-quiet' : 'hi-button'}
              onClick={leave}
            >
              面を選ぶ
            </button>
            <button type="button" className="hi-button is-quiet" onClick={share} aria-live="polite">
              {copied ? 'コピーしました' : 'リンクをコピー'}
            </button>
          </div>
        </Window>
      )}
      {panel === 'result' && last && !last.result.won && (
        <Window title="敗北" close={close}>
          <div className="hi-defeat">
            <p>
              {finalMove
                ? `${finalMove.form.name}の「${finalMove.act.name}」で味方が全滅した。`
                : `${last.result.turns}ターン目に味方のHPが0になった。`}
            </p>
            <p>
              敵の残りHP{stage.battle.forms.length > 1 && '（全形態）'}{' '}
              <span>
                <b>{Math.round(whole * (1 - last.result.progress))}</b> / {whole}
              </span>
            </p>
          </div>
          <div className="hi-result__actions">
            <button type="button" className="hi-button" onClick={close}>
              並べ替える
            </button>
            <button
              type="button"
              className="hi-button is-quiet"
              onClick={() => setPanel({ record: 0 })}
            >
              戦闘記録
            </button>
          </div>
        </Window>
      )}
      {shareUrl && (
        <Window title="編成のリンク" close={() => setShareUrl('')}>
          <p>この面を解放した人は、リンクから編成と行動順を再現できます。</p>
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
    </main>
  )
}
