import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react'
import { natureNames } from '#/lib/buff-de-buff/engine'
import {
  foeAt,
  openLanes,
  type Reward,
  type Trek,
  trekMap,
  wayAhead
} from '#/lib/buff-de-buff/trek'
import {
  CAMP,
  type Point,
  paintLand,
  relicSpots,
  roads,
  spotAt
} from '#/lib/buff-de-buff/trek-land'
import { Natures } from './battle-field'
import { Icon } from './icon'
import { FoeFace, Sprite } from './sprite'

/** Where an enemy stands on the map. */
export type Place = { row: number; lane: number }

export const samePlace = (a?: Place, b?: Place) => a?.row === b?.row && a?.lane === b?.lane

const RewardIcon = ({ reward }: { reward: Reward }) => (
  <Icon name={reward === 'ally' ? 'party' : 'heart'} />
)

export function RewardMark({ reward }: { reward: Reward }) {
  return (
    <span className="bdb-reward">
      <RewardIcon reward={reward} />
      {reward === 'ally' ? '仲間' : '回復'}
    </span>
  )
}

const at = ({ along, across }: Point) =>
  ({ '--along': along, '--across': across }) as React.CSSProperties

/** Which way the map lies is up to the stylesheet, so a road is drawn across and along the way. */
const pathOf = (curves: ReturnType<typeof roads>[number]['curves']) =>
  curves
    .map(([from, ...rest]) => {
      const [start, ...turns] = [from, ...rest].map(({ across, along }) => `${across} ${along}`)
      return `M${start}C${turns.join(' ')}`
    })
    .join('')

/** The whole run on one piece of land, from the camp to the last enemy. Anyone can be looked at,
 * even where no way leads any more. */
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
  const ways = useMemo(() => roads(seed), [seed])
  const ahead = useMemo(() => wayAhead(trek), [trek])
  const open = path.length > won ? [] : openLanes(trek)
  const plot = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  // The map is larger than most screens.
  useLayoutEffect(() => {
    next.current?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  }, [])

  function state(row: number, lane: number) {
    if (row < path.length) return row < 0 || path[row] === lane ? 'taken' : 'shut'
    if (!ahead[row].includes(lane)) return 'shut'
    return row === won ? 'open' : undefined
  }

  /** The road between two enemies looks like the way it is part of. */
  function roadState(row: number, lane: number, to: number) {
    const from = state(row, lane)
    const end = state(row + 1, to)
    if (from === 'taken' && (end === 'taken' || end === 'open')) return end
    return from === 'shut' || end === 'shut' ? 'shut' : undefined
  }

  return (
    <div
      className="bdb-map"
      onWheel={({ currentTarget: view, deltaY }) => {
        // A mouse has only the one wheel, also where the map lies on its side.
        if (view.scrollHeight <= view.clientHeight)
          view.scrollBy({ left: deltaY, behavior: 'instant' })
      }}
    >
      <div className="bdb-map__land">
        <div className="bdb-map__plot" ref={plot}>
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            <g>
              {ways.map(({ row, lane, to, curves }) => (
                <path
                  key={`${row}${lane}${to}`}
                  d={pathOf(curves)}
                  data-state={roadState(row, lane, to)}
                  data-picked={samePlace(picked, { row: row + 1, lane: to }) || undefined}
                />
              ))}
            </g>
          </svg>
          {relicSpots(seed).map((spot, i) => (
            <small
              key={spot.along}
              className="bdb-map__relic"
              style={at(spot)}
              hidden={trek.relics.length > i}
            >
              形見
            </small>
          ))}
          <ol>
            {map.map((spots, row) => (
              <li key={row}>
                {spots.map(({ reward }, lane) => {
                  const { forms } = foeAt(trek, row, lane)
                  const [{ name, art, weak = [] }] = forms
                  const place = { row, lane }
                  return (
                    <button
                      key={lane}
                      type="button"
                      ref={row === won && lane === (path[won] ?? open[0]) ? next : undefined}
                      aria-label={[
                        `${row + 1}戦目 ${name}`,
                        `弱点は${weak.map((nature) => natureNames[nature]).join('と')}`,
                        reward && (reward === 'ally' ? '勝つと仲間が加わる' : '勝つとHPが回復'),
                        open.includes(lane) && row === won && '次に進める'
                      ]
                        .filter(Boolean)
                        .join('、')}
                      aria-pressed={samePlace(picked, place)}
                      data-state={state(row, lane)}
                      style={at(spotAt(seed, row, lane))}
                      onClick={({ currentTarget }) => {
                        pick(place)
                        currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                      }}
                    >
                      <span className="bdb-map__token">
                        <FoeFace art={art} />
                      </span>
                      {reward && (
                        <span className="bdb-map__gain">
                          <RewardIcon reward={reward} />
                        </span>
                      )}
                      <span className="bdb-map__name">
                        {name}
                        <Natures form={forms[0]} />
                      </span>
                    </button>
                  )
                })}
              </li>
            ))}
          </ol>
          {trek.party.length > 0 && (
            <span
              className="bdb-map__party"
              style={at(won ? spotAt(seed, won - 1, path[won - 1]) : CAMP)}
            >
              {trek.order.slice(0, 3).map((id) => (
                <Sprite key={id} id={id} />
              ))}
            </span>
          )}
        </div>
        <Land seed={seed} plot={plot} />
      </div>
    </div>
  )
}

/** The land is painted to the size of the map. It comes after the plot, which it measures. */
function Land({ seed, plot }: { seed: number; plot: RefObject<HTMLDivElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const room = plot.current
    const land = canvas?.parentElement
    if (!canvas || !room || !land) return
    const watch = new ResizeObserver(() => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
      const texel = Math.max(1, Math.round(rem * 0.3))
      const token = room.querySelector<HTMLElement>('.bdb-map__token')?.offsetWidth ?? 0
      const { width, height, data } = paintLand(seed, {
        width: Math.ceil(land.offsetWidth / texel),
        height: Math.ceil(land.offsetHeight / texel),
        plot: {
          x: room.offsetLeft / texel,
          y: room.offsetTop / texel,
          width: room.offsetWidth / texel,
          height: room.offsetHeight / texel
        },
        upright: getComputedStyle(room).getPropertyValue('--upright').trim() === '1',
        token: token / texel
      })
      canvas.width = width
      canvas.height = height
      canvas.style.width = `${width * texel}px`
      canvas.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0)
    })
    watch.observe(land)
    return () => watch.disconnect()
  }, [seed, plot])
  return <canvas ref={ref} aria-hidden="true" tabIndex={-1} />
}
