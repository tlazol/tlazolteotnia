import { remainingText, type StatusValue } from '#/lib/ichiretsu/describe'
import { FOE, type Team } from '#/lib/ichiretsu/engine'
import { type CardEffects, isEnemyBuff, type Mark, onlyOnUse } from '#/lib/ichiretsu/lineup-effects'
import { statuses } from '#/lib/ichiretsu/statuses'
import { StatusIcon } from './icon'

const side = (team: Team) => (team === FOE ? '敵' : '味方')
const label = ({ team, id }: StatusValue) => `${side(team)}の${statuses[id].name}`

export function markLabel(mark: StatusValue) {
  return `${label(mark)} ${remainingText(mark.team, mark.id, mark.n)}`
}

export function effectsText(card?: CardEffects) {
  if (!card) return ''
  const marks = card.marks.concat(card.usedFoeDebuffs)
  return marks.length ? `。${marks.map(label).join('、')}` : ''
}

export function EffectStrip({
  card,
  selected,
  showGrant
}: {
  card?: CardEffects
  selected?: CardEffects
  showGrant: boolean
}) {
  if (!card) return null
  const { index, grants } = card
  const start = selected?.index ?? -1
  const end = Math.max(...(selected?.grants.map(({ through }) => through) ?? []))
  const tracing = end > start
  const linked = tracing && start <= index && index <= end
  const buffsBelowLink = linked ? card.marks.filter(({ team, id }) => isEnemyBuff(team, id)) : []
  const marks =
    linked && selected
      ? card.marks.filter(({ id, team }) =>
          selected.grants.some(
            (range) =>
              range.team === team &&
              range.id === id &&
              (onlyOnUse(team, id) ? range.targets.includes(index) : range.through >= index)
          )
        )
      : card.marks

  return (
    <>
      {showGrant && grants.length > 0 && (
        <span className="hi-grant" aria-hidden="true">
          {grants.slice(0, 2).map(({ id, team }) => (
            <StatusIcon key={team + id} id={id} />
          ))}
        </span>
      )}
      <span
        className="hi-effects"
        aria-hidden="true"
        data-dim={tracing && !linked ? '' : undefined}
        data-link={linked ? (index === start ? 'start' : index === end ? 'end' : 'mid') : undefined}
        data-kind={linked && selected ? statuses[selected.grants[0].id].kind : undefined}
      >
        {linked && index === start ? (
          <span className="hi-effects__arrow">➜</span>
        ) : (
          marks.map(({ id }) => <StatusIcon key={id} id={id} />)
        )}
      </span>
      {buffsBelowLink.length > 0 && (
        <span className="hi-effects" aria-hidden="true">
          {buffsBelowLink.map(({ id }) => (
            <StatusIcon key={id} id={id} />
          ))}
        </span>
      )}
    </>
  )
}

export function EffectIcons({ marks, onPick }: { marks?: Mark[]; onPick: (mark: Mark) => void }) {
  return marks?.map((mark) => (
    <button
      key={mark.id}
      type="button"
      className="hi-effect"
      aria-label={markLabel(mark)}
      title={markLabel(mark)}
      aria-haspopup="dialog"
      onClick={() => onPick(mark)}
    >
      <StatusIcon id={mark.id} />
    </button>
  ))
}
