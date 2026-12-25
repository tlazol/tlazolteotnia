import type { CSSProperties, ReactNode } from 'react'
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

/** The line and the travelling light follow the same path. A missing enemy turn
 * or an empty slot occupies no step, even between two linked actions.
 * A glance adds the line and the stars but leaves every status icon as it was. */
export function traceEffects(
  source: CardEffects,
  cards: readonly (CardEffects | undefined)[],
  glance = false
) {
  const { index: start, grants } = source
  const end = Math.max(...grants.map(({ through }) => through))
  if (end <= start) return

  let steps = 0
  const links = cards.map((card): CardLink | undefined => {
    if (!card) return undefined
    if (card.index < start || card.index > end) return glance ? undefined : 'dim'
    const ranges = grants.filter(({ through }) => through > start && through >= card.index)
    const position = card.index === start ? 'start' : card.index === end ? 'end' : 'mid'
    const { trails, ...icons } = linkEffects(card, ranges, position === 'start')
    return { start, step: steps++, position, trails, ...(glance ? undefined : icons) }
  })
  const hop = Math.min(180, 720 / Math.max(1, steps - 1))
  return { links, hop }
}

export type CardLink =
  | 'dim'
  | (Pick<LinkEffects, 'trails'> &
      Partial<LinkEffects> & {
        start: number
        step: number
        position: 'start' | 'mid' | 'end'
      })

type LinkEffects = ReturnType<typeof linkEffects>

// A status can last through a card without affecting its action. An attack
// can also use a status held by the other side.
function linkEffects(card: CardEffects, ranges: CardEffects['grants'], source: boolean) {
  const { index } = card
  const matches = ({ team, id }: Pick<Mark, 'team' | 'id'>) =>
    ranges.some(
      (range) =>
        range.team === team &&
        range.id === id &&
        (!onlyOnUse(team, id) || range.targets.includes(index))
    )
  const marks = card.marks.filter(matches)
  const trails = (['buff', 'debuff'] as const).flatMap((kind) => {
    const same = ranges.filter(({ id }) => statuses[id].kind === kind)
    if (!same.length) return []
    return [
      {
        kind,
        stop: same.every(({ through }) => through === index),
        used: !source && same.some(({ targets }) => targets.includes(index))
      }
    ]
  })
  return {
    trails,
    marks,
    extension: !source ? card.extensions?.find(matches) : undefined
  }
}

export function CardContents({
  card,
  trace,
  ops,
  children
}: {
  card?: CardEffects
  trace?: CardLink
  /** The skill of whoever acts. Omit it to leave out the flags. */
  ops?: Op[]
  children?: ReactNode
}) {
  if (!card) return <span className="hi-card__face">{children}</span>
  const link = trace === 'dim' ? undefined : trace
  const own = ops ? ownStatuses(ops) : []
  const flags = card.grants.filter(({ id }) => own.includes(id))
  const linked = link?.marks
  const buffsBelowLink = linked ? card.marks.filter(({ team, id }) => isEnemyBuff(team, id)) : []
  const marks = linked ?? card.marks
  const extension = link?.extension

  return (
    <>
      <span className="hi-card__face">
        {children}
        {link?.trails.map(
          ({ kind, used }) =>
            used && (
              <span
                key={kind + link.start}
                className="hi-impact"
                data-use={kind}
                aria-hidden="true"
              >
                <span className="hi-spark" />
              </span>
            )
        )}
      </span>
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
          data-dim={trace === 'dim' ? '' : undefined}
          data-link={link?.position}
          style={abreast(marks.length + (extension ? 1 : 0), buffsBelowLink.length > 0)}
        >
          {link?.trails.map(({ kind, stop }) => (
            <span
              key={kind + link.start}
              className="hi-trail"
              data-kind={kind}
              data-stop={stop || undefined}
            />
          ))}
          {(!linked || link?.position !== 'start') &&
            marks.map(({ id }) => <StatusIcon key={id} id={id} />)}
          {extension && (
            <span className="hi-effects__extra" data-kind={statuses[extension.id].kind}>
              +{extension.to - extension.from}
            </span>
          )}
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
