import type { Locale } from '#/lib/locale'
import { wordmarkLayers } from './site-wordmark'

// 文 → A in the wordmark's rounded monoline and tonal layers: the language you read now in
// the wordmark white at the top left, the one the link leads to in its accent green.
const white = '#f4f4f7'
const green = '#31ff80'
const marks = {
  // From Japanese to English.
  en: [
    { d: 'M30 8 L30 8.01 M8 23 H52 M16 32 Q30 62 52 70 M44 32 Q30 62 8 70', color: white },
    { d: 'M62 104 L83 52 L104 104 M69 88 H97', color: green }
  ],
  // From English to Japanese: the same glyphs with their places swapped.
  ja: [
    { d: 'M8 60 L29 8 L50 60 M15 44 H43', color: white },
    { d: 'M82 42 L82 42.01 M60 57 H104 M68 66 Q82 96 104 104 M96 66 Q82 96 60 104', color: green }
  ]
}

export function TranslateMark({ size = 28, to = 'en' }: { size?: number; to?: Locale }) {
  const strokes = marks[to]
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
