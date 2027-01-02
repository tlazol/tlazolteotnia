import type { ReactNode } from 'react'
import {
  actionName,
  extensionDetails,
  flipDetails,
  foeTiming,
  followingNote,
  type GlossaryEntry,
  natureDetails,
  type StatusValue,
  skillGlossary,
  statusText,
  toldByEffect
} from '#/lib/buff-de-buff/describe'
import {
  type EnemyForm,
  FOE,
  natureNames,
  type StatusAmounts,
  type Team,
  US
} from '#/lib/buff-de-buff/engine'
import { foeLore } from '#/lib/buff-de-buff/foe-lore'
import type { FoeTiming, FoeTurn } from '#/lib/buff-de-buff/foe-turns'
import { isGrown, rootOf } from '#/lib/buff-de-buff/growth'
import type { CardEffects } from '#/lib/buff-de-buff/lineup-effects'
import {
  amountText,
  extendableDebuffs,
  opposites,
  type StatusId,
  stackText,
  statuses,
  statusFamilies,
  statusIds
} from '#/lib/buff-de-buff/statuses'
import { getUnit, roles, type Unit } from '#/lib/buff-de-buff/units'
import { StatusIcon } from './icon'
import { markLabel } from './lineup-effects'
import { FoeSkillText, SkillText } from './skill-text'
import { FoeFace, Sprite } from './sprite'
import { nameLength, UnitName } from './unit-name'

export function activeStatuses(
  team: Team,
  amounts: StatusAmounts = {},
  stacks: StatusAmounts = {}
) {
  const active: StatusValue[] = []
  for (const id of statusIds) {
    const n = amounts[id]
    const grants = stacks[id]
    if (n) active.push({ id, team, n, ...(grants && { grants }) })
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
    <ul className="bdb-chips">
      {active.map((status) => {
        const { id, n, grants } = status
        return (
          <li key={id}>
            <button
              type="button"
              className="bdb-chip"
              onClick={() => onPick(status)}
              aria-label={markLabel(status)}
              title={`${statuses[id].name}　${statusText(status)}`}
            >
              <StatusIcon id={id} />
              <b>{n}</b>
              {grants && <small>{stackText(id, grants)}</small>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function HealthBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="bdb-hp" data-low={value <= max * 0.3 || undefined}>
      <div className="bdb-hp__track" role="img" aria-label={`${label} ${value}／${max}`}>
        <i style={{ width: `${(100 * value) / max}%` }} />
        <em style={{ width: `${(100 * value) / max}%` }} />
      </div>
      <span className="bdb-hp__number" aria-hidden="true">
        <b>{value}</b>/{max}
      </span>
    </div>
  )
}

function StatusName({ id, amount }: { id: StatusId; amount?: string }) {
  const status = statuses[id]
  return (
    <span className="bdb-status-name">
      <StatusIcon id={id} />
      {status.name}
      {amount && <small>{amount}</small>}
    </span>
  )
}

export function Glossary({ entries, label }: { entries: GlossaryEntry[]; label?: string }) {
  if (!entries.length) return null
  return (
    <dl className="bdb-glossary" aria-label={label}>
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
    <span className="bdb-role">
      {roles[unit.role].name}
      {unit.spell && '　呪文（沈黙で無効）'}
    </span>
  )
}

function SkillList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details
      className="bdb-skill-list"
      onToggle={({ currentTarget }) => {
        if (currentTarget.open) currentTarget.scrollIntoView({ block: 'start' })
      }}
    >
      <summary>{title}</summary>
      {children}
    </details>
  )
}

const extendableFamilies = statusFamilies
  .map((family) => ({
    family,
    ids: extendableDebuffs.filter((id) => statuses[id].family === family)
  }))
  .filter(({ ids }) => ids.length)

function ExtendableDebuffs({ effects }: { effects?: CardEffects }) {
  return (
    <SkillList title={`延長できるデバフ（${extendableDebuffs.length}種）`}>
      <dl>
        {extendableFamilies.map(({ family, ids }) => (
          <div key={family}>
            <dt>{family}</dt>
            <dd>
              {ids.map((id) => (
                <span
                  key={id}
                  data-active={effects?.extensions?.some((item) => item.id === id) || undefined}
                >
                  {statuses[id].name}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p>
        毒や出血のように残りターン数のないデバフは延長できない。爆弾や死の宣告などの仕掛けも延長できず、発動も遅れない。
      </p>
    </SkillList>
  )
}

function FlipPairs() {
  return (
    <SkillList title={`反転する組み合わせ（全${opposites.length}組）`}>
      <p>
        片方だけなら、もう片方に変わる。両方かかっていれば、残りターン数や回数、強さが入れ替わる。一覧にない効果は変わらない。
      </p>
      <ul className="bdb-flip-pairs">
        {opposites.map(([buff, debuff]) => (
          <li key={buff}>
            <span>{statuses[buff].name}</span>⇄<span>{statuses[debuff].name}</span>
          </li>
        ))}
      </ul>
    </SkillList>
  )
}

export function UnitDetail({
  unit,
  effects,
  icons,
  children
}: {
  unit: Unit
  effects?: CardEffects
  icons?: ReactNode
  children?: ReactNode
}) {
  const entries = skillGlossary(unit.ops, US, effects)
  const extensions = extensionDetails(unit.ops, effects)
  const inOrder = [...flipDetails(unit.ops, effects), ...natureDetails(unit.ops, effects)]
  const note = followingNote(unit.ops)
  // The lineup tells the nature itself, so there the statuses come before the rule.
  const following = note && <p className="bdb-detail__following bdb-note">{note}</p>
  const pairs = unit.ops.some((op) => op.do === 'flip') && <FlipPairs />
  const explained =
    entries.length === 1 && unit.ops.some((op) => op.do === 'give' && toldByEffect(op))
  return (
    <section
      className="bdb-detail"
      aria-live="polite"
      style={
        { '--role': roles[unit.role].color, '--length': nameLength(unit) } as React.CSSProperties
      }
    >
      <div className="bdb-detail__head">
        <div className="bdb-detail__art">
          <Sprite id={unit.id} />
        </div>
        <div>
          <div className="bdb-detail__name">
            <h3>
              <UnitName unit={unit} />
            </h3>
            {icons}
          </div>
          <RoleTag unit={unit} />
        </div>
      </div>
      <p className="bdb-detail__skill">
        {explained && <StatusName id={entries[0].id} amount={entries[0].amount} />}
        <SkillText ops={unit.ops} />
      </p>
      {isGrown(unit.id) && (
        <p className="bdb-detail__before bdb-note">
          ひらめく前　
          <SkillText ops={getUnit(rootOf(unit.id)).ops} />
        </p>
      )}
      {inOrder.length > 0 && (
        <div className="bdb-detail__order">
          {inOrder.map(({ label, text }) => (
            <p key={label}>
              <span className="bdb-note">{label}</span>
              {text}
            </p>
          ))}
        </div>
      )}
      {!effects && following}
      {extensions.length > 0 && (
        <div className="bdb-detail__extensions bdb-note">
          {extensions.map(({ id, text }) => (
            <span key={id ?? text}>
              {id && <StatusIcon id={id} />}
              {text}
            </span>
          ))}
        </div>
      )}
      {unit.ops.some((op) => op.do === 'extend' && op.to === 'foe') && (
        <ExtendableDebuffs effects={effects} />
      )}
      {!effects && pairs}
      {children}
      {!explained && <Glossary entries={entries} />}
      {effects && following}
      {effects && pairs}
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
    <section className="bdb-detail" aria-live="polite">
      <div className="bdb-detail__head">
        <div className="bdb-detail__art is-foe">
          <FoeFace art={move.form.art} />
        </div>
        <div>
          <div className="bdb-detail__name">
            <h3>{move.form.name}</h3>
            {icons}
          </div>
          <span className="bdb-note">
            {foeTiming(at)}　<b>{actionName(move.act)}</b>
          </span>
        </div>
      </div>
      <p className="bdb-detail__skill">
        <FoeSkillText move={move} />
      </p>
      <Glossary entries={skillGlossary(move.act.ops, FOE)} />
    </section>
  )
}

/** What to know about an enemy before the fight. */
export function FormInfo({ form }: { form: EnemyForm }) {
  const start = activeStatuses(FOE, form.start)
  return (
    <section
      className="bdb-form"
      aria-live="polite"
      style={{ '--length': form.name.length } as React.CSSProperties}
    >
      <h3>{form.name}</h3>
      <p className="bdb-lore">{foeLore[form.art]}</p>
      <dl className="bdb-form__facts">
        <div>
          <dt>HP</dt>
          <dd>
            <b>{form.hp}</b>
          </dd>
        </div>
        {form.weak && (
          <div>
            <dt>弱点</dt>
            <dd>
              {form.weak.map((nature) => natureNames[nature]).join('・')}
              <small>2倍</small>
            </dd>
          </div>
        )}
        {form.resist && (
          <div>
            <dt>耐性</dt>
            <dd>
              {form.resist.map((nature) => natureNames[nature]).join('・')}
              <small>半減</small>
            </dd>
          </div>
        )}
      </dl>
      {start.length > 0 && (
        <Glossary
          label="初期バフ・デバフ"
          entries={start.map((status) => ({
            id: status.id,
            text: statusText(status, FOE),
            amount: amountText(status.id, status.n)
          }))}
        />
      )}
    </section>
  )
}
