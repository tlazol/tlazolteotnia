import type { Ink } from './battle-art.ts'
import { paintStatus } from './status-art.ts'
import type { StatusId } from './statuses.ts'

export type Pen = CanvasRenderingContext2D
/** The origin is the target's torso, with its feet at (0, floor). */
export type StatusPainting = (c: Pen, t: number, ink: Ink, floor: number) => void

// The same artwork as the HUD, with a one-pixel silhouette for light backgrounds.
const stamps = new Map<StatusId, HTMLCanvasElement>()

export function emblem(c: Pen, id: StatusId, x: number, y: number, size: number, angle = 0) {
  let stamp = stamps.get(id)
  if (!stamp) {
    const { data, width, height } = paintStatus(id).outline([23, 14, 47])
    stamp = document.createElement('canvas')
    stamp.width = width
    stamp.height = height
    stamp.getContext('2d')?.putImageData(new ImageData(data, width, height), 0, 0)
    stamps.set(id, stamp)
  }
  c.save()
  c.imageSmoothingEnabled = false
  c.translate(x, y)
  if (angle) c.rotate(angle)
  c.drawImage(stamp, -size / 2, -size / 2, size, size)
  c.restore()
}
