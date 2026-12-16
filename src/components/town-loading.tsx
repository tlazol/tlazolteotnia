import { useEffect, useState } from 'react'
import art from 'virtual:loading-art'
import type { Locale } from '../lib/locale'

type Status = 'loading' | 'ready' | 'failed'

// The newest resident rows across the island's own sea while the renderer starts.
export function TownLoading({
  label,
  status,
  locale
}: {
  label: string
  status: Status
  locale: Locale
}) {
  const [leaving, setLeaving] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (status === 'loading') {
      setLeaving(false)
      setDone(false)
      return
    }
    if (status === 'failed') {
      setDone(true)
      return
    }
    setLeaving(true)
    const timer = setTimeout(() => setDone(true), 450)
    return () => clearTimeout(timer)
  }, [status])
  if (done) return null
  return (
    <div
      className={`island-loading${leaving ? ' is-leaving' : ''}`}
      style={art[locale]}
      role="status"
    >
      <div className="island-loading__sea" aria-hidden="true" />
      <div className="island-loading__shimmer" aria-hidden="true" />
      <div className="island-loading__stage">
        <div className="island-loading__boat" aria-hidden="true">
          <div className="island-loading__boat-frames" />
        </div>
        <p className="island-loading__label">
          {label}
          <span className="island-loading__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </p>
      </div>
    </div>
  )
}
