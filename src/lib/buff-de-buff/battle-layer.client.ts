import { type OrthographicCamera, Vector3 } from 'three'
import { type Painting, PIXELS } from './battle-art.ts'
import { type Nature, natureNames } from './engine.ts'
import type { StageSize } from './scene-stage.client.ts'
import { drawStatus } from './status-art.ts'
import { type StatusId, statuses } from './statuses.ts'
import { roles } from './units.ts'

type Tween = (span: number, run: (t: number) => void) => Promise<void>

/**
 * One transparent, pixel-scaled sheet over the whole battle screen, so that a heavy blow is not
 * cut off at the edges of the field. The numbers stay in the field. The scene owns the clock.
 */
export function createBattleLayer(
  holder: HTMLElement,
  overlay: HTMLElement,
  camera: OrthographicCamera,
  tween: Tween,
  calm: boolean
) {
  const canvas = document.createElement('canvas')
  canvas.className = 'bdb-magic'
  const pen = canvas.getContext('2d')
  holder.appendChild(canvas)
  let width = 1
  let height = 1
  let headroom = 0
  let tile = 1
  let pixel = 1
  let dirty = false
  const labels: { node: HTMLSpanElement; foe: boolean; lift: number }[] = []

  function resize(size: Pick<StageSize, 'width' | 'screenHeight' | 'headroom' | 'perTile'>) {
    width = size.width
    height = size.screenHeight
    headroom = size.headroom
    tile = size.perTile
    pixel = Math.max(1, tile / PIXELS)
    canvas.width = Math.ceil(width / pixel)
    canvas.height = Math.ceil(height / pixel)
  }

  function clear() {
    if (dirty) pen?.clearRect(0, 0, canvas.width, canvas.height)
    dirty = false
  }

  const point = new Vector3()

  /** A single frame, also used for steady marks in reduced motion mode. */
  function drawAt(at: Vector3, draw: Painting, t: number, scale = 1, opacity = 1) {
    if (!pen) return
    dirty = true
    point.copy(at).project(camera)
    const unit = tile / (pixel * PIXELS)
    pen.save()
    pen.translate(((point.x + 1) * canvas.width) / 2, ((1 - point.y) * canvas.height) / 2)
    pen.scale(unit * scale, unit * scale)
    pen.globalAlpha = opacity
    draw(pen, t)
    pen.restore()
  }

  function paint(at: Vector3 | (() => Vector3), span: number, draw: Painting, scale = 1) {
    if (!pen || calm) return tween(span, () => {})
    let first = true
    return tween(span, (progress) => {
      // At 4× a frame can outlast an entire projectile. Show the flight at
      // least once without pushing the following impact back by a frame.
      const t = first ? Math.min(0.4, progress) : progress
      first = false
      if (t >= 1) return
      drawAt(typeof at === 'function' ? at() : at, draw, t, scale, Math.min(1, (1 - t) * 2.6))
    })
  }

  /** `force` is how hard a blow landed, 0 to 1. Its number grows accordingly. */
  function pop(
    at: Vector3,
    foe: boolean,
    text: string,
    kind: string,
    icon?: StatusId,
    force = 0,
    natures: readonly Nature[] = []
  ) {
    const label = document.createElement('span')
    label.className = `bdb-pop ${kind}`
    if (icon) {
      const badge = document.createElement('canvas')
      badge.className = 'bdb-status-icon'
      badge.dataset.kind = statuses[icon].kind
      drawStatus(badge, icon)
      label.appendChild(badge)
    }
    const digits: HTMLElement[] = []
    if (kind.startsWith('is-damage')) {
      label.style.setProperty('--force', String(force))
      for (const [i, digit] of [...text].entries()) {
        const node = document.createElement('b')
        node.textContent = digit
        node.style.setProperty('--i', String(i))
        label.appendChild(node)
        digits.push(node)
      }
      // Fire and ice look different but are both magic, so the number says what it was.
      const tags = document.createElement('small')
      for (const nature of natures) {
        const tag = document.createElement('i')
        tag.textContent = natureNames[nature]
        tag.style.setProperty('--role', roles[nature].color)
        tags.appendChild(tag)
      }
      if (natures.length) label.appendChild(tags)
    } else label.append(text)
    overlay.appendChild(label)
    const { x, y } = at.clone().project(camera)
    const edge = (label.offsetWidth / 2) * (1 + force * 0.6) + 6
    const left = ((x + 1) * width) / 2 + (foe ? 1 : -1) * (tile * 2.77 + edge * 0.82)
    label.style.left = `${Math.min(width - edge, Math.max(edge, left))}px`
    const start = Math.max(30, ((1 - y) * height) / 2 - headroom + 0.12 * tile)
    label.style.top = `${start}px`
    const entry = { node: label, foe, lift: 0 }
    for (const other of labels) {
      if (other.foe === foe) other.lift += Math.min(90, label.offsetHeight * 0.85 + 6)
    }
    labels.push(entry)
    const big = label.classList.contains('is-big')
    const duration = big ? 0.9 + force * 0.4 : 0.66
    const tilt = calm ? 0 : (Math.random() - 0.5) * 14 * force
    let rise = 0
    void tween(duration, (t) => {
      if (t === 1) {
        label.remove()
        labels.splice(labels.indexOf(entry), 1)
        return
      }
      rise = calm ? entry.lift : rise + 0.46 * (entry.lift - rise)
      const jump = calm ? 0 : Math.sin(Math.min(1, t * 1.6) * Math.PI) * 11 + t * 22
      const size = calm ? 1 : 1 + (big ? 0.4 + force * 0.5 : 0.2) * Math.max(0, 1 - t * 6) ** 2
      label.style.transform = `translateY(${-Math.min(rise + jump, start - 14)}px) rotate(${tilt}deg) scale(${size})`
      if (!calm && digits.length) {
        // The digits hop one after another.
        for (const [i, digit] of digits.entries()) {
          const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, t * 5 - 0.6 - i * 0.22)))
          digit.style.transform = `translateY(${-hop * 0.24}em)`
        }
      }
      label.style.opacity = String(Math.min(1, (1 - t) * 4, 2.6 - entry.lift / 30))
    })
  }

  function reset() {
    clear()
    for (const { node } of labels) node.remove()
    labels.length = 0
  }

  return { resize, clear, drawAt, paint, pop, reset }
}
