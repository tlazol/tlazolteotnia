import { useEffect, useRef } from 'react'
import {
  type Facing,
  facings,
  paintResidentSheet,
  RESIDENT_FRAME,
  type ResidentDesign
} from '#/lib/island-residents'

import { observeVisibility } from './observe-visibility'

const { width, height } = RESIDENT_FRAME
const travel = 44

// One lap: stroll to the water, wait for a bite, walk back, then dance.
function drawLap(ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, tick: number) {
  const beat = tick % 120
  let x = 3
  let y = 2
  let facing: Facing = 'side'
  let flip = false
  let frame = 0
  let tilt = 0
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  if (beat < 24 || (beat >= 64 && beat < 88)) {
    flip = beat >= 64
    x += Math.round(travel * (flip ? (87 - beat) / 23 : beat / 23))
    frame = [1, 0, 2, 0][beat % 4]
  } else if (beat < 64) {
    x += travel
    const bite = beat % 16 >= 13
    const hand = x + 14
    const tip = bite ? 2 : 5
    ctx.strokeStyle = '#d4a576'
    ctx.beginPath()
    ctx.moveTo(hand + 0.5, 15.5)
    ctx.lineTo(hand + 10.5, tip + 0.5)
    ctx.stroke()
    ctx.fillStyle = '#c1d7dc'
    ctx.fillRect(hand + 10, tip + 1, 1, 15 - tip)
    ctx.fillStyle = '#77bfcd'
    ctx.fillRect(hand + 6, 19, 10, 1)
    ctx.fillStyle = '#f28374'
    ctx.fillRect(hand + 9, bite ? 18 : 16, 3, 2)
  } else {
    const step = Math.floor((beat - 88) / 2) % 4
    facing = step % 2 ? 'down' : 'downSide'
    flip = step === 2
    frame = [1, 0, 2, 0][step]
    x += [3, 5, 7, 5][step]
    y -= step % 2
    tilt = [0.12, 0, -0.12, 0][step]
  }

  ctx.save()
  ctx.translate(x + width / 2, y + height)
  ctx.rotate(tilt)
  ctx.scale(flip ? -1 : 1, 1)
  ctx.drawImage(
    sheet,
    frame * width,
    facings.indexOf(facing) * height,
    width,
    height,
    -width / 2,
    -height,
    width,
    height
  )
  ctx.restore()
}

export function SlideResident({ design }: { design: ResidentDesign }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return
    const pixels = paintResidentSheet(design)
    const art = document.createElement('canvas')
    art.width = pixels.width
    art.height = pixels.height
    const source = art.getContext('2d')
    if (!source) return
    const image = source.createImageData(art.width, art.height)
    image.data.set(pixels.data)
    source.putImageData(image, 0, 0)

    ctx.imageSmoothingEnabled = false
    let tick = 0
    drawLap(ctx, art, tick)
    let visible = false
    let timer: number | undefined
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    function sync() {
      window.clearInterval(timer)
      if (visible && !motion.matches && ctx) {
        timer = window.setInterval(() => drawLap(ctx, art, ++tick), 125)
      }
    }
    const stopObserving = observeVisibility(element, (inView) => {
      visible = inView
      sync()
    })
    motion.addEventListener('change', sync)
    return () => {
      stopObserving()
      window.clearInterval(timer)
      motion.removeEventListener('change', sync)
    }
  }, [design])

  return <canvas className="flash-reader__resident" ref={canvas} width={80} height={22} inert />
}
