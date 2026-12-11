import { wordmarkLayers } from './site-wordmark'

// 文 → A in the wordmark's rounded monoline and tonal layers: 文 in the wordmark white,
// A in its accent green.
const strokes = [
  { d: 'M30 8 L30 8.01 M8 23 H52 M16 32 Q30 62 52 70 M44 32 Q30 62 8 70', color: '#f4f4f7' },
  { d: 'M62 104 L83 52 L104 104 M69 88 H97', color: '#31ff80' }
]

export function TranslateMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="translate-mark"
      viewBox="0 -6 122 122"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round">
        {/* The wordmark's offsets are 12 and 6 at a stroke of 20; these keep that ratio. */}
        {wordmarkLayers.map(({ offset, color }) => (
          <g key={color} transform={`translate(${offset * 0.6} ${-offset * 0.6})`} stroke={color}>
            {strokes.map(({ d }) => (
              <path key={d} d={d} />
            ))}
          </g>
        ))}
        {strokes.map(({ d, color }) => (
          <path key={d} d={d} stroke={color} />
        ))}
      </g>
    </svg>
  )
}
