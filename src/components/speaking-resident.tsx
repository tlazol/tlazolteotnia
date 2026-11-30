import { type CSSProperties, useLayoutEffect, useState } from 'react'
import { paintResidentSheet, RESIDENT_FRAME, type ResidentDesign } from '#/lib/island-residents'

// The article's own island resident, facing the reader, standing under the slide's speech bubble.
export function SpeakingResident({
  design,
  talking
}: {
  design: ResidentDesign
  talking: boolean
}) {
  const [art, setArt] = useState<string | null>(null)
  // Designs are rebuilt on every parent render; repaint only when the look itself changes.
  const look = JSON.stringify(design)

  useLayoutEffect(() => {
    const { width, height } = RESIDENT_FRAME
    const sheet = paintResidentSheet(JSON.parse(look) as ResidentDesign)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return
    // The first row faces down, toward the reader; the first column is the idle frame.
    const image = context.createImageData(width, height)
    for (let y = 0; y < height; y++) {
      const from = y * sheet.width * 4
      image.data.set(sheet.data.subarray(from, from + width * 4), y * width * 4)
    }
    context.putImageData(image, 0, 0)
    setArt(`url(${canvas.toDataURL()})`)
  }, [look])

  return (
    <span
      className="flash-reader__resident"
      data-talking={talking || undefined}
      aria-hidden="true"
      style={art ? ({ '--resident-art': art } as CSSProperties) : undefined}
    />
  )
}
