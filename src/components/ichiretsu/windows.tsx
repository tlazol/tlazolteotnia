import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { actionName, skillText, turnLines } from '#/lib/ichiretsu/describe'
import type { Battle, TurnLog } from '#/lib/ichiretsu/engine'
import { chapters, type Stage } from '#/lib/ichiretsu/stages'
import { getUnit, type Role, roles } from '#/lib/ichiretsu/units'
import { FormInfo, UnitDetail } from './parts'
import { Sprite } from './sprite'

export function Window({
  title,
  close,
  children,
  wide = false
}: {
  title: string
  close?: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      className={wide ? 'hi-window is-wide' : 'hi-window'}
      aria-label={title}
      closedby={close ? undefined : 'none'}
      ref={ref}
      onCancel={(event) => {
        event.stopPropagation()
        event.preventDefault()
        close?.()
      }}
      onClick={(event) => {
        // Only a tap on the backdrop dismisses the window.
        if (!close || event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          close()
      }}
    >
      <header>
        <h2>{title}</h2>
        {close && (
          <button className="hi-tool" type="button" onClick={close} aria-label="閉じる">
            ✕
          </button>
        )}
      </header>
      {children}
    </dialog>
  )
}

function Pager({
  at,
  count,
  change,
  unit
}: {
  at: number
  count: number
  change: (at: number) => void
  unit: 'ターン' | '形態'
}) {
  if (count <= 1) return null
  return (
    <div className="hi-pager">
      <button type="button" className="hi-tool" onClick={() => change((at + count - 1) % count)}>
        ‹ 前へ
      </button>
      <span aria-live="polite">
        {unit === 'ターン'
          ? `${at + 1}ターン目 / 全${count}ターン`
          : `第${at + 1}形態 / 全${count}形態`}
      </span>
      <button type="button" className="hi-tool" onClick={() => change((at + 1) % count)}>
        次へ ›
      </button>
    </div>
  )
}

export function FoeInfo({
  stage,
  initial,
  close
}: {
  stage: Stage
  initial: number
  close: () => void
}) {
  const [index, setIndex] = useState(initial)
  const { battle } = stage
  const chapter = chapters[stage.chapter]
  const form = battle.forms[index]
  return (
    <Window title="敵の情報" close={close}>
      <Pager unit="形態" at={index} count={battle.forms.length} change={setIndex} />
      <section className="hi-info" key={form.name}>
        {stage.id.endsWith('-1') && index === 0 && (
          <p className="hi-opening">
            <b>{chapter.name}</b>
            {chapter.opening}
          </p>
        )}
        <FormInfo form={form} />
      </section>
    </Window>
  )
}

export function RecordBook({
  log,
  order,
  battle,
  initial,
  close
}: {
  log: TurnLog[]
  order: string[]
  battle: Battle
  initial: number
  close: () => void
}) {
  const [index, setIndex] = useState(initial)
  const item = log[index]
  const id = order[item.slot]
  const names = battle.forms.map((form) => form.name)
  return (
    <Window title="戦闘記録" close={close}>
      <Pager unit="ターン" at={index} count={log.length} change={setIndex} />
      <section className="hi-info" key={index}>
        <h3>
          <Sprite id={id} />
          {getUnit(id).name}
        </h3>
        <ul>
          {turnLines(item.events, names).map(({ text, count }, i) => (
            <li key={i}>
              {text}
              {count > 1 && <b> × {count}回</b>}
            </li>
          ))}
        </ul>
        <p className="hi-note hi-record-hp">
          <span>味方 HP {item.after.hp[0]}</span>
          <span>
            {names[item.after.form]} HP {item.after.hp[1]}
          </span>
        </p>
      </section>
    </Window>
  )
}

export function Roster({
  pool,
  order,
  limit,
  guide,
  change,
  close
}: {
  pool: string[]
  order: string[]
  limit: number
  guide: ReactNode
  change: (order: string[]) => void
  close: () => void
}) {
  const [role, setRole] = useState('all')
  const [detail, setDetail] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const full = order.length === limit
  const inPool = new Set(pool.map((id) => getUnit(id).role))
  return (
    <Window title="編成" close={close} wide>
      <div className="hi-pool">
        <label>
          役割
          <select
            value={role}
            onChange={(event) => {
              setRole(event.target.value)
              list.current?.scrollTo(0, 0)
            }}
          >
            <option value="all">全員</option>
            {(Object.keys(roles) as Role[]).map(
              (key) =>
                inPool.has(key) && (
                  <option key={key} value={key}>
                    {roles[key].name}
                  </option>
                )
            )}
          </select>
        </label>
        <span className="hi-note" role="status">
          {order.length} / {limit}人
        </span>
        <button
          type="button"
          className="hi-tool is-remove"
          disabled={!order.length}
          onClick={() => change([])}
        >
          全部外す
        </button>
      </div>
      {guide}
      <ul className="hi-roster" ref={list}>
        {pool.map((id) => {
          const unit = getUnit(id)
          if (role !== 'all' && role !== unit.role) return null
          const position = order.indexOf(id)
          const inLine = position >= 0
          return (
            <li key={id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
              <button type="button" className="hi-row" onClick={() => setDetail(id)}>
                <Sprite id={id} />
                <span>
                  <b>
                    {inLine && `${position + 1}. `}
                    {actionName(unit)}
                  </b>
                  {skillText(unit.ops)}
                </span>
              </button>
              {inLine ? (
                <button
                  type="button"
                  className="hi-tool is-remove"
                  aria-label={`${unit.name}を編成から外す`}
                  onClick={() => change(order.filter((item) => item !== id))}
                >
                  外す
                </button>
              ) : (
                <button
                  type="button"
                  className="hi-button"
                  disabled={full}
                  aria-label={`${unit.name}を編成に追加`}
                  onClick={() => change([...order, id])}
                >
                  追加
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          <UnitDetail unit={getUnit(detail)} />
        </Window>
      )}
    </Window>
  )
}
