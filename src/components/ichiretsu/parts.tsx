import type { ReactNode } from 'react'
import { enemyActText, mentioned, skillText } from '#/lib/ichiretsu/describe'
import {
  type EnemyForm,
  elementNames,
  type Nature,
  type StatusAmounts
} from '#/lib/ichiretsu/engine'
import { amountText, type StatusId, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { roles, type Unit } from '#/lib/ichiretsu/units'
import { FoeSprite, Sprite } from './sprite'

const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
export function kanji(n: number) {
  const tens = Math.floor(n / 10)
  return `${tens > 1 ? digits[tens] : ''}${tens ? '十' : ''}${digits[n % 10]}`
}

export function StatusChips({
  amounts,
  onPick
}: {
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
            aria-label={`${statuses[id].name} ${amountText(id, amounts[id] ?? 0)}`}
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

export function Glossary({ ids }: { ids: readonly StatusId[] }) {
  if (!ids.length) return null
  return (
    <dl className="hi-glossary">
      {ids.map((id) => (
        <div key={id}>
          <dt>
            <span className={`hi-chip is-${statuses[id].kind}`} aria-hidden="true">
              <span>{statuses[id].mark}</span>
            </span>
            {statuses[id].name}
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

export function UnitDetail({ unit, children }: { unit: Unit; children?: ReactNode }) {
  return (
    <section className="hi-detail" aria-live="polite">
      <div className="hi-detail__head">
        <div className="hi-detail__art">
          <Sprite id={unit.id} />
        </div>
        <div>
          <h3>{unit.name}</h3>
          <RoleTag unit={unit} />
        </div>
      </div>
      <p className="hi-detail__skill">{skillText(unit.ops)}</p>
      {children}
      <Glossary ids={mentioned(unit.ops)} />
    </section>
  )
}

const natureName = (nature: Nature) => (nature === 'physical' ? '物理' : elementNames[nature])

export function FormInfo({ form }: { form: EnemyForm }) {
  const start = statusIds.filter((id) => form.start?.[id])
  return (
    <>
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
          <p className="hi-initial">
            <b>初期状態</b>
            {start.map((id) => (
              <span key={id}>
                {statuses[id].name} {amountText(id, form.start?.[id] ?? 0)}
              </span>
            ))}
          </p>
        ) : null}
        {form.acts.length ? (
          <ol>
            {form.acts.map((act, i) => (
              <li key={i}>
                <b>
                  {act.wait}手{form.acts.length === 1 ? 'ごと' : '後'}
                </b>
                <span>
                  <strong>
                    {act.name}
                    {act.magic && '（魔法）'}
                  </strong>
                  {enemyActText(act.ops)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p>敵の行動なし</p>
        )}
        {form.acts.length > 1 && <p className="hi-note">上から順に繰り返す。手数は行動の間隔。</p>}
      </div>
      <Glossary ids={[...new Set([...start, ...form.acts.flatMap((act) => mentioned(act.ops))])]} />
    </>
  )
}
