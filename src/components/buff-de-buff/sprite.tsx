import { memo, useEffect, useRef } from 'react'
import { enemyUrl } from '#/lib/buff-de-buff/enemy-art'
import { foeFaces } from '#/lib/buff-de-buff/foe-faces'
import type { Pixels } from '#/lib/buff-de-buff/pixels'
import {
  FACE_SIZE,
  faceCorner,
  paintUnit,
  UNIT_HEIGHT,
  UNIT_WIDTH
} from '#/lib/buff-de-buff/unit-art'
import { getUnit } from '#/lib/buff-de-buff/units'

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
      className="bdb-sprite"
      width={UNIT_WIDTH}
      height={UNIT_HEIGHT}
      aria-hidden="true"
      tabIndex={-1}
    />
  )
})

/** Only the head of an ally, for tiles too small for the body. */
export const UnitFace = memo(function UnitFace({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const art = pixelsOf(id)
    const { x, y } = faceCorner(art)
    const image = new ImageData(art.data, art.width, art.height)
    ref.current?.getContext('2d')?.putImageData(image, -x, -y)
  }, [id])
  return <canvas ref={ref} width={FACE_SIZE} height={FACE_SIZE} aria-hidden="true" tabIndex={-1} />
})

/** An enemy's pixel art, decorative too. */
export function FoeSprite({ art }: { art: string }) {
  return <img className="bdb-foe" src={enemyUrl(art)} alt="" loading="lazy" decoding="async" />
}

/** Only the face, for tiles too small to tell a dragon from its wings. */
export function FoeFace({ art }: { art: string }) {
  const [x, y, zoom] = foeFaces[art]
  return (
    <span
      className="bdb-face"
      style={{ '--x': x, '--y': y, '--zoom': zoom } as React.CSSProperties}
    >
      <FoeSprite art={art} />
    </span>
  )
}

/** The same picture on its own, as large as whole pixels allow within its room. */
export function FoePortrait({ art }: { art: string }) {
  return (
    <img
      className="bdb-portrait"
      src={enemyUrl(art)}
      alt=""
      draggable={false}
      onLoad={({ currentTarget: image }) => {
        image.style.setProperty('--w', String(image.naturalWidth))
        image.style.setProperty('--h', String(image.naturalHeight))
      }}
    />
  )
}
