import { type OrthographicCamera, Vector3 } from 'three'
import { type Painting, PIXELS } from './battle-art.ts'
import { drawStatus } from './status-art.ts'
import { type StatusId, statuses } from './statuses.ts'

type Tween = (span: number, run: (t: number) => void) => Promise<void>

/** One transparent, pixel-scaled sheet for the whole field. The scene owns the clock. */
export function createBattleLayer(
  overlay: HTMLElement,
  camera: OrthographicCamera,
  tween: Tween,
  calm: boolean
) {
  const canvas = document.createElement('canvas')
  canvas.className = 'hi-magic'
  const pen = canvas.getContext('2d')
  overlay.appendChild(canvas)
  let width = 1
  let height = 1
  let top = 0
  let tile = 1
  let pixel = 1
  let dirty = false
  const labels: { node: HTMLSpanElement; foe: boolean; lift: number }[] = []

  function resize(perTile: number, canvasHeight: number) {
    const box = canvas.getBoundingClientRect()
    width = box.width
    height = canvasHeight
    top = overlay.getBoundingClientRect().top - box.top
    tile = perTile
    pixel = Math.max(1, perTile / PIXELS)
    canvas.width = Math.ceil(box.width / pixel)
    canvas.height = Math.ceil(box.height / pixel)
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
    pen.translate(((point.x + 1) * canvas.width) / 2, (top + ((1 - point.y) * height) / 2) / pixel)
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
  function pop(at: Vector3, foe: boolean, text: string, kind: string, icon?: StatusId, force = 0) {
    const label = document.createElement('span')
    label.className = `hi-pop ${kind}`
    if (icon) {
      const badge = document.createElement('canvas')
      badge.className = 'hi-status-icon'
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
    } else label.append(text)
    overlay.appendChild(label)
    const { x, y } = at.clone().project(camera)
    const edge = (label.offsetWidth / 2) * (1 + force * 0.6) + 6
    const left = ((x + 1) * width) / 2 + (foe ? 1 : -1) * (tile * 2.77 + edge * 0.82)
    label.style.left = `${Math.min(width - edge, Math.max(edge, left))}px`
    const start = Math.max(30, ((1 - y) * height) / 2 + 0.12 * tile)
    label.style.top = `${start}px`
    const entry = { node: label, foe, lift: 0 }
    for (const other of labels) {
      if (other.foe === foe) other.lift += Math.min(90, label.offsetHeight * 0.85 + 6)
    }
    labels.push(entry)
    const big = label.classList.contains('is-big')
    const duration = big ? 0.9 + force * 0.4 : kind === 'is-name' ? 0.43 : 0.66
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
