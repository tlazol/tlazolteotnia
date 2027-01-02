import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { turnLines } from '#/lib/buff-de-buff/describe'
import type { Battle, TurnLog } from '#/lib/buff-de-buff/engine'
import { roles, type Unit } from '#/lib/buff-de-buff/units'
import { Icon } from './icon'
import { FormInfo } from './parts'
import { FoeFace, FoePortrait, Sprite } from './sprite'
import { UnitName } from './unit-name'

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
    dialog?.querySelector<HTMLElement>('.bdb-go')?.focus()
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
    <Modal title={title} close={close} className="bdb-window">
      <div className="bdb-band">
        <h2 style={{ '--length': title.length } as React.CSSProperties}>{title}</h2>
        <div className="bdb-band__body">{children}</div>
        <button className="bdb-tool bdb-close" type="button" onClick={close} aria-label="閉じる">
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
  back?: string
  className?: string
  tools?: ReactNode
  children: ReactNode
}) {
  return (
    <Modal title={title} close={close} className={`bdb-sheet ${className}`}>
      <header className="bdb-top">
        <button type="button" className="bdb-tool bdb-back" onClick={close}>
          <Icon name="back" />
          {back}
        </button>
        <h2>{title}</h2>
        <div className="bdb-top__tools">{tools}</div>
      </header>
      {children}
    </Modal>
  )
}

export function FoeInfo({
  stage,
  initial,
  close,
  back
}: {
  stage: { battle: Pick<Battle, 'forms'> }
  initial: number
  close: () => void
  back?: string
}) {
  const [index, setIndex] = useState(initial)
  const { forms } = stage.battle
  const form = forms[index]
  return (
    <Sheet title="敵の情報" close={close} back={back} className="bdb-dossier">
      <div className="bdb-dossier__art" aria-hidden="true">
        <div className="bdb-sun" />
        <div className="bdb-dossier__foe" key={form.name}>
          <FoePortrait art={form.art} />
        </div>
      </div>
      <FormInfo key={form.name} form={form} />
      {forms.length > 1 && (
        <ol className="bdb-strip" aria-label="形態">
          {forms.map((item, i) => (
            <li key={item.name}>
              <button
                type="button"
                aria-pressed={i === index}
                aria-label={`第${i + 1}形態 ${item.name}`}
                onClick={() => setIndex(i)}
              >
                <FoeFace art={item.art} />
                <span className="bdb-strip__number">{i + 1}</span>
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
  actors,
  battle,
  initial,
  close
}: {
  log: TurnLog[]
  /** Who acts in each turn. */
  actors: readonly Unit[]
  battle: Battle
  initial: number
  close: () => void
}) {
  const [index, setIndex] = useState(initial)
  const item = log[index]
  const unit = actors[index]
  const names = battle.forms.map((form) => form.name)
  return (
    <Sheet title="戦闘記録" close={close} className="bdb-record">
      <ol className="bdb-record__turns" aria-label="ターン">
        {log.map((_, i) => (
          <li key={i}>
            <button
              type="button"
              aria-pressed={i === index}
              aria-label={`${i + 1}ターン目 ${actors[i].name}`}
              ref={(button) => {
                if (i === index) button?.scrollIntoView({ block: 'nearest', inline: 'center' })
              }}
              onClick={() => setIndex(i)}
            >
              <b>{i + 1}</b>
              <Sprite id={actors[i].id} />
            </button>
          </li>
        ))}
      </ol>
      <section
        className="bdb-record__page"
        aria-live="polite"
        key={index}
        style={{ '--role': roles[unit.role].color } as React.CSSProperties}
      >
        <span className="bdb-bust">
          <Sprite id={unit.id} />
        </span>
        <h3>
          <small>
            <b>{index + 1}</b>ターン目
          </small>
          <UnitName unit={unit} />
        </h3>
        <ul>
          {turnLines(item.events, names).map(({ text, count }, i) => (
            <li key={i}>
              {text}
              {count > 1 && <b> × {count}回</b>}
            </li>
          ))}
        </ul>
        <p className="bdb-record__hp">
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
