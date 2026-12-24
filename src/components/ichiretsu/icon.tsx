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
  back: (
    <path fill="currentColor" d="M6 1h3v2H7v2H5v2H4v2h1v2h2v2h2v2H6v-2H4v-2H2V9H1V7h1V5h2V3h2z" />
  ),
  reset: (
    <>
      <path fill="#fff5ce" d="M4 1h1v1H4zM3 2h2v1H3zM2 3h9v1H2z" />
      <path
        fill="#e2be7c"
        d="M1 4h13v1H1zM2 5h13v1H2zM3 6h2v1H3zM10 6h5v1H10zM4 7h1v1H4zM11 7h4v1H11zM12 8h3v2H12zM11 10h4v1H11zM10 11h4v1H10zM3 12h10v1H3zM3 13h8v1H3z"
      />
      <path fill="#a86c38" d="M14 11h1v1H14zM13 12h1v1H13zM11 13h2v1H11zM3 14h7v1H3z" />
    </>
  ),
  party: (
    <>
      <path fill="#fff5ce" d="M6 1h4v1H6zM5 2h6v4H5z" />
      <path
        fill="#e3bd86"
        d="M1 4h2v1H1zM13 4h2v1H13zM0 5h4v2H0zM12 5h4v2H12zM6 6h4v1H6zM1 7h2v1H1zM13 7h2v1H13z"
      />
      <path fill="#cf8851" d="M0 9h2v1H0zM14 9h2v1H14zM0 10h3v4H0zM13 10h3v4H13z" />
      <path fill="#b5443b" d="M5 8h6v1H5zM4 9h3v6H4zM9 9h3v6H9z" />
      <path fill="#ffd491" d="M7 9h2v6H7z" />
    </>
  ),
  lock: (
    <>
      <path fill="currentColor" d="M4 7V3h1V2h1V1h4v1h1v1h1v4h-2V4H9V3H7v1H6v3zM2 7h12v8H2z" />
      <path fill="#18131a" d="M7 9h2v4H7z" />
    </>
  ),
  sword: (
    <>
      <path fill="#fff4da" d="M11 1h4v4l-8 8-4-4z" />
      <path fill="#9e99a2" d="M15 1v4l-8 8-2-2z" />
      <path fill="#b5443b" d="M1 13h2v-2h2v2h-2v2H1z" />
      <path fill="#dba962" d="M1 8h3v1h1v1h1v1h1v1h1v3H6v-2H5v-1H4v-1H3v-1H1z" />
    </>
  ),
  flag: (
    <>
      <path fill="#e2be7c" d="M3 1h2v14H3zM1 14h6v1H1z" />
      <path fill="#bb3240" d="M5 2h5v1h4v2h-1v2h1v2h-4V8H5z" />
      <path fill="#ffd491" d="M5 2h5v1H5zM6 4h2v2H6z" />
      <path fill="#761627" d="M9 3h2v5H9z" />
    </>
  ),
  book: (
    <>
      <path fill="#cf8851" d="M0 4h16v10H0z" />
      <path fill="#fff5ce" d="M1 2h5v1h4V2h5v10h-5v1H6v-1H1z" />
      <path fill="#d79152" d="M7 3h2v10H7zM2 5h4v1H2zm0 3h4v1H2zm8-3h4v1h-4z" />
      <path fill="#a21e34" d="M11 8h2v7h-2z" />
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
  lantern: (
    <>
      <path
        fill="#dbb679"
        d="M6 0h4v1h1v3H9V2H7v2H5V1h1zM5 3h6v1h2v1h1v1H2V5h1V4h2zM2 13h12v2H2z"
      />
      <path fill="#996332" d="M3 6h10v7H3z" />
      <path fill="#ff9a32" d="M5 6h6v7H5z" />
      <path fill="#fff7c9" d="M6 10h1V7h1v2h1v2h1v2H6z" />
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
