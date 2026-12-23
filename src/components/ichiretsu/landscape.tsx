import { useEffect, useRef } from 'react'
import { paintLandscape } from '#/lib/ichiretsu/landscape'

export function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    if (!canvas || !ctx) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const scale = Math.max(1.75, width / 544, height / 420)
      const w = Math.max(1, Math.round(width / scale))
      const h = Math.max(1, Math.round(height / scale))
      if (canvas.width === w && canvas.height === h) return
      const picture = paintLandscape(w, h)
      canvas.width = w
      canvas.height = h
      ctx.putImageData(new ImageData(picture.data, w, h), 0, 0)
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  return (
    <canvas
      ref={ref}
      className="hi-landscape"
      aria-hidden="true"
      tabIndex={-1}
      width={1}
      height={1}
    />
  )
}
