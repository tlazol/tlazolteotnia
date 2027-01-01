import { memo } from 'react'
import { drawStatus } from '#/lib/buff-de-buff/status-art'
import { type StatusId, statuses } from '#/lib/buff-de-buff/statuses'

export const StatusIcon = memo(function StatusIcon({ id }: { id: StatusId }) {
  return (
    <canvas
      className="bdb-status-icon"
      data-kind={statuses[id].kind}
      aria-hidden="true"
      tabIndex={-1}
      ref={(canvas) => {
        if (canvas) drawStatus(canvas, id)
      }}
    />
  )
})

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.6
}

// Flat marks in the color of the words beside them.
const marks = {
  back: <path d="M16.2 2.6 18.6 5l-7.4 7 7.4 7-2.4 2.4L6.2 12z" />,
  close: <path d="m5 2.6 7 7 7-7L21.4 5l-7 7 7 7-2.4 2.4-7-7-7 7L2.6 19l7-7-7-7z" />,
  reset: (
    <>
      <path {...line} d="M5.2 14.5a7.3 7.3 0 1 0 1.7-7.6" />
      <path d="M2.4 9.6 5.7 2l5.6 6.5z" />
    </>
  ),
  undo: (
    <>
      <path {...line} d="M8 8.2h7.2a5.6 5.6 0 0 1 0 11.2H6.4" />
      <path d="M9.4 2v12.4L2 8.2z" />
    </>
  ),
  flow: <path d="M5.4 3H20l-1 3.8H4.4zM9.4 10.1H24l-1 3.8H8.4zM5.4 17.2H20L19 21H4.4z" />,
  party: (
    <path d="M9 3.2a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8M1.6 20.6c0-5 2.9-8 7.4-8s7.4 3 7.4 8zM16.2 4.4a3.3 3.3 0 0 1 .6 6.5M18.6 20.6h4c0-4-1.7-6.6-5-7.4 1 2 1.3 4.3 1 7.4" />
  ),
  map: (
    <path d="M2 5.4 8.6 2.6v16L2 21.4zM10.2 2.6l4.6 2.6v16l-4.6-2.6zM16.4 5.2 22 2.6v16l-5.6 2.8z" />
  ),
  hint: (
    <path d="M12 1.6a7.2 7.2 0 0 0-3.9 13.3V17.4h7.8V14.9A7.2 7.2 0 0 0 12 1.6M8.1 18.9h7.8V21H8.1zM10 22h4v1.4h-4z" />
  ),
  lock: <path d="M6 10V7.5a6 6 0 0 1 12 0V10h2v11.5H4V10zm3 0h6V7.5a3 3 0 0 0-6 0z" />,
  sound: (
    <>
      <path d="M2.5 8.7v6.6h4.3l6 5V3.7l-6 5z" />
      <path {...line} d="M15.6 8.3a5.3 5.3 0 0 1 0 7.4M18.7 5.2a9.6 9.6 0 0 1 0 13.6" />
    </>
  ),
  mute: (
    <>
      <path d="M2.5 8.7v6.6h4.3l6 5V3.7l-6 5z" />
      <path {...line} d="m16 9 6 6m0-6-6 6" />
    </>
  ),
  speed: <path d="M3 4.2 12 12l-9 7.8zM12 4.2 21 12l-9 7.8z" />,
  skip: <path d="M2 4.2 10.2 12 2 19.8zM10.2 4.2 18.4 12l-8.2 7.8zM19 4.2h3v15.6h-3z" />,
  record: (
    <path d="M4 2h13.5L20 4.6V22H4zm3.2 5v2.2h9.6V7zm0 4.6v2.2h9.6v-2.2zm0 4.6v2.2h6v-2.2z" />
  ),
  hand: (
    <path d="M9 1.4a2 2 0 0 1 2 2v6l7.4 1.7a3 3 0 0 1 2.3 3.4l-1.2 8H9.7L3 14.8a1.9 1.9 0 0 1 2.7-2.6L7 13.4v-10a2 2 0 0 1 2-2" />
  ),
  link: (
    <path
      {...line}
      d="m9.6 14.4 4.8-4.8M11 6.5l1.8-1.8a4.6 4.6 0 0 1 6.5 6.5L17.5 13M13 17.5l-1.8 1.8a4.6 4.6 0 0 1-6.5-6.5L6.5 11"
    />
  ),
  check: <path d="m2.5 12.6 2.7-2.7 4.5 4.5L18.9 5l2.6 2.7L9.7 19.8z" />,
  light: (
    <path d="M12.6 1.4c.9 4.6 6.6 6.6 6.6 13.2a7.2 7.2 0 0 1-14.4 0c0-3.3 1.7-5.3 3.4-7.2.2 1.9.8 3 2 3.6-.3-3.6.3-7 2.4-9.6M12 14c-1.7 1.6-2.6 2.6-2.6 4.2a2.6 2.6 0 0 0 5.2 0c0-1.6-.9-2.6-2.6-4.2" />
  ),
  heart: (
    <path d="M12 21.6 3 12.8a5.6 5.6 0 0 1 0-8 5.5 5.5 0 0 1 7.8 0L12 6l1.2-1.2a5.5 5.5 0 0 1 7.8 0 5.6 5.6 0 0 1 0 8z" />
  ),
  swords: (
    <path d="M2.4 2.2 7 3l10 10.6 2-1.9 1.7 1.7-2.4 2.4 3.6 3.7-2.1 2.1-3.7-3.6-2.4 2.4-1.7-1.7 1.9-2L3.2 6.8zM21.6 2.2 17 3l-3.7 3.9 3.3 3.5 4.2-3.6zM9 11.5l3.3 3.4-2.5 2.6 1.9 2L10 21.2l-2.4-2.4-3.7 3.6-2.1-2.1 3.6-3.7L3 14.2l1.7-1.7 2 1.9z" />
  ),
  skull: (
    <path
      d="M12 1.6c5.6 0 9.6 3.7 9.6 9 0 3-1.3 5.2-3.4 6.7v4.9H5.8v-4.9C3.7 15.8 2.4 13.6 2.4 10.6c0-5.3 4-9 9.6-9M8.2 9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4m7.6 0a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4M12 14l-1.5 3h3zM9 19v3.2h1.3V19zm4.7 0v3.2H15V19z"
      fillRule="evenodd"
    />
  ),
  crown: <path d="M1.8 6 7.2 10.6 12 2.6l4.8 8L22.2 6 20 16.8H4zM4 18.6h16v3H4z" />,
  relic: (
    <path d="M12 1.6 20.6 8.4 12 22.4 3.4 8.4zM12 5.4 8 8.7l4 7.4 4-7.4z" fillRule="evenodd" />
  ),
  plus: <path d="M10.3 3h3.4v7.3H21v3.4h-7.3V21h-3.4v-7.3H3v-3.4h7.3z" />
}

export function Icon({ name }: { name: keyof typeof marks }) {
  return (
    <svg className="bdb-icon" viewBox="0 0 24 24" aria-hidden="true">
      {marks[name]}
    </svg>
  )
}
