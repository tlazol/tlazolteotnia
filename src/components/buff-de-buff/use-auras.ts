import { type RefObject, useLayoutEffect, useMemo } from 'react'
import { type Aura, auraImage, auraLinks } from '#/lib/buff-de-buff/aura'
import { statuses } from '#/lib/buff-de-buff/statuses'
import type { LineupCard } from '#/lib/buff-de-buff/timeline'

/** Where an element stands in the line. Unlike its rectangle on the screen,
 * this ignores a card lifted by a pointer and how far the line is scrolled. */
function boxIn(line: HTMLElement, element: HTMLElement | null) {
  if (!element) return
  let x = 0
  let y = 0
  let at: Element | null = element
  while (at instanceof HTMLElement && at !== line) {
    x += at.offsetLeft
    y += at.offsetTop
    at = at.offsetParent
  }
  if (at === line) return { x, y, width: element.offsetWidth, height: element.offsetHeight }
}

/** Draw an aura from every skill to the statuses it puts under later cards.
 * `lit` is the card just moved, or with `alone`, the only card to draw for.
 * The image goes straight into the styles, so that no card renders again. */
export function useAuras(
  lineRef: RefObject<HTMLOListElement | null>,
  cards: readonly LineupCard[],
  lit?: LineupCard,
  alone = false
) {
  const links = useMemo(
    () => auraLinks(cards.map((card) => (card.kind === 'empty' ? undefined : card.effects))),
    [cards]
  )

  useLayoutEffect(() => {
    const line = lineRef.current
    if (!line) return

    function draw(line: HTMLElement) {
      const items = [...line.children] as HTMLElement[]
      const faces = items.map((item) => item.querySelector<HTMLElement>('.bdb-card__face'))
      const places = faces.map((face) => boxIn(line, face))
      const source = lit ? cards.indexOf(lit) : -1
      // Moving an attacker, who gives nothing, leaves every aura as it was.
      const fades = links.some(({ from }) => from === source)

      const auras = links.flatMap(({ from, to, id }): Aura[] => {
        if (alone && from !== source) return []
        const find = (at: number, part: string) =>
          boxIn(line, items[at].querySelector(`${part} [data-status="${id}"]`))
        const face = places[from]
        const icon = find(to, '.bdb-effects')
        if (!face || !icon) return []
        // A stolen or copied status has no flag on the card. Its aura leaves from the edge.
        const flag = find(from, '.bdb-grant')
        const lean = face.width - items[from].offsetWidth
        return [
          {
            start: flag
              ? { x: flag.x + flag.width / 2, y: flag.y + flag.height }
              : { x: face.x + face.width - lean / 2, y: face.y + face.height / 2 },
            end: { x: icon.x + icon.width / 2, y: icon.y },
            kind: statuses[id].kind,
            lit: !fades || from === source
          }
        ]
      })

      const style = getComputedStyle(line)
      const color = (kind: Aura['kind']) => style.getPropertyValue(`--${kind}`).trim()
      const image = auras.length
        ? auraImage(auras, {
            width: line.scrollWidth,
            height: line.scrollHeight,
            card: Math.max(...places.map((place) => place?.height ?? 0)),
            colors: { buff: color('buff'), debuff: color('debuff') }
          })
        : 'none'
      line.style.setProperty('--aura', image)
      for (const [i, place] of places.entries()) {
        if (place) faces[i]?.style.setProperty('--aura-at', `${-place.x}px ${-place.y}px`)
      }
    }

    draw(line)
    const observer = new ResizeObserver(() => draw(line))
    observer.observe(line)
    return () => observer.disconnect()
  }, [lineRef, links, cards, lit, alone])
}
