import { Fragment, type ReactNode, useId } from 'react'
import {
  actionName,
  foeSkill,
  foeTiming,
  type GlossaryEntry,
  skillGlossary,
  skillText,
  statusText,
  type StatusValue
} from '#/lib/ichiretsu/describe'
import {
  type EnemyForm,
  elementNames,
  FOE,
  type Nature,
  type StatusAmounts,
  type Team,
  US
} from '#/lib/ichiretsu/engine'
import { foeLore } from '#/lib/ichiretsu/foe-lore'
import type { FoeTiming, FoeTurn } from '#/lib/ichiretsu/lineup'
import { amountText, type StatusId, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { roles, type Unit } from '#/lib/ichiretsu/units'
import { StatusIcon } from './icon'
import { markLabel } from './lineup-effects'
import { FoeSprite, Sprite } from './sprite'

export function activeStatuses(team: Team, amounts: StatusAmounts = {}) {
  const active: StatusValue[] = []
  for (const id of statusIds) {
    const n = amounts[id]
    if (n) active.push({ id, team, n })
  }
  return active
}

export function StatusChips({
  active,
  onPick
}: {
  active: StatusValue[]
  onPick: (status: StatusValue) => void
}) {
  return (
    <ul className="hi-chips">
      {active.map((status) => {
        const { id, n } = status
        return (
          <li key={id}>
            <button
              type="button"
              className="hi-chip"
              onClick={() => onPick(status)}
              aria-label={markLabel(status)}
              title={`${statuses[id].name}　${statusText(status)}`}
            >
              <StatusIcon id={id} />
              <b>{n}</b>
            </button>
          </li>
        )
      })}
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

function StatusName({ id, amount }: { id: StatusId; amount?: string }) {
  const status = statuses[id]
  return (
    <span className="hi-status-name">
      <StatusIcon id={id} />
      {status.name}
      {amount && `（${amount}）`}
    </span>
  )
}

export function Glossary({ entries }: { entries: GlossaryEntry[] }) {
  if (!entries.length) return null
  return (
    <dl className="hi-glossary">
      {entries.map(({ id, text, amount }) => (
        <div key={id}>
          <dt>
            <StatusName id={id} amount={amount} />
          </dt>
          <dd>{text}</dd>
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
  const entries = skillGlossary(unit.ops, US)
  const explained = entries.length === 1 && skill.includes(entries[0].text)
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
        {explained && <StatusName id={entries[0].id} />}
        {skill}
      </p>
      {children}
      {!explained && <Glossary entries={entries} />}
    </section>
  )
}

export function FoeTurnDetail({
  at,
  move,
  icons
}: {
  at: FoeTiming
  move: FoeTurn
  icons?: ReactNode
}) {
  return (
    <section className="hi-detail" aria-live="polite">
      <div className="hi-detail__head">
        <div className="hi-detail__art is-foe">
          <FoeSprite art={move.form.art} />
        </div>
        <div>
          <div className="hi-detail__name">
            <h3>{move.form.name}</h3>
            {icons}
          </div>
          <span className="hi-note">
            {foeTiming(at)}　<b>{actionName(move.act)}</b>
          </span>
        </div>
      </div>
      <p className="hi-detail__skill">{foeSkill(move)}</p>
      <Glossary entries={skillGlossary(move.act.ops, FOE)} />
    </section>
  )
}

const natureName = (nature: Nature) => (nature === 'physical' ? '物理' : elementNames[nature])

export function FormInfo({ form }: { form: EnemyForm }) {
  const start = activeStatuses(FOE, form.start)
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
          {start.map((status) => (
            <Fragment key={status.id}>
              <button type="button" popoverTarget={`${prefix}-${status.id}`}>
                <StatusIcon id={status.id} />
                {statuses[status.id].name} {amountText(status.id, status.n)}
              </button>
              <span className="hi-initial-tip" id={`${prefix}-${status.id}`} popover="auto">
                {statusText(status, FOE)}
              </span>
            </Fragment>
          ))}
        </fieldset>
      ) : null}
      <p className="hi-lore">{foeLore[form.art]}</p>
    </div>
  )
}
