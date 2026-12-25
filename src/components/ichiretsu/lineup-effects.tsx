import type { CSSProperties } from 'react'
import {
  type GlossaryEntry,
  remainingText,
  type StatusValue,
  statusText
} from '#/lib/ichiretsu/describe'
import { type Op, sideNames } from '#/lib/ichiretsu/engine'
import {
  type CardEffects,
  isEnemyBuff,
  type Mark,
  onlyOnUse,
  ownStatuses
} from '#/lib/ichiretsu/lineup-effects'
import { statuses } from '#/lib/ichiretsu/statuses'
import { StatusIcon } from './icon'

/** The window that explains effects: one picked on its own, or all of a card's. */
export type StatusList = { title: string; entries: GlossaryEntry[] }

const label = ({ team, id }: StatusValue) => `${sideNames[team]}の${statuses[id].name}`

export function markLabel(mark: StatusValue) {
  return `${label(mark)} ${remainingText(mark.team, mark.id, mark.n)}`
}

export function effectsText(card?: CardEffects) {
  if (!card) return ''
  const marks = card.marks.concat(card.usedFoeStatuses)
  return marks.length ? `。${marks.map(label).join('、')}` : ''
}

/** A card has room for two rows, or one per strip when a link sits above enemy buffs. */
const abreast = (count: number, singleRow: boolean) =>
  ({
    '--abreast': Math.max(3, singleRow || count < 5 ? count : Math.ceil(count / 2))
  }) as CSSProperties

export function EffectStrip({
  card,
  selected,
  ops
}: {
  card?: CardEffects
  selected?: CardEffects
  /** The skill of whoever acts. Omit it to leave out the flags. */
  ops?: Op[]
}) {
  if (!card) return null
  const { index, grants } = card
  const start = selected?.index ?? -1
  const end = Math.max(...(selected?.grants.map(({ through }) => through) ?? []))
  const tracing = end > start
  const own = ops ? ownStatuses(ops) : []
  const flags = grants.filter(({ id }) => own.includes(id))
  const linked = tracing && start <= index && index <= end
  const inRange = ({ team, id }: Pick<Mark, 'team' | 'id'>) =>
    selected?.grants.some(
      (range) =>
        range.team === team &&
        range.id === id &&
        (onlyOnUse(team, id) ? range.targets.includes(index) : range.through >= index)
    )
  const extension = linked && index > start ? card.extensions?.find(inRange) : undefined
  const buffsBelowLink = linked ? card.marks.filter(({ team, id }) => isEnemyBuff(team, id)) : []
  const marks = linked ? card.marks.filter(inRange) : card.marks

  return (
    <>
      {flags.length > 0 && (
        <span className="hi-grant" aria-hidden="true">
          {flags.slice(0, 2).map(({ id, team }) => (
            <StatusIcon key={team + id} id={id} />
          ))}
        </span>
      )}
      <span className="hi-card__effects" aria-hidden="true">
        <span
          className="hi-effects"
          data-dim={tracing && !linked ? '' : undefined}
          data-link={
            linked ? (index === start ? 'start' : index === end ? 'end' : 'mid') : undefined
          }
          data-kind={linked && selected ? statuses[selected.grants[0].id].kind : undefined}
          style={abreast(marks.length + (extension ? 1 : 0), buffsBelowLink.length > 0)}
        >
          {linked && index === start ? (
            <span className="hi-effects__arrow" />
          ) : (
            marks.map(({ id }) => <StatusIcon key={id} id={id} />)
          )}
          {extension && <span className="hi-effects__extra">+{extension.to - extension.from}</span>}
        </span>
        {buffsBelowLink.length > 0 && (
          <span className="hi-effects" style={abreast(buffsBelowLink.length, true)}>
            {buffsBelowLink.map(({ id }) => (
              <StatusIcon key={id} id={id} />
            ))}
          </span>
        )}
      </span>
    </>
  )
}

/** Icons for every effect on one side. A tap explains all of them in one window. */
export function EffectIcons({
  title,
  marks,
  onOpen
}: {
  title: string
  marks: Mark[]
  onOpen: (list: StatusList) => void
}) {
  if (!marks.length) return null
  const labels = marks.map(markLabel).join('、')
  return (
    <button
      type="button"
      className="hi-effect"
      aria-label={`${title}　${labels}`}
      title={labels}
      aria-haspopup="dialog"
      onClick={() =>
        onOpen({
          title,
          entries: marks.map(({ team, id, n }) => ({
            id,
            text: statusText({ team, id }),
            amount: remainingText(team, id, n)
          }))
        })
      }
    >
      {marks.map(({ id }) => (
        <StatusIcon key={id} id={id} />
      ))}
    </button>
  )
}
