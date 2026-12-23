import { memo } from 'react'
import { drawStatus } from '#/lib/ichiretsu/status-art'
import { type StatusId, statuses } from '#/lib/ichiretsu/statuses'

export const StatusIcon = memo(function StatusIcon({ id }: { id: StatusId }) {
  return (
    <canvas
      className="hi-status-icon"
      data-kind={statuses[id].kind}
      aria-hidden="true"
      tabIndex={-1}
      ref={(canvas) => {
        if (canvas) drawStatus(canvas, id)
      }}
    />
  )
})

// Small, grid-aligned marks for the game commands.
const marks = {
  lock: (
    <>
      <path fill="currentColor" d="M4 7V3h1V2h1V1h4v1h1v1h1v4h-2V4H9V3H7v1H6v3zM2 7h12v8H2z" />
      <path fill="#132944" d="M7 9h2v4H7z" />
    </>
  ),
  sword: (
    <>
      <path fill="#e1fbff" d="M11 1h4v4l-8 8-4-4z" />
      <path fill="#78acdf" d="M15 1v4l-8 8-2-2z" />
      <path fill="#e56c48" d="M1 13h2v-2h2v2h-2v2H1z" />
      <path fill="#ffd061" d="M1 8h3v1h1v1h1v1h1v1h1v3H6v-2H5v-1H4v-1H3v-1H1z" />
    </>
  ),
  flag: (
    <>
      <path fill="#ffc85a" d="M3 1h2v14H3zM1 14h6v1H1z" />
      <path fill="#f56353" d="M5 2h5v1h4v2h-1v2h1v2h-4V8H5z" />
      <path fill="#ffba76" d="M5 2h5v1H5zM6 4h2v2H6z" />
      <path fill="#b93d46" d="M9 3h2v5H9z" />
    </>
  ),
  book: (
    <>
      <path fill="#cf8851" d="M0 4h16v10H0z" />
      <path fill="#fff5ce" d="M1 2h5v1h4V2h5v10h-5v1H6v-1H1z" />
      <path fill="#d79152" d="M7 3h2v10H7zM2 5h4v1H2zm0 3h4v1H2zm8-3h4v1h-4z" />
      <path fill="#e45f50" d="M11 8h2v7h-2z" />
    </>
  ),
  sound: (
    <path
      fill="currentColor"
      d="M1 6h3l4-4v12l-4-4H1zM10 5l2 2v2l-2 2zm2-3 3 4v4l-3 4v-3l1-2V7l-1-2z"
    />
  ),
  mute: (
    <path
      fill="currentColor"
      d="M1 6h3l4-4v12l-4-4H1zM10 5h1l4 5v1h-1l-4-5zm5 0v1l-4 5h-1v-1l4-5z"
    />
  ),
  speed: <path fill="currentColor" d="M1 3l7 5V3l7 5-7 5V8l-7 5z" />,
  bulb: (
    <>
      <path fill="#ffd15c" d="M5 2h6v2h2v5h-2v2H5V9H3V4h2z" />
      <path fill="#fff7c9" d="M5 4h3v2H7v2H5z" />
      <path fill="#a6cbff" d="M6 12h4v3H6z" />
    </>
  )
}

export function Icon({ name }: { name: keyof typeof marks }) {
  return (
    <svg className="hi-icon" viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      {marks[name]}
    </svg>
  )
}
