import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  foeAt,
  openLanes,
  RELIC_EVERY,
  type Reward,
  type Trek,
  trekMap,
  wayAhead
} from '#/lib/buff-de-buff/trek'
import { Natures } from './battle-field'
import { Icon } from './icon'
import { FoeFace } from './sprite'

/** Where an enemy stands on the map. */
export type Place = { row: number; lane: number }

export const samePlace = (a?: Place, b?: Place) => a?.row === b?.row && a?.lane === b?.lane

export function RewardMark({ reward }: { reward: Reward }) {
  return (
    <span className="bdb-reward">
      <Icon name={reward === 'ally' ? 'party' : 'heart'} />
      {reward === 'ally' ? '仲間' : '回復'}
    </span>
  )
}

/** Every enemy of the run, climbing from the first to the last. Anyone can be looked at, even
 * where no way leads any more. */
export function TrekMap({
  trek,
  picked,
  pick
}: {
  trek: Trek
  picked?: Place
  pick: (place: Place) => void
}) {
  const { seed, won, path } = trek
  const map = useMemo(() => trekMap(seed), [seed])
  const ahead = useMemo(() => wayAhead(trek), [trek])
  const open = path.length > won ? [] : openLanes(trek)
  const here = useRef<HTMLLIElement>(null)
  // On a small screen the map is taller than its room.
  useLayoutEffect(() => {
    here.current?.scrollIntoView({ block: 'center' })
  }, [])

  function state(row: number, lane: number) {
    if (row < path.length) return path[row] === lane ? 'taken' : 'shut'
    if (!ahead[row].includes(lane)) return 'shut'
    return row === won ? 'open' : undefined
  }

  /** The line between two enemies looks like the way it is part of. */
  function lineState(row: number, lane: number, to: number) {
    const from = state(row, lane)
    const next = state(row + 1, to)
    if (from === 'taken' && (next === 'taken' || next === 'open')) return next
    return from === 'shut' || next === 'shut' ? 'shut' : undefined
  }

  return (
    <ol className="bdb-map">
      {map.map((spots, row) => (
        <li key={row} ref={row === won ? here : undefined}>
          {row < map.length - 1 && (
            <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
              {spots.flatMap(({ exits }, lane) =>
                exits.map((to) => (
                  <path
                    key={`${lane}${to}`}
                    d={`M${lane} 1L${to} 0`}
                    data-state={lineState(row, lane, to)}
                  />
                ))
              )}
            </svg>
          )}
          <b className="bdb-map__row" aria-hidden="true">
            {row + 1}
          </b>
          {(row + 1) % RELIC_EVERY === 0 && <small className="bdb-map__relic">形見</small>}
          {spots.map(({ reward }, lane) => {
            const { forms } = foeAt(trek, row, lane)
            const [{ name, art }] = forms
            const place = { row, lane }
            return (
              <button
                key={lane}
                type="button"
                aria-label={[
                  `${row + 1}戦目 ${name}`,
                  reward && (reward === 'ally' ? '勝つと仲間が加わる' : '勝つとHPが回復'),
                  open.includes(lane) && row === won && '次に進める'
                ]
                  .filter(Boolean)
                  .join('、')}
                aria-pressed={samePlace(picked, place)}
                data-state={state(row, lane)}
                onClick={() => pick(place)}
              >
                <span className="bdb-bust is-foe">
                  <FoeFace art={art} />
                </span>
                <span className="bdb-map__name">
                  {name}
                  {reward && <RewardMark reward={reward} />}
                  {forms.length === 1 && <Natures form={forms[0]} />}
                </span>
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
