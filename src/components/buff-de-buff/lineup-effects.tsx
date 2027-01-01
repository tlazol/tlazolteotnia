import type { CSSProperties, ReactNode } from 'react'
import {
  type GlossaryEntry,
  remainingText,
  type StatusValue,
  statusText
} from '#/lib/buff-de-buff/describe'
import { type Op, sideNames } from '#/lib/buff-de-buff/engine'
import type { Helper } from '#/lib/buff-de-buff/helpers'
import {
  type CardEffects,
  type Mark,
  onlyOnUse,
  ownStatuses
} from '#/lib/buff-de-buff/lineup-effects'
import { statuses } from '#/lib/buff-de-buff/statuses'
import { StatusIcon } from './icon'
import { FoeFace, UnitFace } from './sprite'

/** The window that explains effects: one picked on its own, or all of a card's. */
export type StatusList = { title: string; entries: GlossaryEntry[] }

const label = ({ team, id }: StatusValue) => `${sideNames[team]}の${statuses[id].name}`

export function markLabel(mark: StatusValue) {
  return `${label(mark)} ${remainingText(mark.team, mark.id, mark.n, mark.grants)}`
}

/** The statuses held or used here, each of the holder's own with whoever gave it. */
export function effectsText(card?: CardEffects, helpers: readonly Helper[] = []) {
  if (!card) return ''
  const held = card.marks.map((mark) => {
    const givers = helpers.filter(({ given }) => given.includes(mark.id))
    return (
      label(mark) +
      (givers.length ? `（${givers.map(({ giver }) => giver.name).join('、')}から）` : '')
    )
  })
  const marks = held.concat(card.usedFoeStatuses.map(label))
  return marks.length ? `。${marks.join('、')}` : ''
}

/** A card has room for two rows. */
const abreast = (count: number, faces: number) =>
  ({
    '--count': count,
    '--faces': faces,
    '--abreast': Math.max(3, count < 5 ? count : Math.ceil(count / 2))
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
    const applied = same.filter(({ targets }) => targets.includes(index))
    return [
      {
        kind,
        stop: same.every(({ through }) => through === index),
        used: !source && applied.length > 0,
        lesser: applied.every(({ lesser }) => lesser?.includes(index))
      }
    ]
  })
  return {
    trails,
    marks,
    extension: !source ? card.extensions?.find(matches) : undefined
  }
}

/** The face of whoever put a status there. Nobody has to know its icon to see who helps whom. */
function HelperFace({
  helper: { giver, kind, idle },
  above
}: {
  helper: Helper
  /** Where faces overlap, whoever helps this action stays in front. */
  above: number
}) {
  return (
    <span
      className="bdb-helper"
      data-kind={kind}
      data-idle={idle || undefined}
      style={{ zIndex: above }}
    >
      {'art' in giver ? <FoeFace art={giver.art} /> : <UnitFace id={giver.id} />}
    </span>
  )
}

export function CardContents({
  card,
  helpers = [],
  trace,
  ops,
  children
}: {
  card?: CardEffects
  helpers?: Helper[]
  trace?: CardLink
  /** The skill of whoever acts. Omit it to leave out the flags. */
  ops?: Op[]
  children?: ReactNode
}) {
  if (!card) return <span className="bdb-card__face">{children}</span>
  const link = trace === 'dim' ? undefined : trace
  const own = ops ? ownStatuses(ops) : []
  const flags = card.grants.filter(({ id }) => own.includes(id))
  const linked = link?.marks
  // An open card names its own skill, so the cards show icons. Otherwise a face stands for
  // every status it gave, and only what nobody gave keeps its icon.
  const faces = trace && (trace === 'dim' || linked) ? [] : helpers
  const marks = (linked ?? card.marks).filter(
    ({ id }) => !faces.some(({ given }) => given.includes(id))
  )
  const extension = link?.extension

  const count = faces.length + marks.length + (extension ? 1 : 0)

  return (
    <>
      <span className="bdb-card__face">
        {children}
        {link?.trails.map(
          ({ kind, used, lesser }) =>
            used && (
              <span
                key={kind + link.start}
                className="bdb-impact"
                data-use={kind}
                data-lesser={lesser || undefined}
                aria-hidden="true"
              >
                <span className="bdb-spark" />
              </span>
            )
        )}
      </span>
      {flags.length > 0 && (
        <span className="bdb-grant" aria-hidden="true">
          {flags.slice(0, 2).map(({ id, team }) => (
            <StatusIcon key={team + id} id={id} />
          ))}
        </span>
      )}
      <span className="bdb-card__effects" aria-hidden="true">
        <span
          className="bdb-effects"
          data-dim={trace === 'dim' ? '' : undefined}
          data-link={link?.position}
          data-five={count === 5 || undefined}
          style={abreast(count, faces.length)}
        >
          {link?.trails.map(({ kind, stop }) => (
            <span
              key={kind + link.start}
              className="bdb-trail"
              data-kind={kind}
              data-stop={stop || undefined}
            />
          ))}
          {faces.map((helper, i) => (
            <HelperFace
              key={helper.giver.name + helper.kind}
              helper={helper}
              above={faces.length - i}
            />
          ))}
          {(!linked || link?.position !== 'start') &&
            marks.map(({ id }) => <StatusIcon key={id} id={id} />)}
          {extension && (
            <span className="bdb-effects__extra" data-kind={statuses[extension.id].kind}>
              +{extension.to - extension.from}
            </span>
          )}
        </span>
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
      className="bdb-effect"
      aria-label={`${title}　${labels}`}
      title={labels}
      aria-haspopup="dialog"
      onClick={() =>
        onOpen({
          title,
          entries: marks.map(({ team, id, n, grants }) => ({
            id,
            text: statusText({ team, id }),
            amount: remainingText(team, id, n, grants)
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
