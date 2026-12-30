import { type Relic, relicText } from '#/lib/buff-de-buff/relics'
import type { StatusId } from '#/lib/buff-de-buff/statuses'
import { Icon, StatusIcon } from './icon'

/** The first status it brings is its face. */
function RelicMark({ relic: { start = {}, boons = [], haste, rare } }: { relic: Relic }) {
  const [status] = [...(Object.keys(start) as StatusId[]), ...boons.map((boon) => boon.status)]
  return (
    <span className="bdb-bust bdb-relic" data-rare={rare} aria-hidden="true">
      {status ? <StatusIcon id={status} /> : <Icon name={haste ? 'speed' : 'heart'} />}
    </span>
  )
}

export function RelicCard({ relic }: { relic: Relic }) {
  return (
    <>
      <RelicMark relic={relic} />
      <span>
        <b>
          {relic.name}
          {relic.rare && <small className="bdb-rare">レア</small>}
        </b>
        {relicText(relic)}
      </span>
    </>
  )
}

export const CarriedRelics = ({ relics }: { relics: Relic[] }) =>
  relics.map((relic) => (
    <li key={relic.id}>
      <span className="bdb-draft__unit">
        <RelicCard relic={relic} />
      </span>
    </li>
  ))
