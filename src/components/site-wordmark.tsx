// The title wordmark: "Tlazolteotnia" drawn in the same rounded monoline as the TT mark,
// over the same two tonal layers, with the t that starts "teotnia" in the accent green.
// Source of truth for the exported files lives in docs/brand/.
type Glyph = { x: number; d: string; accent?: true }

const glyphs: Glyph[] = [
  { x: 0, d: 'M10 10 H74 M42 10 V98' }, // T
  { x: 97, d: 'M10 6 V98' }, // l
  { x: 130, d: 'M66 70 A28 28 0 1 1 66 69.99 M66 42 V98' }, // a
  { x: 219, d: 'M10 42 H54 L10 98 H54' }, // z
  { x: 296, d: 'M66 70 A28 28 0 1 1 66 69.99' }, // o
  { x: 385, d: 'M10 6 V98' }, // l
  { x: 418, d: 'M28 8 V98 M10 42 H46', accent: true }, // t
  { x: 487, d: 'M10 70 H66 A28 28 0 1 0 57.8 89.8' }, // e
  { x: 576, d: 'M66 70 A28 28 0 1 1 66 69.99' }, // o
  { x: 665, d: 'M28 8 V98 M10 42 H46' }, // t
  { x: 734, d: 'M10 42 V98 M10 70 A28 28 0 0 1 66 70 V98' }, // n
  { x: 823, d: 'M10 42 V98 M10 13 L10 13.01' }, // i
  { x: 856, d: 'M66 70 A28 28 0 1 1 66 69.99 M66 42 V98' } // a
]

export const wordmarkLayers = [
  { offset: 12, color: '#175632' },
  { offset: 6, color: '#23a355' }
]

export function SiteWordmark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 -4 944 124" aria-hidden="true" focusable="false">
      <g
        fill="none"
        strokeWidth={20}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0 12)"
      >
        {wordmarkLayers.map(({ offset, color }) => (
          <g key={color} transform={`translate(${offset} ${-offset})`} stroke={color}>
            {glyphs.map(({ x, d }) => (
              <path key={x} d={d} transform={`translate(${x} 0)`} />
            ))}
          </g>
        ))}
        {glyphs.map(({ x, d, accent }) => (
          <path
            key={x}
            d={d}
            transform={`translate(${x} 0)`}
            stroke={accent ? '#31ff80' : '#f4f4f7'}
          />
        ))}
      </g>
    </svg>
  )
}
