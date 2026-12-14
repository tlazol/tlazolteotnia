import { describe, expect, it } from 'vitest'
import { bubbleFocusY, maxBubbleHeight, placeTownBubble } from '../src/lib/town-bubble-layout'

describe('resident speech bubble', () => {
  const bounds = { top: 59, bottom: 611 }
  const bubble = { width: 320, height: 294 }
  const speakerHeight = 22.5

  it('frames a long article above the visible crown on a 375 × 667 phone', () => {
    const y = bubbleFocusY(bounds, bubble.height, speakerHeight)
    const speaker = { x: 187.5, y, headX: 186, headY: y - speakerHeight }
    const placement = placeTownBubble(speaker, bubble, 375, bounds)

    expect(y).toBeGreaterThan(bubbleFocusY(bounds, 180, speakerHeight))
    expect(y).toBeGreaterThan((667 * 2) / 3)
    expect(y).toBeLessThanOrEqual(bounds.bottom)
    expect(placement.top).toBeGreaterThanOrEqual(bounds.top)
    expect(placement.above).toBe(true)
    expect(placement.top + bubble.height + 16).toBeCloseTo(speaker.headY)
    expect(placement.left + placement.tail).toBeCloseTo(speaker.headX)
  })

  it.each([2, 373])('keeps the tail on a speaker panned to x = %i', (x) => {
    const speaker = { x, y: 360, headX: x, headY: 340 }
    const placement = placeTownBubble(speaker, bubble, 375, bounds)

    if (placement.above) {
      expect(placement.top + bubble.height + 16).toBeCloseTo(speaker.headY)
    } else {
      expect(placement.top).toBe(speaker.y + 16)
    }
    expect(placement.left + placement.tail).toBeCloseTo(x)
    expect(placement.tail).toBeGreaterThanOrEqual(10)
    expect(placement.tail).toBeLessThanOrEqual(bubble.width - 10)
  })

  it('points to the feet below a speaker near the top after a manual pan', () => {
    const speaker = { x: 96, y: 100, headX: 99, headY: 75 }
    const placement = placeTownBubble(speaker, bubble, 375, bounds)

    expect(placement.above).toBe(false)
    expect(placement.top).toBe(speaker.y + 16)
    expect(placement.left + placement.tail).toBe(speaker.x)
  })

  it('fits a zoomed-in resident above the editor tab in a short landscape viewport', () => {
    const landscape = { top: 59, bottom: 264 }
    const height = 19 * 6
    const preview = { ...bubble, height: maxBubbleHeight(landscape, height) }
    const y = bubbleFocusY(landscape, preview.height, height)
    const speaker = { x: 284, y, headX: 284, headY: y - height }
    const placement = placeTownBubble(speaker, preview, 568, landscape)

    expect(preview.height).toBeGreaterThan(44)
    expect(placement.above).toBe(true)
    expect(placement.top).toBe(landscape.top)
    expect(y).toBe(landscape.bottom)
    expect(placement.top + preview.height + 16).toBeCloseTo(speaker.headY)
  })
})
