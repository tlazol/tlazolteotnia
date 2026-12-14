import type { SceneSize } from './scene-math'

// Vertical screen coordinates between the wordmark and the editor tab.
export type BubbleBounds = { top: number; bottom: number }
type Speaker = { x: number; y: number; headX: number; headY: number }
const tailGap = 16

export function maxBubbleHeight(bounds: BubbleBounds, maxSpeakerHeight: number) {
  return Math.max(0, bounds.bottom - bounds.top - tailGap - maxSpeakerHeight)
}

// Center the preview and its speaker as a group. The renderer positions the resident at its feet.
export function bubbleFocusY(bounds: BubbleBounds, bubbleHeight: number, speakerHeight: number) {
  return (bounds.top + bounds.bottom + bubbleHeight + tailGap + speakerHeight) / 2
}

export function placeTownBubble(
  speaker: Speaker,
  bubble: SceneSize,
  width: number,
  bounds: BubbleBounds
) {
  const roomAbove = speaker.headY - tailGap - bounds.top
  const roomBelow = bounds.bottom - speaker.y - tailGap
  // After a manual pan, use the roomier side if neither fits. Keep the tail attached.
  const above =
    bubble.height <= roomAbove + 1 || (bubble.height > roomBelow && roomAbove >= roomBelow)
  const top = above ? speaker.headY - tailGap - bubble.height : speaker.y + tailGap
  const anchorX = above ? speaker.headX : speaker.x
  const insetLeft = Math.max(12, Math.min(width - bubble.width - 12, anchorX - bubble.width / 2))
  // Let the outer padding cross the screen edge before the tail leaves the speaker.
  const left = Math.max(anchorX - bubble.width + 10, Math.min(insetLeft, anchorX - 10))
  return { left, top, above, tail: anchorX - left }
}
