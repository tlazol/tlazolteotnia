import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { actionName, skillText, turnLines } from '#/lib/ichiretsu/describe'
import type { Battle, TurnLog } from '#/lib/ichiretsu/engine'
import type { Stage } from '#/lib/ichiretsu/stages'
import { getUnit, type Role, roles } from '#/lib/ichiretsu/units'
import { Icon } from './icon'
import { FormInfo, UnitDetail } from './parts'
import { FoeFace, FoePortrait, Sprite } from './sprite'

/** For this long a new window ignores taps: they were meant for what was there before. */
const SETTLE = 350

/** Covers the whole screen. A tap on whatever its content leaves open closes it. */
export function Modal({
  title,
  close,
  className,
  children
}: {
  title: string
  close: () => void
  className: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const opened = useRef(0)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('.hi-go')?.focus()
    opened.current = performance.now()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      className={className}
      aria-label={title}
      ref={ref}
      onCancel={(event) => {
        event.stopPropagation()
        event.preventDefault()
        close()
      }}
      onClickCapture={(event) => {
        if (event.timeStamp - opened.current < SETTLE) event.stopPropagation()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      {children}
    </dialog>
  )
}

/** A band of black across the middle of the screen, for a few lines of text. */
export function Window({
  title,
  close,
  children
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Modal title={title} close={close} className="hi-window">
      <div className="hi-band">
        <h2 style={{ '--length': title.length } as React.CSSProperties}>{title}</h2>
        <div className="hi-band__body">{children}</div>
        <button className="hi-tool hi-close" type="button" onClick={close} aria-label="閉じる">
          <Icon name="close" />
        </button>
      </div>
    </Modal>
  )
}

/** A screen of its own over the battle, with the way back where every screen has it. */
export function Sheet({
  title,
  close,
  back = '戦場へ',
  className = '',
  tools,
  children
}: {
  title: string
  close: () => void
  className?: string
  back?: string
  tools?: ReactNode
  children: ReactNode
}) {
  return (
    <Modal title={title} close={close} className={`hi-sheet ${className}`}>
      <header className="hi-top">
        <button type="button" className="hi-tool hi-back" onClick={close}>
          <Icon name="back" />
          {back}
        </button>
        <h2>{title}</h2>
        <div className="hi-top__tools">{tools}</div>
      </header>
      {children}
    </Modal>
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
  const { forms } = stage.battle
  const form = forms[index]
  return (
    <Sheet title="敵の情報" close={close} className="hi-dossier">
      <div className="hi-dossier__art" aria-hidden="true">
        <div className="hi-sun" />
        <div className="hi-dossier__foe" key={form.name}>
          <FoePortrait art={form.art} />
        </div>
      </div>
      <FormInfo key={form.name} form={form} />
      {forms.length > 1 && (
        <ol className="hi-strip" aria-label="形態">
          {forms.map((item, i) => (
            <li key={item.name}>
              <button
                type="button"
                aria-pressed={i === index}
                aria-label={`第${i + 1}形態 ${item.name}`}
                onClick={() => setIndex(i)}
              >
                <FoeFace art={item.art} />
                <span className="hi-strip__number">{i + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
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
  const unit = getUnit(order[item.slot])
  const names = battle.forms.map((form) => form.name)
  return (
    <Sheet title="戦闘記録" close={close} className="hi-record">
      <ol className="hi-record__turns" aria-label="ターン">
        {log.map((turn, i) => (
          <li key={i}>
            <button
              type="button"
              aria-pressed={i === index}
              aria-label={`${i + 1}ターン目 ${getUnit(order[turn.slot]).name}`}
              ref={(button) => {
                if (i === index) button?.scrollIntoView({ block: 'nearest', inline: 'center' })
              }}
              onClick={() => setIndex(i)}
            >
              <b>{i + 1}</b>
              <Sprite id={order[turn.slot]} />
            </button>
          </li>
        ))}
      </ol>
      <section
        className="hi-record__page"
        aria-live="polite"
        key={index}
        style={{ '--role': roles[unit.role].color } as React.CSSProperties}
      >
        <span className="hi-bust">
          <Sprite id={unit.id} />
        </span>
        <h3>
          <small>
            <b>{index + 1}</b>ターン目
          </small>
          {unit.name}
        </h3>
        <ul>
          {turnLines(item.events, names).map(({ text, count }, i) => (
            <li key={i}>
              {text}
              {count > 1 && <b> × {count}回</b>}
            </li>
          ))}
        </ul>
        <p className="hi-record__hp">
          <span>
            味方 HP <b>{item.after.hp[0]}</b>
          </span>
          <span>
            {names[item.after.form]} HP <b>{item.after.hp[1]}</b>
          </span>
        </p>
      </section>
    </Sheet>
  )
}

/** So many fit on a wide screen at once, in three columns. */
const FEW = 18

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
  const [role, setRole] = useState<Role | 'all'>('all')
  const [detail, setDetail] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const full = order.length === limit
  const inPool = new Set(pool.map((id) => getUnit(id).role))
  const tabs = (Object.keys(roles) as Role[]).filter((key) => inPool.has(key))
  const remove = (id: string) => change(order.filter((item) => item !== id))
  return (
    <Sheet
      title="編成"
      close={close}
      className="hi-draft"
      tools={
        <button
          type="button"
          className="hi-tool"
          disabled={!order.length}
          onClick={() => change([])}
        >
          全部外す
        </button>
      }
    >
      <fieldset className="hi-tabs">
        <legend>役割</legend>
        {(['all', ...tabs] as const).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={role === key}
            style={
              key === 'all' ? undefined : ({ '--role': roles[key].color } as React.CSSProperties)
            }
            onClick={() => {
              setRole(key)
              list.current?.scrollTo(0, 0)
            }}
          >
            {key === 'all' ? '全員' : roles[key].name}
          </button>
        ))}
      </fieldset>
      {guide}
      <ul
        className="hi-draft__list"
        ref={list}
        data-few={pool.length <= FEW || undefined}
        style={{ '--rows': Math.ceil(pool.length / 3) } as React.CSSProperties}
      >
        {pool.map((id) => {
          const unit = getUnit(id)
          if (role !== 'all' && role !== unit.role) return null
          const position = order.indexOf(id)
          const inLine = position >= 0
          return (
            <li
              key={id}
              data-in={inLine || undefined}
              style={{ '--role': roles[unit.role].color } as React.CSSProperties}
            >
              <button type="button" className="hi-draft__unit" onClick={() => setDetail(id)}>
                <span className="hi-bust">
                  <Sprite id={id} />
                </span>
                <span>
                  <b>{actionName(unit)}</b>
                  {skillText(unit.ops)}
                </span>
              </button>
              {inLine ? (
                <button
                  type="button"
                  className="hi-draft__toggle"
                  aria-label={`${unit.name}を編成から外す`}
                  onClick={() => remove(id)}
                >
                  <b>{position + 1}</b>
                  外す
                </button>
              ) : (
                <button
                  type="button"
                  className="hi-draft__toggle"
                  disabled={full}
                  aria-label={`${unit.name}を編成に追加`}
                  onClick={() => change([...order, id])}
                >
                  <Icon name="plus" />
                  追加
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <footer className="hi-draft__foot">
        <p role="status">
          <b>{order.length}</b>/{limit}人
        </p>
        <ol aria-label="いまの行動順">
          {Array.from({ length: limit }, (_, i) => {
            const id = order[i]
            return (
              <li key={id ?? i}>
                {id && (
                  <button
                    type="button"
                    aria-label={`${i + 1}番目 ${getUnit(id).name}を外す`}
                    onClick={() => remove(id)}
                  >
                    <Sprite id={id} />
                  </button>
                )}
              </li>
            )
          })}
        </ol>
        <button type="button" className="hi-button" onClick={close}>
          決定
        </button>
      </footer>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          <UnitDetail unit={getUnit(detail)} />
        </Window>
      )}
    </Sheet>
  )
}
