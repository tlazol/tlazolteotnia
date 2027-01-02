import { memo, type ReactNode, useMemo, useRef, useState } from 'react'
import { orderNotes } from '#/lib/buff-de-buff/describe'
import { getUnit, ofRole, type Role, roles, type Unit } from '#/lib/buff-de-buff/units'
import { Icon } from './icon'
import { UnitDetail } from './parts'
import { SkillText } from './skill-text'
import { Sprite } from './sprite'
import { UnitName } from './unit-name'
import { Sheet, Window } from './windows'

/** So many fit on a wide screen at once, in three columns. */
const FEW = 18

export type RoleTab = Role | 'all'

/** One tab for everyone and one for each of the roles there are. */
export function RoleTabs({
  kinds,
  shown,
  show
}: {
  kinds: Role[]
  shown: RoleTab
  show: (tab: RoleTab) => void
}) {
  return (
    <fieldset className="bdb-tabs">
      <legend>役割</legend>
      {(['all', ...kinds] as const).map((key) => (
        <button
          type="button"
          key={key}
          aria-pressed={shown === key}
          style={
            key === 'all' ? undefined : ({ '--role': roles[key].color } as React.CSSProperties)
          }
          onClick={() => show(key)}
        >
          {key === 'all' ? '全員' : roles[key].name}
        </button>
      ))}
    </fieldset>
  )
}

export function Roster({
  pool,
  order,
  limit,
  guide,
  change,
  wipe,
  undo,
  close
}: {
  pool: string[]
  order: string[]
  limit: number
  guide: ReactNode
  change: (order: string[]) => void
  wipe: (order: string[]) => void
  undo?: string[]
  close: () => void
}) {
  const [role, setRole] = useState<RoleTab>('all')
  const [detail, setDetail] = useState<Unit | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const full = order.length === limit
  const back = order.length ? undefined : undo
  const { members, tabs } = useMemo(() => {
    const available = pool.map(getUnit)
    // Everyone is listed in the order of the tabs, so that each color stays together.
    const members = (Object.keys(roles) as Role[]).flatMap((key) => ofRole(key, available))
    return { members, tabs: [...new Set(members.map((unit) => unit.role))] }
  }, [pool])
  const positions = new Map(order.map((id, index) => [id, index + 1]))
  const remove = (id: string) => change(order.filter((item) => item !== id))
  return (
    <Sheet
      title="編成"
      close={close}
      className="bdb-draft"
      tools={
        <button
          type="button"
          className="bdb-tool"
          disabled={!order.length && !back}
          onClick={() => (back ? change(back) : wipe([]))}
        >
          {back ? '元に戻す' : '全部外す'}
        </button>
      }
    >
      <RoleTabs
        kinds={tabs}
        shown={role}
        show={(tab) => {
          setRole(tab)
          list.current?.scrollTo(0, 0)
        }}
      />
      {guide}
      <ul
        className="bdb-draft__list"
        ref={list}
        data-few={pool.length <= FEW || undefined}
        style={{ '--rows': Math.ceil(pool.length / 3) } as React.CSSProperties}
      >
        {members.map((unit) => {
          if (role !== 'all' && role !== unit.role) return null
          const { id } = unit
          const position = positions.get(id)
          return (
            <li
              key={id}
              data-in={!!position || undefined}
              style={{ '--role': roles[unit.role].color } as React.CSSProperties}
            >
              <Candidate unit={unit} inspect={setDetail} />
              {position ? (
                <button
                  type="button"
                  className="bdb-draft__toggle"
                  aria-label={`${unit.name}を編成から外す`}
                  onClick={() => remove(id)}
                >
                  <b>{position}</b>
                  外す
                </button>
              ) : (
                <button
                  type="button"
                  className="bdb-draft__toggle"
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
      <footer className="bdb-draft__foot">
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
        <button type="button" className="bdb-button" onClick={close}>
          決定
        </button>
      </footer>
      {detail && (
        <Window title="技の詳細" close={() => setDetail(null)}>
          <UnitDetail unit={detail} />
        </Window>
      )}
    </Sheet>
  )
}

// The largest pool contains every ally. Editing the party only changes
// selection buttons, so leave portraits and generated skill text alone.
export const Candidate = memo(function Candidate({
  unit,
  pressed,
  inspect
}: {
  unit: Unit
  pressed?: boolean
  inspect: (unit: Unit) => void
}) {
  const { id } = unit
  return (
    <button
      type="button"
      className="bdb-draft__unit"
      aria-pressed={pressed}
      onClick={() => inspect(unit)}
    >
      <span className="bdb-bust">
        <Sprite id={id} />
      </span>
      <span>
        <b>
          <UnitName unit={unit} whole />
        </b>
        <SkillText ops={unit.ops} />
        {orderNotes(unit.ops)}
      </span>
    </button>
  )
})
