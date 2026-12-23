import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { mentioned, skillText, turnLines } from '#/lib/ichiretsu/describe'
import type { Battle, TurnLog } from '#/lib/ichiretsu/engine'
import { statuses } from '#/lib/ichiretsu/statuses'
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
  close: () => void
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
      ref={ref}
      onCancel={(event) => {
        event.stopPropagation()
        close()
      }}
      onClick={(event) => {
        // Only a tap on the backdrop dismisses the window.
        if (event.target !== event.currentTarget) return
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
        <button className="hi-tool" type="button" onClick={close} aria-label="閉じる">
          ✕
        </button>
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
  battle,
  initial,
  close
}: {
  battle: Battle
  initial: number
  close: () => void
}) {
  const [index, setIndex] = useState(initial)
  const form = battle.forms[index]
  return (
    <Window title="敵の情報" close={close}>
      <Pager unit="形態" at={index} count={battle.forms.length} change={setIndex} />
      <section className="hi-info" key={form.name}>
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
  selected,
  change,
  close
}: {
  pool?: string[]
  order: string[]
  limit: number
  selected: string | null
  change: (order: string[]) => void
  close: () => void
}) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('all')
  const [detail, setDetail] = useState<string | null>(null)
  const [slot, setSlot] = useState(Math.max(0, order.indexOf(selected ?? '')))
  const list = useRef<HTMLUListElement>(null)
  const ids = (pool ?? order).filter((id) => {
    const unit = getUnit(id)
    if (role !== 'all' && role !== unit.role) return false
    return (
      !query ||
      unit.name.includes(query) ||
      skillText(unit.ops).includes(query) ||
      mentioned(unit.ops).some((id) => statuses[id].name.includes(query))
    )
  })
  const full = order.length === limit
  function toggle(id: string) {
    if (order.includes(id)) {
      change(order.filter((item) => item !== id))
    } else if (full) {
      change(order.map((item, i) => (i === slot ? id : item)))
    } else {
      setSlot(order.length)
      change([...order, id])
    }
  }
  return (
    <Window title={pool ? '編成' : '技一覧'} close={close} wide={!!pool || order.length > 5}>
      {pool && (
        <div className="hi-pool">
          <label>
            <span>役割</span>
            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value)
                list.current?.scrollTo(0, 0)
              }}
            >
              <option value="all">全員</option>
              {(Object.keys(roles) as Role[]).map((key) => (
                <option key={key} value={key}>
                  {roles[key].name}
                </option>
              ))}
            </select>
          </label>
          <input
            type="search"
            value={query}
            placeholder="名前や技で検索"
            aria-label="味方を名前や技で検索"
            onChange={(event) => {
              setQuery(event.target.value)
              list.current?.scrollTo(0, 0)
            }}
          />
          {full ? (
            <label>
              交代する味方
              <select value={slot} onChange={(event) => setSlot(Number(event.target.value))}>
                {order.map((id, i) => (
                  <option key={id} value={i}>
                    {i + 1}. {getUnit(id).name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span role="status">
              {order.length} / {limit}人　列の最後に追加
            </span>
          )}
        </div>
      )}
      <ul className="hi-roster" ref={list}>
        {ids.map((id) => {
          const unit = getUnit(id)
          const position = order.indexOf(id)
          const inLine = position >= 0
          const action = inLine ? '外す' : full ? '交代' : '追加'
          return (
            <li key={id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
              <button type="button" className="hi-row" onClick={() => setDetail(id)}>
                <Sprite id={id} />
                <span>
                  <b>
                    {inLine && `${position + 1}. `}
                    {unit.name}
                  </b>
                  {skillText(unit.ops)}
                </span>
              </button>
              {pool && (
                <button
                  type="button"
                  className={inLine ? 'hi-tool' : 'hi-button'}
                  aria-label={
                    inLine
                      ? `${unit.name}を列から外す`
                      : full
                        ? `${getUnit(order[slot]).name}と${unit.name}を交代`
                        : `${unit.name}を列に追加`
                  }
                  onClick={() => toggle(id)}
                >
                  {action}
                </button>
              )}
            </li>
          )
        })}
        {!ids.length && (
          <li className="hi-empty">該当する味方がいません。検索語や役割を変えてください。</li>
        )}
      </ul>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          <UnitDetail unit={getUnit(detail)} />
        </Window>
      )}
    </Window>
  )
}
