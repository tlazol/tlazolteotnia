import { Fragment, type ReactNode, useId } from 'react'
import { mentioned, remainingText, skillText } from '#/lib/ichiretsu/describe'
import {
  type EnemyForm,
  elementNames,
  type Nature,
  type StatusAmounts,
  type Team
} from '#/lib/ichiretsu/engine'
import { amountText, type StatusId, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { roles, type Unit } from '#/lib/ichiretsu/units'
import { FoeSprite, Sprite } from './sprite'

export function StatusChips({
  team,
  amounts,
  onPick
}: {
  team: Team
  amounts: StatusAmounts
  onPick: (id: StatusId) => void
}) {
  const shown = statusIds.filter((id) => amounts[id])
  return (
    <ul className="hi-chips">
      {shown.map((id) => (
        <li key={id}>
          <button
            type="button"
            className={`hi-chip is-${statuses[id].kind}`}
            onClick={() => onPick(id)}
            aria-label={`${statuses[id].name} ${remainingText(team, id, amounts[id] ?? 0)}`}
            title={`${statuses[id].name}　${statuses[id].text}`}
          >
            <span>{statuses[id].mark}</span>
            <b>{amounts[id]}</b>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function HealthBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="hi-hp">
      <div className="hi-hp__track" role="img" aria-label={`${label} ${value}／${max}`}>
        <i style={{ width: `${(100 * value) / max}%` }} />
        <em style={{ width: `${(100 * value) / max}%` }} />
      </div>
      <span className="hi-hp__number" aria-hidden="true">
        <b>{value}</b>/{max}
      </span>
    </div>
  )
}

function StatusName({ id }: { id: StatusId }) {
  const status = statuses[id]
  return (
    <span className="hi-status-name">
      <span className={`hi-chip is-${status.kind}`} aria-hidden="true">
        <span>{status.mark}</span>
      </span>
      {status.name}
    </span>
  )
}

export function Glossary({ ids }: { ids: readonly StatusId[] }) {
  if (!ids.length) return null
  return (
    <dl className="hi-glossary">
      {ids.map((id) => (
        <div key={id}>
          <dt>
            <StatusName id={id} />
          </dt>
          <dd>{statuses[id].text}</dd>
        </div>
      ))}
    </dl>
  )
}

function RoleTag({ unit }: { unit: Unit }) {
  return (
    <span className="hi-role" style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
      {roles[unit.role].name}
      {unit.magic && '　魔法（沈黙で無効）'}
    </span>
  )
}

export function UnitDetail({
  unit,
  icons,
  children
}: {
  unit: Unit
  icons?: ReactNode
  children?: ReactNode
}) {
  const skill = skillText(unit.ops)
  const ids = mentioned(unit.ops)
  const explained = ids.length === 1 && skill.includes(statuses[ids[0]].text)
  return (
    <section className="hi-detail" aria-live="polite">
      <div className="hi-detail__head">
        <div className="hi-detail__art">
          <Sprite id={unit.id} />
        </div>
        <div>
          <div className="hi-detail__name">
            <h3>{unit.name}</h3>
            {icons}
          </div>
          <RoleTag unit={unit} />
        </div>
      </div>
      <p className="hi-detail__skill">
        {explained && <StatusName id={ids[0]} />}
        {skill}
      </p>
      {children}
      {!explained && <Glossary ids={ids} />}
    </section>
  )
}

const natureName = (nature: Nature) => (nature === 'physical' ? '物理' : elementNames[nature])

export function FormInfo({ form }: { form: EnemyForm }) {
  const start = statusIds.filter((id) => form.start?.[id])
  const prefix = useId()
  return (
    <div className="hi-form">
      <FoeSprite art={form.art} />
      <h3>
        {form.name} <small>HP {form.hp}</small>
      </h3>
      {form.weak || form.resist ? (
        <p>
          {form.weak ? `弱点 ${form.weak.map(natureName).join('・')}（2倍）　` : ''}
          {form.resist ? `耐性 ${form.resist.map(natureName).join('・')}（半減）` : ''}
        </p>
      ) : null}
      {start.length ? (
        <fieldset className="hi-initial">
          <legend>初期バフ・デバフ</legend>
          {start.map((id) => (
            <Fragment key={id}>
              <button type="button" popoverTarget={`${prefix}-${id}`}>
                <span className={`hi-chip is-${statuses[id].kind}`} aria-hidden="true">
                  <span>{statuses[id].mark}</span>
                </span>
                {statuses[id].name} {amountText(id, form.start?.[id] ?? 0)}
              </button>
              <span className="hi-initial-tip" id={`${prefix}-${id}`} popover="auto">
                {statuses[id].text}
              </span>
            </Fragment>
          ))}
        </fieldset>
      ) : null}
    </div>
  )
}
