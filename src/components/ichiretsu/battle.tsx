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
type Drag = { id: string; x: number; y: number }
type Panel = 'roster' | 'bench' | 'foe' | 'hint' | 'unit' | 'record' | 'result'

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
  function move(id: string, to: number) {
    const rest = order.filter((item) => item !== id)
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id)
    if (rest.join() !== order.join()) change(rest)
  }

  function select(id: string) {
    setSelected((before) => (before === id ? null : id))
  }

  function startDrag(event: ReactPointerEvent, id: string) {
    if (event.button || phase === 'play') return
    const [startX, startY] = [event.clientX, event.clientY]
    let moved = false
    let live = order
    const pointer = event.pointerId
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 7) return
      moved = true
      setDrag({ id, x: e.clientX, y: e.clientY })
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
      const rest = live.filter((item) => item !== id)
      rest.splice(nearest, 0, id)
      if (rest.join() === live.join()) return
      live = rest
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
      setPanel(null)
      setToast('この列のリンクをコピーした')
    } catch {
      setPanel(null)
      setShareUrl(url)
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
  const unit = selected && order.includes(selected) ? getUnit(selected) : null
  const slot = unit ? order.indexOf(unit.id) : -1
  const acting = phase === 'play' && turn ? getUnit(order[(turn - 1) % order.length]) : null
  const close = () => setPanel(null)
  const next = stages[stages.indexOf(stage) + 1]
  const nextAct = current.acts[hud.act % Math.max(1, current.acts.length)]
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)

  return (
    <main className="hi-battle" data-phase={phase} data-crowd={stage.pick > 12 || undefined}>
      <header className="hi-bar">
        <button type="button" className="hi-tool" onClick={leave}>
          ‹ 面選択
        </button>
        <h1>
          <small>{stage.id}</small> {stage.name}
        </h1>
        <div className="hi-bar__tools">
          <button
            type="button"
            className="hi-tool"
            aria-label={`戦闘速度 ${save.speed}倍。押して変更`}
            onClick={() => update({ speed: save.speed === 4 ? 1 : save.speed * 2 })}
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
      </div>

      <section className="hi-deck" aria-label="編成と戦闘">
        <div className="hi-lineup">
          <div className="hi-linebar">
            <h2>行動順</h2>
            <span>
              {order.length}
              {picking ? `/${stage.pick}` : ''}人
              {stage.battle.rounds > 1 ? `・${stage.battle.rounds}周` : ''}
            </span>
            {phase === 'play' ? (
              <b>{turn}手目</b>
            ) : (
              <>
                <button
                  type="button"
                  className="hi-tool"
                  disabled={order.join() === stage.first.join()}
                  aria-label="はじめの列に戻す"
                  onClick={() => {
                    change(stage.first)
                    setSelected(null)
                  }}
                >
                  ↺ 戻す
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
                    控え
                  </button>
                )}
              </>
            )}
          </div>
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
                    <button
                      type="button"
                      disabled={phase === 'play'}
                      aria-label="控えから追加"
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
                    disabled={phase === 'play'}
                    onPointerDown={(event) => startDrag(event, id)}
                    onClick={() => select(id)}
                    onKeyDown={(event) => {
                      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
                      if (!step || phase === 'play') return
                      event.preventDefault()
                      setSelected(id)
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
        </div>
        <div className="hi-command">
          <div className="hi-message" aria-live="polite">
            {acting ? (
              <>
                <b>
                  {turn}手目　{acting.name}
                </b>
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
                    onClick={() => move(unit.id, slot - 1)}
                  >
                    ‹ 前へ
                  </button>
                  <button
                    type="button"
                    className="hi-tool"
                    disabled={slot === order.length - 1}
                    onClick={() => move(unit.id, slot + 1)}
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
                    詳細
                  </button>
                </div>
              </>
            ) : phase === 'done' && last ? (
              <>
                <b>
                  {last.result.won ? '勝利' : '敗北'}　{last.result.turns}手
                </b>
                <div className="hi-edits">
                  <button type="button" className="hi-tool" onClick={() => setPanel('record')}>
                    手順を見る
                  </button>
                  <button type="button" className="hi-tool" onClick={() => setPanel('result')}>
                    結果に戻る
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>{stage.lead}</p>
                {stage.id === '1-1' && (
                  <p className="hi-note">タップで技を確認。ドラッグで並べ替え。</p>
                )}
              </>
            )}
          </div>
          <div className="hi-actions">
            <button type="button" className="hi-button is-quiet" onClick={() => setPanel('foe')}>
              敵情報
            </button>
            <button type="button" className="hi-button is-quiet" onClick={() => setPanel('hint')}>
              <Icon name="bulb" />
              ヒント
            </button>
            {phase === 'play' ? (
              <button type="button" className="hi-button" onClick={skip}>
                スキップ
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
            {phase === 'done' && last && slot < last.result.log.length && (
              <button type="button" className="hi-tool" onClick={() => setPanel('record')}>
                {slot + 1}手目の記録
              </button>
            )}
          </UnitDetail>
        </Window>
      )}
      {panel === 'record' && last && (
        <RecordBook
          log={last.result.log}
          order={last.order}
          battle={stage.battle}
          initial={Math.max(0, slot)}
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
        <Window title="状態" close={() => setStatus(null)}>
          <Glossary ids={[status]} />
        </Window>
      )}
      {panel === 'result' && last && (
        <Window title={last.result.won ? '勝利' : '敗北'} close={close}>
          <div className="hi-result" data-won={last.result.won}>
            <strong aria-hidden="true">{last.result.won ? '勝' : '負'}</strong>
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
                <br />
                敵の残りHP <b>{Math.round(whole * (1 - last.result.progress))}</b>／{whole}
              </p>
            )}
          </div>
          <div className="hi-result__actions">
            <button
              type="button"
              className="hi-button"
              onClick={last.result.won && next ? () => go(next) : close}
            >
              {last.result.won && next ? '次の面へ' : '列を見直す'}
            </button>
            <button type="button" className="hi-button is-quiet" onClick={() => setPanel('record')}>
              手順を見る
            </button>
            {last.result.won && (
              <button type="button" className="hi-button is-quiet" onClick={share}>
                列を共有
              </button>
            )}
          </div>
        </Window>
      )}
      {shareUrl && (
        <Window title="列を共有" close={() => setShareUrl('')}>
          <p>このリンクをコピーすると、同じ列で遊べます。</p>
          <input
            type="text"
            className="hi-share"
            aria-label="この列のリンク"
            readOnly
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </Window>
      )}
      {drag ? (
        <div className="hi-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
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
