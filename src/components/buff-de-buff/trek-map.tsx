import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react'
import { natureNames } from '#/lib/buff-de-buff/engine'
import {
  actOf,
  foeAt,
  isKnown,
  LEGS,
  openLanes,
  parts,
  type Spot,
  type Trek,
  trekMap,
  wayAhead
} from '#/lib/buff-de-buff/trek'
import { weaknessOf } from '#/lib/buff-de-buff/trek-foes'
import { CAMP, type Point, paintLand, pointOn, roads, spotAt } from '#/lib/buff-de-buff/trek-land'
import { roles } from '#/lib/buff-de-buff/units'
import { Natures } from './battle-field'
import { Icon } from './icon'
import { FoeFace, Sprite } from './sprite'

/** A spot on the map. */
export type Place = { row: number; lane: number }

export const samePlace = (a?: Place, b?: Place) => a?.row === b?.row && a?.lane === b?.lane

export const spotKinds = {
  fight: { name: '戦闘', icon: 'swords' },
  elite: { name: '強敵', icon: 'skull' },
  boss: { name: 'ボス', icon: 'crown' },
  rest: { name: '休息', icon: 'heart' },
  scout: { name: '仲間', icon: 'party' }
} as const

/** What someone unknown fears is all there is to tell, or for which part others can join. */
export function Sign({ spot }: { spot: Spot }) {
  if (spot.foe) return <Natures form={{ weak: [weaknessOf(spot.foe)] }} />
  if (!spot.part) return null
  return (
    <span className="bdb-natures">
      <span>
        {spotKinds.scout.name}
        <b>{parts[spot.part].name}</b>
      </span>
    </span>
  )
}

/** The color of those who can join: words would hide the map. The first of their roles lends it. */
export const paintOf = ({ part }: Spot) =>
  part && ({ '--paint': roles[parts[part].roles[0]].color } as React.CSSProperties)

/** A spot in the middle of a text. */
export function SpotMark({ kind, spot }: { kind: Spot['kind']; spot?: Spot }) {
  const { name, icon } = spotKinds[kind]
  return (
    <span className="bdb-mark">
      <Icon name={icon} />
      {spot?.foe || spot?.part ? <Sign spot={spot} /> : name}
    </span>
  )
}

const at = ({ along, across }: Point) =>
  ({ '--along': along, '--across': across }) as React.CSSProperties

type Curves = ReturnType<typeof roads>[number]['curves']

/** Which way the map lies is up to the stylesheet, so a road is drawn across and along the way. */
const pathOf = (curves: Curves) =>
  curves
    .map(([from, ...rest]) => {
      const [start, ...turns] = [from, ...rest].map(({ across, along }) => `${across} ${along}`)
      return `M${start}C${turns.join(' ')}`
    })
    .join('')

/** How long the party is on its way to the next spot, in ms. */
export const WALK = 800
/** How closely it keeps to the turns of the road. */
const TURNS = 16

/** Whether a road leads to the left of an upright map. Everyone is painted looking to the right. */
const leadsBack = (road: Curves) => pointOn(road, 1).across < pointOn(road, 0).across - 0.05

/** The act the party is in, from the camp to its boss. Any spot can be looked at, even where no way
 * leads any more. Only then is it told in words what is there. */
export function TrekMap({
  trek,
  picked,
  pick,
  walking
}: {
  trek: Trek
  picked?: Place
  pick: (place: Place) => void
  /** The party is on its way to the spot picked. */
  walking?: boolean
}) {
  const { seed, row: here, path } = trek
  const act = actOf(here)
  const start = act * LEGS
  const map = useMemo(() => trekMap(seed).slice(start, start + LEGS), [seed, start])
  const ways = useMemo(() => roads(seed, act), [seed, act])
  const ahead = useMemo(() => wayAhead(trek), [trek])
  const open = path.length > here ? [] : openLanes(trek)
  const plot = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const party = useRef<HTMLSpanElement>(null)
  // The map is larger than most screens.
  useLayoutEffect(() => {
    next.current?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  }, [])
  const road = walking
    ? ways.find(
        ({ row, lane, to }) =>
          row === here - 1 && (here === start || lane === path[row]) && to === picked?.lane
      )?.curves
    : undefined
  useLayoutEffect(() => {
    if (!road) return
    // Whoever looked further ahead has scrolled away from it.
    plot.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'center', inline: 'center' })
    const walk = party.current?.animate(
      Array.from({ length: TURNS + 1 }, (_, i) => at(pointOn(road, i / TURNS)) as Keyframe),
      { duration: WALK, easing: 'ease-in-out', fill: 'forwards' }
    )
    return () => walk?.cancel()
  }, [road])

  function state(row: number, lane: number) {
    if (row < path.length) return row < 0 || path[row] === lane ? 'taken' : 'shut'
    if (!ahead[row].includes(lane)) return 'shut'
    return row === here ? 'open' : undefined
  }

  /** The road between two spots looks like the way it is part of. */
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
          <ol>
            {map.map((spots, leg) => (
              <li key={leg}>
                {spots.map((spot, lane) => {
                  const row = start + leg
                  const place = { row, lane }
                  const form = isKnown(trek, row, lane)
                    ? foeAt(trek, row, lane).forms[0]
                    : undefined
                  const { name, icon } = spotKinds[spot.kind]
                  const reachable = open.includes(lane) && row === here
                  return (
                    <button
                      key={lane}
                      type="button"
                      ref={row === here && lane === (path[here] ?? open[0]) ? next : undefined}
                      aria-label={[
                        `${row + 1}段目 ${form ? `${name} ${form.name}` : name}`,
                        spot.foe && `弱点は${natureNames[weaknessOf(spot.foe)]}`,
                        spot.part && `役割は${parts[spot.part].name}`,
                        reachable && '次に進める'
                      ]
                        .filter(Boolean)
                        .join('、')}
                      aria-pressed={samePlace(picked, place)}
                      data-kind={spot.kind}
                      data-state={state(row, lane)}
                      style={at(spotAt(seed, row, lane))}
                      onClick={({ currentTarget }) => {
                        pick(place)
                        currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                      }}
                    >
                      <span className="bdb-map__token" style={paintOf(spot)}>
                        {form ? <FoeFace art={form.art} /> : <Icon name={icon} />}
                      </span>
                    </button>
                  )
                })}
              </li>
            ))}
          </ol>
          {trek.party.length > 0 && (
            <span
              ref={party}
              className="bdb-map__party"
              data-walking={road && (leadsBack(road) ? 'back' : 'on')}
              style={at(here > start ? spotAt(seed, here - 1, path[here - 1]) : CAMP)}
            >
              {trek.order.slice(0, 3).map((id) => (
                <Sprite key={id} id={id} />
              ))}
            </span>
          )}
        </div>
        <Land seed={seed} act={act} plot={plot} />
      </div>
    </div>
  )
}

/** The land is painted to the size of the map. It comes after the plot, which it measures. */
function Land({
  seed,
  act,
  plot
}: {
  seed: number
  act: number
  plot: RefObject<HTMLDivElement | null>
}) {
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
      const { width, height, data } = paintLand(seed, act, {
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
  }, [seed, act, plot])
  return <canvas ref={ref} aria-hidden="true" tabIndex={-1} />
}
