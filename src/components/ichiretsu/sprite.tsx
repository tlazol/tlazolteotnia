import { memo, useEffect, useRef } from 'react'
import { paintEnemy } from '#/lib/ichiretsu/enemy-art'
import type { Pixels } from '#/lib/ichiretsu/pixels'
import { paintUnit, UNIT_SIZE } from '#/lib/ichiretsu/unit-art'
import { getUnit, units } from '#/lib/ichiretsu/units'

const painted = new Map<string, Pixels>()

function pixelsOf(kind: 'unit' | 'foe', id: string) {
  const key = `${kind}:${id}`
  let pixels = painted.get(key)
  if (!pixels) {
    const unit = kind === 'unit' ? getUnit(id) : null
    pixels = unit ? paintUnit(unit, units.indexOf(unit)) : paintEnemy(id)
    painted.set(key, pixels)
  }
  return pixels
}

/** A character's pixel art. Decorative: a name always stands next to it. */
export const Sprite = memo(function Sprite({
  id,
  kind = 'unit'
}: {
  id: string
  kind?: 'unit' | 'foe'
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const { width, height, data } = pixelsOf(kind, id)
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0)
  }, [id, kind])
  return (
    <canvas
      ref={ref}
      className={`hi-sprite is-${kind}`}
      width={UNIT_SIZE + 2}
      height={UNIT_SIZE + 4}
      aria-hidden="true"
      tabIndex={-1}
    />
  )
})
