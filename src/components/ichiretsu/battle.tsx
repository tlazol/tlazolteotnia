import { createClientOnlyFn } from '@tanstack/react-start'
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { eventText, mentioned, skillText } from '#/lib/ichiretsu/describe'
import {
  type BattleEvent,
  type Result,
  type Snapshot,
  simulate,
  type TurnLog
} from '#/lib/ichiretsu/engine'
import { encodeLine, type Save } from '#/lib/ichiretsu/save'
import type { BattleScene } from '#/lib/ichiretsu/scene.client'
import { playEnd, playEvent, wakeSound } from '#/lib/ichiretsu/sound'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import type { StatusId } from '#/lib/ichiretsu/statuses'
import { getUnit, type Role, roles } from '#/lib/ichiretsu/units'
import { FoeInfo, Glossary, HealthBar, kanji, StatusChips, UnitDetail } from './parts'
import { Sprite } from './sprite'

const loadScene = createClientOnlyFn(() => import('#/lib/ichiretsu/scene.client'))

type Run = { order: string[]; result: Result }
type Phase = 'plan' | 'play' | 'done'
type Drag = { id: string; from: 'line' | 'bench'; x: number; y: number; moved: boolean }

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
  const [sheet, setSheet] = useState(false)
  const [record, setRecord] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [status, setStatus] = useState<StatusId | null>(null)
  const [hint, setHint] = useState(false)
  const [tab, setTab] = useState<'bench' | 'foe'>('bench')
  const [drag, setDrag] = useState<Drag | null>(null)
  const [toast, setToast] = useState('')
  const [role, setRole] = useState<Role | 'all'>('all')
  const [query, setQuery] = useState('')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLOListElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<BattleScene | null>(null)
  const speed = useRef({ value: save.speed })
  const token = useRef(0)
  const sound = useRef(save.sound)
  speed.current.value = save.speed
  sound.current = save.sound

  const picking = stage.pool.length > stage.pick
  const chapterIndex = stage.chapter
  const formNames = useMemo(() => stage.battle.forms.map((form) => form.name), [stage])
  const current = stage.battle.forms[hud.form]
  const sameAsLast = !!last && last.order.join() === order.join()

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
        scene.setLine(order.map(getUnit))
      })
      // Without WebGL the cards, numbers and records still work.
      .catch(() => {})
    return () => {
      gone = true
      token.current++
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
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
    setSheet(false)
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
    setSheet(false)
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
    setPhase('done')
    setSheet(true)
  }

  function skip() {
    if (phase !== 'play' || !last) return
    const mine = ++token.current
    sceneRef.current?.reset()
    void conclude(last, mine)
  }

  // ---- Arranging the line ---------------------------------------------------------
  function move(id: string, to: number) {
    const rest = order.filter((item) => item !== id)
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id)
    if (rest.join() !== order.join()) change(rest)
  }

  function enlist(id: string) {
    if (order.length < stage.pick) {
      change([...order, id])
      setSelected(id)
      return
    }
    if (selected && order.includes(selected)) {
      change(order.map((item) => (item === selected ? id : item)))
      setToast(`${getUnit(selected).name}と${getUnit(id).name}を入れ替えた`)
      setSelected(id)
      return
    }
    setToast('列はいっぱい。替えたい人を列で選んでから')
  }

  function dismiss(id: string) {
    change(order.filter((item) => item !== id))
  }

  function select(id: string) {
    setStatus(null)
    setSelected((before) => (before === id ? null : id))
    if (order.includes(id) && panelRef.current) panelRef.current.scrollTop = 0
  }

  function startDrag(event: ReactPointerEvent, id: string, from: Drag['from']) {
    if (event.button || phase === 'play') return
    // On a touch screen the bench scrolls, so only a mouse drags people out of it.
    if (from === 'bench' && event.pointerType !== 'mouse') return
    const [startX, startY] = [event.clientX, event.clientY]
    let moved = false
    let live = order
    const pointer = event.pointerId
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 7) return
      moved = true
      setDrag({ id, from, x: e.clientX, y: e.clientY, moved })
      const cards = [...(lineRef.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])]
      const box = lineRef.current?.getBoundingClientRect()
      if (!box || e.clientY < box.top - 60 || e.clientY > box.bottom + 60) return
      let nearest = 0
      let distance = Number.POSITIVE_INFINITY
      for (const [i, card] of cards.entries()) {
        const r = card.getBoundingClientRect()
        const d = Math.hypot(
          e.clientX - r.left - r.width / 2,
          (e.clientY - r.top - r.height / 2) * 1.6
        )
        if (d < distance) {
          distance = d
          nearest = i
        }
      }
      if (from === 'bench') {
        if (live.includes(id)) return
        live =
          live.length < stage.pick
            ? [...live.slice(0, nearest), id, ...live.slice(nearest)]
            : live.map((item, i) => (i === nearest ? id : item))
      } else {
        const rest = live.filter((item) => item !== id)
        rest.splice(nearest, 0, id)
        if (rest.join() === live.join()) return
        live = rest
      }
      change(live)
    }
    const stop = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', stop)
      removeEventListener('pointercancel', stop)
      setDrag(null)
      if (moved) {
        // The click that follows a drag should not open the card.
        const swallow = (click: MouseEvent) => {
          click.stopPropagation()
          click.preventDefault()
        }
        addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => removeEventListener('click', swallow, { capture: true }), 60)
      }
    }
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', stop)
    addEventListener('pointercancel', stop)
  }

  async function share() {
    const url = `${location.origin}${location.pathname}#${encodeLine(stage.id, order)}`
    try {
      await navigator.clipboard.writeText(url)
      setToast('この列のリンクをコピーした')
    } catch {
      setToast('コピーできなかった。アドレス欄のリンクを使ってください')
      location.hash = encodeLine(stage.id, order)
    }
  }

  // ---- What the cards show ----------------------------------------------------------
  const total = order.length * stage.battle.rounds
  const planned = useMemo(() => plannedActs(stage, total), [stage, total])
  const foeActs = useMemo(() => {
    if (!last || !sameAsLast) return null
    const found = new Map<number, string>()
    last.result.log.forEach((item, i) => {
      const name = foeActIn(item)
      if (name) found.set(i + 1, name)
    })
    return found
  }, [last, sameAsLast])
  const damage = useMemo(() => {
    const sums = new Map<string, number>()
    if (last && phase !== 'play')
      for (const item of last.result.log)
        sums.set(last.order[item.slot], (sums.get(last.order[item.slot]) ?? 0) + damageIn(item))
    return sums
  }, [last, phase])

  const columns = (max: number) => {
    const slots = picking ? stage.pick : order.length
    const rows = Math.ceil(slots / max)
    return Math.ceil(slots / rows)
  }
  const bench = stage.pool.filter((id) => {
    const unit = getUnit(id)
    if (role !== 'all' && unit.role !== role) return false
    return !query || unit.name.includes(query) || skillText(unit.ops).includes(query)
  })
  // Someone on the bench opens in place; someone in the line opens at the top.
  const unit = selected && order.includes(selected) ? getUnit(selected) : null
  const slot = unit ? order.indexOf(unit.id) : -1
  const slotTurns =
    unit && last && sameAsLast && phase === 'done'
      ? last.result.log
          .map((item, i) => ({ ...item, at: i + 1 }))
          .filter((item) => item.slot === slot)
      : []
  const next = stages[stages.indexOf(stage) + 1]
  const nextAct = current.acts[hud.act % Math.max(1, current.acts.length)]
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)

  return (
    <div className="hi-battle" data-phase={phase}>
      <header className="hi-bar">
        <button type="button" className="hi-link" onClick={leave}>
          ← 一覧
        </button>
        <h1>
          <small>{stage.id}</small> {stage.name}
        </h1>
        <div className="hi-bar__tools">
          <button
            type="button"
            className="hi-link"
            aria-pressed={save.sound}
            onClick={() => {
              if (!save.sound) wakeSound()
              update({ sound: !save.sound })
            }}
          >
            音{save.sound ? 'あり' : 'なし'}
          </button>
        </div>
      </header>

      <div className="hi-field">
        <canvas ref={canvasRef} aria-hidden="true" tabIndex={-1} />
        <div className="hi-field__pops" ref={overlayRef} aria-hidden="true" />
        <div className="hi-plate is-foe">
          <button
            type="button"
            className="hi-plate__name"
            onClick={() => {
              setSelected(null)
              setStatus(null)
              setTab('foe')
              if (panelRef.current) panelRef.current.scrollTop = 0
            }}
          >
            {current.name}
          </button>
          {stage.battle.forms.length > 1 ? (
            <span className="hi-forms" role="img" aria-label={`${hud.form + 1}つ目の姿`}>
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
          {nextAct && hud.hp[1] > 0 ? (
            <p className="hi-next">
              あと<b>{hud.wait}</b>手で「{nextAct.name}」
            </p>
          ) : null}
        </div>
        <div className="hi-plate is-party">
          <span className="hi-plate__name">味方</span>
          <HealthBar value={hud.hp[0]} max={stage.battle.hp} label="味方のHP" />
          <StatusChips amounts={hud.statuses[0]} onPick={setStatus} />
        </div>
        {phase === 'play' ? (
          <p className="hi-turn" aria-live="off">
            {kanji(turn)}
            <small>手目</small>
          </p>
        ) : null}
        {sheet && last ? (
          <div className={`hi-result ${last.result.won ? 'is-won' : 'is-lost'}`} role="alert">
            <strong>{last.result.won ? '勝' : '負'}</strong>
            <div>
              {last.result.won ? (
                <p>
                  <b>{last.result.turns}手</b>で倒した。
                  {record ? '自己ベスト更新。' : ''}
                  {last.result.turns <= stage.best
                    ? last.result.turns < stage.best
                      ? `作者の${stage.best}手を超えた！`
                      : '作者の記録とならんだ。'
                    : `作者の記録は${stage.best}手。`}
                </p>
              ) : (
                <p>
                  {last.result.end === 'fell'
                    ? `${last.result.turns}手目で力尽きた。`
                    : '全員が動き終えた。'}
                  敵の残りHP <b>{Math.round(whole * (1 - last.result.progress))}</b>／{whole}
                </p>
              )}
              <div className="hi-result__actions">
                {last.result.won && next ? (
                  <button type="button" className="hi-button" onClick={() => go(next)}>
                    次の面へ
                  </button>
                ) : null}
                {last.result.won ? (
                  <button type="button" className="hi-button is-quiet" onClick={share}>
                    列を共有
                  </button>
                ) : null}
                <button
                  type="button"
                  className="hi-button is-quiet"
                  onClick={() => setSheet(false)}
                >
                  {last.result.won ? '手順を見る' : '列を見直す'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="hi-lineup">
        <ol
          ref={lineRef}
          className="hi-line"
          aria-label="行動する順番"
          style={
            {
              '--wide': columns(10),
              '--narrow': columns(stage.pick > 12 ? 7 : stage.pick > 8 ? 6 : 5)
            } as React.CSSProperties
          }
        >
          {Array.from({ length: Math.max(order.length, picking ? stage.pick : 0) }, (_, i) => {
            const id = order[i]
            if (!id)
              return (
                <li key={`empty-${i}`} className="hi-slot" data-slot>
                  <span>{i + 1}</span>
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
              <li key={id} data-slot>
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
                  aria-label={`${i + 1}番目 ${member.name}。${skillText(member.ops)}`}
                  onPointerDown={(event) => startDrag(event, id, 'line')}
                  onClick={() => select(id)}
                  onKeyDown={(event) => {
                    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
                    if (!step || phase === 'play') return
                    event.preventDefault()
                    move(id, i + step)
                  }}
                >
                  <span className="hi-card__number">{i + 1}</span>
                  <Sprite id={id} />
                  <span className="hi-card__name" data-long={member.name.length > 4 || undefined}>
                    {member.name}
                  </span>
                  {dealt ? (
                    <span className="hi-card__dealt" data-stale={!sameAsLast || undefined}>
                      {dealt}
                    </span>
                  ) : null}
                </button>
                {marks.length ? (
                  <span
                    className="hi-foe-mark"
                    data-sure={foeActs ? true : undefined}
                    title={`${foeActs ? '' : '予定：'}${marks.join('、')}`}
                  >
                    敵
                  </span>
                ) : null}
              </li>
            )
          })}
        </ol>
        <div className="hi-actions">
          {phase === 'play' ? (
            <button type="button" className="hi-button is-quiet" onClick={skip}>
              結果まで飛ばす
            </button>
          ) : (
            <button
              type="button"
              className="hi-button is-main"
              onClick={fight}
              disabled={!order.length}
            >
              {phase === 'done' && sameAsLast ? 'もう一度見る' : 'いざ、戦う'}
            </button>
          )}
          <fieldset className="hi-speed">
            <legend>はやさ</legend>
            {[1, 2, 4].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={save.speed === value}
                onClick={() => update({ speed: value })}
              >
                {value}倍
              </button>
            ))}
          </fieldset>
          {picking ? (
            <span className="hi-count">
              {order.length}／{stage.pick}人
            </span>
          ) : null}
          {stage.battle.rounds > 1 ? (
            <span className="hi-count">{stage.battle.rounds}周</span>
          ) : null}
          {phase !== 'play' && order.join() !== stage.first.join() ? (
            <button type="button" className="hi-link" onClick={() => change(stage.first)}>
              はじめの列にもどす
            </button>
          ) : null}
        </div>
      </div>

      <div className="hi-panel" ref={panelRef}>
        {status ? (
          <section className="hi-detail">
            <Glossary ids={[status]} />
            <button type="button" className="hi-link" onClick={() => setStatus(null)}>
              とじる
            </button>
          </section>
        ) : null}
        {unit ? (
          <UnitDetail unit={unit}>
            <div className="hi-detail__actions">
              <button
                type="button"
                className="hi-button is-quiet"
                disabled={slot === 0 || phase === 'play'}
                onClick={() => move(unit.id, slot - 1)}
              >
                ← 前へ
              </button>
              <button
                type="button"
                className="hi-button is-quiet"
                disabled={slot === order.length - 1 || phase === 'play'}
                onClick={() => move(unit.id, slot + 1)}
              >
                後ろへ →
              </button>
              {picking ? (
                <button
                  type="button"
                  className="hi-button is-quiet"
                  disabled={phase === 'play'}
                  onClick={() => dismiss(unit.id)}
                >
                  はずす
                </button>
              ) : null}
            </div>
            {slotTurns.map((item) => (
              <div className="hi-record" key={item.at}>
                <h3>{item.at}手目に起きたこと</h3>
                <ul>
                  {item.events
                    .map((event) => eventText(event, formNames))
                    .filter(Boolean)
                    .map((text, i) => (
                      <li key={i}>{text}</li>
                    ))}
                </ul>
              </div>
            ))}
          </UnitDetail>
        ) : (
          <>
            <section className="hi-lead">
              <p>{stage.lead}</p>
              {stage.id === '1-1' ? (
                <p className="hi-note">カードを左右に動かして並べ替える。押すと技がわかる。</p>
              ) : null}
              {hint ? (
                <p className="hi-hint">{stage.hint}</p>
              ) : (
                <button type="button" className="hi-link" onClick={() => setHint(true)}>
                  ヒントを見る
                </button>
              )}
            </section>
            {picking ? null : (
              <ul className="hi-roster">
                {order.map((id) => (
                  <li key={id}>
                    <b>{getUnit(id).name}</b>
                    <span>{skillText(getUnit(id).ops)}</span>
                  </li>
                ))}
              </ul>
            )}
            {picking ? null : <FoeInfo battle={stage.battle} />}
          </>
        )}
        {picking ? (
          <div className="hi-tabs" role="tablist" aria-label="控えと敵">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'bench'}
              onClick={() => setTab('bench')}
            >
              控え {stage.pool.length}人
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'foe'}
              onClick={() => setTab('foe')}
            >
              敵の姿と行動
            </button>
          </div>
        ) : null}
        {picking && tab === 'foe' ? <FoeInfo battle={stage.battle} /> : null}
        {picking && tab === 'bench' ? (
          <section className="hi-bench">
            <input
              type="search"
              value={query}
              placeholder="名前や状態でさがす"
              aria-label="控えを名前や状態でさがす"
              onChange={(event) => setQuery(event.target.value)}
            />
            <fieldset className="hi-filters">
              <legend>役割でしぼる</legend>
              <button type="button" aria-pressed={role === 'all'} onClick={() => setRole('all')}>
                全員
              </button>
              {(Object.keys(roles) as Role[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={role === key}
                  style={{ '--role': roles[key].color } as React.CSSProperties}
                  onClick={() => setRole(key)}
                >
                  {roles[key].name}
                </button>
              ))}
            </fieldset>
            <ul>
              {bench.map((id) => {
                const member = getUnit(id)
                const inLine = order.includes(id)
                return (
                  <li key={id} data-in={inLine || undefined}>
                    <button
                      type="button"
                      className="hi-row"
                      style={{ '--role': roles[member.role].color } as React.CSSProperties}
                      aria-pressed={selected === id}
                      onPointerDown={(event) => inLine || startDrag(event, id, 'bench')}
                      onClick={() => select(id)}
                    >
                      <Sprite id={id} />
                      <span>
                        <b>{member.name}</b>
                        <span>{skillText(member.ops)}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="hi-add"
                      disabled={phase === 'play'}
                      onClick={() => (inLine ? dismiss(id) : enlist(id))}
                      aria-label={
                        inLine ? `${member.name}を列からはずす` : `${member.name}を列に入れる`
                      }
                    >
                      {inLine ? '−' : '＋'}
                    </button>
                    {selected === id && !inLine ? <Glossary ids={mentioned(member.ops)} /> : null}
                  </li>
                )
              })}
              {bench.length ? null : <li className="hi-note">「{query}」に合う人はいない</li>}
            </ul>
          </section>
        ) : null}
      </div>

      {drag?.moved ? (
        <div className="hi-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <Sprite id={drag.id} />
        </div>
      ) : null}
      {toast ? (
        <p className="hi-toast" role="status">
          {toast}
        </p>
      ) : null}
    </div>
  )
}
