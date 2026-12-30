import { type Relic, relicText } from '#/lib/buff-de-buff/relics'
import type { StatusId } from '#/lib/buff-de-buff/statuses'
import { relicsOf, type Trek, tally } from '#/lib/buff-de-buff/trek'
import { type Role, roles } from '#/lib/buff-de-buff/units'
import { Icon, StatusIcon } from './icon'

function iconOf({ haste, welcome, choice, foresight }: Relic) {
  if (haste) return 'speed'
  if (welcome) return 'party'
  if (choice) return 'relic'
  return foresight ? 'map' : 'heart'
}

/** The first status it brings is its face. If it is for whoever has a role, it wears their color. */
function RelicMark({ relic }: { relic: Relic }) {
  const { start = {}, boons = [] } = relic
  const at = boons[0]?.at
  const color = typeof at === 'object' ? roles[at.role as Role].color : undefined
  const [status] = [...boons.map((boon) => boon.status), ...(Object.keys(start) as StatusId[])]
  return (
    <span
      className="bdb-bust bdb-relic"
      data-rare={relic.rare}
      aria-hidden="true"
      style={color ? ({ '--role': color } as React.CSSProperties) : undefined}
    >
      {status ? <StatusIcon id={status} /> : <Icon name={iconOf(relic)} />}
    </span>
  )
}

/** Some relics count what the party has been through, or who is in it. They tell how much by now. */
export function RelicCard({ relic, trek }: { relic: Relic; trek: Trek }) {
  return (
    <>
      <RelicMark relic={relic} />
      <span>
        <b>
          {relic.name}
          {relic.rare && <small className="bdb-rare">レア</small>}
        </b>
        {relicText(relic, tally(trek, relic))}
      </span>
    </>
  )
}

export const CarriedRelics = ({ trek }: { trek: Trek }) =>
  relicsOf(trek).map((relic) => (
    <li key={relic.id}>
      <span className="bdb-draft__unit">
        <RelicCard relic={relic} trek={trek} />
      </span>
    </li>
  ))
