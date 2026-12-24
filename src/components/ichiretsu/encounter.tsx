import { useEffect, useEffectEvent } from 'react'
import type { Stage } from '#/lib/ichiretsu/stages'
import { FoePortrait } from './sprite'

/** How long the enemy holds the screen when a battle opens. The CSS follows the same clock. */
const LENGTH = 1300

/** Covers the field while the scene loads. A tap or a key moves on at once. */
export function Encounter({ stage, done }: { stage: Stage; done: () => void }) {
  const end = useEffectEvent(done)
  useEffect(() => {
    const timer = setTimeout(end, LENGTH)
    // Escape only ends the entrance here. It must not leave the stage as well.
    function skip(event: KeyboardEvent) {
      event.stopPropagation()
      if (!event.repeat) end()
    }
    addEventListener('keydown', skip, true)
    return () => {
      clearTimeout(timer)
      removeEventListener('keydown', skip, true)
    }
  }, [])
  const { art, name } = stage.battle.forms[0]
  return (
    <div
      className="hi-encounter"
      aria-hidden="true"
      style={{ '--length': name.length, '--time': `${LENGTH}ms` } as React.CSSProperties}
      onPointerDown={done}
    >
      <i />
      <i />
      <div className="hi-encounter__foe">
        <FoePortrait art={art} />
      </div>
      <p>
        <span>{stage.id}</span>
        {name}
      </p>
    </div>
  )
}
