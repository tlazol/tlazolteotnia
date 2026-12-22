import { memo, useEffect, useRef } from 'react'
import { enemyUrl } from '#/lib/ichiretsu/enemy-art'
import type { Pixels } from '#/lib/ichiretsu/pixels'
import { paintUnit, UNIT_HEIGHT, UNIT_WIDTH } from '#/lib/ichiretsu/unit-art'
import { getUnit } from '#/lib/ichiretsu/units'

const painted = new Map<string, Pixels>()

function pixelsOf(id: string) {
  let pixels = painted.get(id)
  if (!pixels) {
    pixels = paintUnit(getUnit(id))
    painted.set(id, pixels)
  }
  return pixels
}

/** An ally's pixel art. Decorative: a name always stands next to it. */
export const Sprite = memo(function Sprite({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const { width, height, data } = pixelsOf(id)
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0)
  }, [id])
  return (
    <canvas
      ref={ref}
      className="hi-sprite"
      width={UNIT_WIDTH}
      height={UNIT_HEIGHT}
      aria-hidden="true"
      tabIndex={-1}
    />
  )
})

/** An enemy's pixel art, decorative too. */
export function FoeSprite({ art }: { art: string }) {
  return <img className="hi-foe" src={enemyUrl(art)} alt="" loading="lazy" decoding="async" />
}
