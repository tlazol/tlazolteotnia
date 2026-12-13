import { wordmarkLayers } from './site-wordmark'

// 文 → A in the wordmark's rounded monoline and tonal layers: the source language in the
// wordmark white, the target in its accent green. 'en' (to English) puts 文 top left and A
// bottom right; 'ja' (to Japanese) swaps them.
const bunTopLeft = 'M30 8 L30 8.01 M8 23 H52 M16 32 Q30 62 52 70 M44 32 Q30 62 8 70'
const bunBottomRight = 'M84 42 L84 42.01 M62 57 H106 M70 66 Q84 96 106 104 M98 66 Q84 96 62 104'
const aTopLeft = 'M8 60 L29 8 L50 60 M15 44 H43'
const aBottomRight = 'M62 104 L83 52 L104 104 M69 88 H97'

const strokesTo = {
  en: [
    { d: bunTopLeft, color: '#f4f4f7' },
    { d: aBottomRight, color: '#31ff80' }
  ],
  ja: [
    { d: aTopLeft, color: '#f4f4f7' },
    { d: bunBottomRight, color: '#31ff80' }
  ]
} as const

export function TranslateMark({ size = 28, to = 'en' }: { size?: number; to?: 'en' | 'ja' }) {
  const strokes = strokesTo[to]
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
