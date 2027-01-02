import { spelled } from '#/lib/buff-de-buff/describe'
import { isGrown } from '#/lib/buff-de-buff/growth'
import type { Unit } from '#/lib/buff-de-buff/units'

const ink: Record<string, string> = {
  k: '#4a2c08',
  Y: '#ffd32e',
  y: '#ffe96b',
  w: '#fffef4',
  s: '#dfe6ee',
  S: '#8994a6'
}
const bulb = `
..kkkkk..
.kyyyYYk.
kywwyyYYk
kywyyyYYk
kyyyyyYYk
kyyyyYYYk
.kyyyYYk.
..kyYYk..
..ksssk..
..kSSSk..
..ksssk..
...kkk...`
  .trim()
  .split('\n')

// One path for each ink. Separate squares would show seams between them.
const inked = Object.entries(ink).map(([key, fill]) => ({
  fill,
  d: bulb
    .flatMap((row, y) =>
      Array.from(row.matchAll(new RegExp(`${key}+`, 'g')), (run) => {
        const { length } = run[0]
        return `M${run.index} ${y}h${length}v1h-${length}z`
      })
    )
    .join('')
}))

/** How much room a name takes, in letters. The bulb is as wide as one. */
export const nameLength = ({ id, name }: Unit) => name.length + (isGrown(id) ? 1 : 0)

/** What an ally is called. Whoever has had a flash of insight keeps the bulb that lit up over them. */
export function UnitName({ unit, whole }: { unit: Unit; whole?: boolean }) {
  const { id, name } = unit
  return (
    <>
      {isGrown(id) ? (
        <span className="bdb-wiser">
          {name}
          <svg
            viewBox={`0 0 ${bulb[0].length} ${bulb.length}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label="（ひらめき済み）"
          >
            {inked.map(({ fill, d }) => (
              <path key={fill} fill={fill} d={d} />
            ))}
          </svg>
        </span>
      ) : (
        name
      )}
      {whole && spelled(unit)}
    </>
  )
}
