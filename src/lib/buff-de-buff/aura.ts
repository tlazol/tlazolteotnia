import type { CardEffects } from './lineup-effects.ts'
import type { StatusId } from './statuses.ts'

/** From the card whose skill gives a status to a card that shows it, by position in the line. */
export type AuraLink = { from: number; to: number; id: StatusId }
type Point = { x: number; y: number }
export type Aura = { start: Point; end: Point; kind: 'buff' | 'debuff'; lit: boolean }

/** One link for every icon under a card that a skill on another card put there. */
export function auraLinks(cards: readonly (CardEffects | undefined)[]): AuraLink[] {
  return cards.flatMap((card, from) => {
    if (!card) return []
    return card.grants.flatMap(({ team, id, through }) =>
      cards.flatMap((holder, to) =>
        holder &&
        holder.index > card.index &&
        holder.index <= through &&
        holder.marks.some((mark) => mark.team === team && mark.id === id)
          ? [{ from, to, id }]
          : []
      )
    )
  })
}

type Sheet = {
  width: number
  height: number
  /** The height of a card. It sets how far the auras bend and how thick they are. */
  card: number
  colors: Record<Aura['kind'], string>
}

const round = (n: number) => Math.round(n * 10) / 10

/** The auras as an image, so that a card can show them between its background and its picture.
 * Those of one kind share a layer. Where many meet, they merge instead of growing opaque. */
export function auraImage(auras: readonly Aura[], { width, height, card, colors }: Sheet) {
  const unit = Math.max(0.7, card / 105)
  const layers = [true, false].flatMap((lit) =>
    (['debuff', 'buff'] as const).map((kind) => {
      const d = auras
        .filter((aura) => aura.kind === kind && aura.lit === lit)
        .map(({ start, end }) => {
          const bend = Math.max(card / 4, Math.abs(end.y - start.y) * 0.6)
          const [x1, y1, x2, y2] = [start.x, start.y, end.x, end.y].map(round)
          return `M${x1} ${y1}C${x1} ${round(y1 + bend)} ${x2} ${round(y2 - bend)} ${x2} ${y2}`
        })
        .join('')
      if (!d) return ''
      const strength = lit ? 0.5 : 0.28
      const stroke = (thickness: number, opacity: number, blur: string) =>
        `<path d="${d}" stroke-width="${round(thickness * unit)}" opacity="${opacity}" filter="url(#${blur})"/>`
      return `<g stroke="${colors[kind]}">${stroke(10, strength * 0.5, 'far')}${stroke(3.5, strength * 0.8, 'near')}</g>`
    })
  )
  const blur = (id: string, deviation: number) =>
    `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><feGaussianBlur stdDeviation="${round(deviation * unit)}"/></filter>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" fill="none" stroke-linecap="round">${blur('far', 4)}${blur('near', 1.2)}${layers.join('')}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
