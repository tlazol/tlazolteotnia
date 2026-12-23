import { type ReactNode, useEffect, useRef, useState } from 'react'
import { eventText, skillText } from '#/lib/ichiretsu/describe'
import type { Battle, TurnLog } from '#/lib/ichiretsu/engine'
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
  useEffect(() => {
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

function Pager({ at, count, change }: { at: number; count: number; change: (at: number) => void }) {
  if (count <= 1) return null
  return (
    <div className="hi-pager">
      <button type="button" className="hi-tool" onClick={() => change((at + count - 1) % count)}>
        ‹ 前へ
      </button>
      <span aria-live="polite">
        {at + 1} / {count}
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
    <Window title="敵の姿と行動" close={close}>
      <Pager at={index} count={battle.forms.length} change={setIndex} />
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
    <Window title="戦闘の記録" close={close}>
      <Pager at={index} count={log.length} change={setIndex} />
      <section className="hi-info" key={index}>
        <h3>
          <Sprite id={id} />
          {index + 1}手目　{getUnit(id).name}
        </h3>
        <ul>
          {item.events
            .map((event) => eventText(event, names))
            .filter(Boolean)
            .map((text, i) => (
              <li key={i}>{text}</li>
            ))}
        </ul>
        <p className="hi-note">
          味方のHP {item.after.hp[0]}　{names[item.after.form]}のHP {item.after.hp[1]}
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
  change: (order: string[], selected: string | null) => void
  close: () => void
}) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('all')
  const [page, setPage] = useState(0)
  const [detail, setDetail] = useState<string | null>(null)
  const [size, setSize] = useState(4)
  const [slot, setSlot] = useState(Math.max(0, order.indexOf(selected ?? '')))
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!list.current) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize(Math.max(1, Math.floor(height / 68)) * (width >= 680 ? 2 : 1))
    })
    observer.observe(list.current)
    return () => observer.disconnect()
  }, [])
  const ids = (pool ?? order).filter((id) => {
    const unit = getUnit(id)
    if (role !== 'all' && role !== unit.role) return false
    return !query || unit.name.includes(query) || skillText(unit.ops).includes(query)
  })
  const count = Math.ceil(ids.length / size)
  const at = Math.max(0, Math.min(count - 1, page))
  const full = order.length === limit
  function toggle(id: string) {
    if (order.includes(id)) {
      change(
        order.filter((item) => item !== id),
        null
      )
    } else if (full) {
      change(
        order.map((item, i) => (i === slot ? id : item)),
        id
      )
    } else {
      setSlot(order.length)
      change([...order, id], id)
    }
  }
  return (
    <Window title={pool ? '控えと交代' : '味方の技'} close={close} wide>
      {pool && (
        <div className="hi-pool">
          <label>
            <span>役割</span>
            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value)
                setPage(0)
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
            placeholder="名前や状態でさがす"
            aria-label="控えを名前や状態でさがす"
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(0)
            }}
          />
          {full ? (
            <label>
              交代する人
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
              {order.length} / {limit}人　末尾に追加
            </span>
          )}
        </div>
      )}
      <ul className="hi-roster" ref={list}>
        {ids.slice(at * size, (at + 1) * size).map((id, i) => {
          const unit = getUnit(id)
          const inLine = order.includes(id)
          const action = inLine ? '外す' : full ? '交代' : '追加'
          return (
            <li key={id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
              <button type="button" className="hi-row" onClick={() => setDetail(id)}>
                <Sprite id={id} />
                <span>
                  <b>
                    {pool ? null : `${at * size + i + 1}. `}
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
                      ? `${unit.name}を列からはずす`
                      : full
                        ? `${getUnit(order[slot]).name}と${unit.name}を交代`
                        : `${unit.name}を列に入れる`
                  }
                  onClick={() => toggle(id)}
                >
                  {action}
                </button>
              )}
            </li>
          )
        })}
        {!ids.length && <li>条件に合う人がいない</li>}
      </ul>
      <Pager at={at} count={count} change={setPage} />
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          <UnitDetail unit={getUnit(detail)} />
        </Window>
      )}
    </Window>
  )
}
