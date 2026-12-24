import type { Omen } from './juice.ts'

type Tween = (span: number, run: (t: number) => void) => Promise<void>
const ease = (t: number) => 1 - (1 - t) ** 3

function element(kind: string, parent: HTMLElement, tag = 'span') {
  const node = document.createElement(tag)
  node.className = kind
  parent.appendChild(node)
  return node
}

const spans: Record<Omen, number> = { strong: 0.5, sure: 0.8, doom: 0.62 }
/** Hits needed for each step of the counter's color. */
const ranks = [3, 6, 10, 16]
const BANNER = 1.05

/** The announcer: cut-ins, the running count of hits, and the word that ends a battle. */
export function createShow(holder: HTMLElement, tween: Tween, calm: boolean) {
  const stage = element('hi-show', holder, 'div')
  const tally = element('hi-tally', stage, 'div')
  const count = element('hi-tally__count', tally)
  const total = element('hi-tally__total', tally)
  tally.style.opacity = '0'
  let hits = 0
  let sum = 0
  let shown = 0
  let idle = 0
  let bump = 0
  const passing = new Set<HTMLElement>()

  /** Tilted across the field, with the actor rushing through. */
  function cutIn(omen: Omen, name: string, face: HTMLCanvasElement | HTMLImageElement) {
    if (calm) return Promise.resolve()
    const band = element('hi-cutin', stage, 'div')
    band.dataset.omen = omen
    const rush = element('hi-cutin__rush', band)
    face.classList.add('hi-cutin__face')
    band.appendChild(face)
    const title = element('hi-cutin__name', band, 'b')
    title.textContent = name
    title.style.setProperty('--letters', String(Math.max(4, name.length)))
    passing.add(band)
    // Foes stand on the right and come in from there.
    const way = omen === 'doom' ? -1 : 1
    return tween(spans[omen], (t) => {
      const open = ease(Math.min(1, t * 6))
      const shut = Math.max(0, (t - 0.86) / 0.14)
      band.style.transform = `rotate(-7deg) scaleY(${open * (1 - shut ** 2)})`
      rush.style.transform = `translateX(${-way * 30 * t * spans[omen]}%)`
      // In fast, nearly still in the middle, out faster.
      const slide = -110 * (1 - ease(Math.min(1, t * 4.5))) + 7 * t + 150 * shut ** 2
      face.style.transform = `translateX(${way * slide}%) scale(${1 + 0.12 * t})`
      title.style.transform = `translateX(${-way * slide * 0.7}%) skewX(-10deg)`
      if (t < 1) return
      band.remove()
      passing.delete(band)
    })
  }

  /** Letters slam in one by one. */
  function banner(word: string, land: (index: number) => void) {
    const line = element('hi-banner', stage, 'div')
    passing.add(line)
    const letters = [...word].map((text) => {
      const letter = element('', line, 'b')
      letter.textContent = text
      letter.dataset.text = text
      letter.style.opacity = '0'
      return letter
    })
    let landed = 0
    return tween(BANNER, (t) => {
      const at = t * BANNER
      for (const [i, letter] of letters.entries()) {
        const fall = Math.min(1, Math.max(0, (at - i * 0.13) / 0.12))
        letter.style.opacity = String(Math.min(1, fall * 3))
        if (!calm) letter.style.transform = `scale(${1 + 1.5 * (1 - fall) ** 2 + 0.06 * at})`
        if (fall === 1 && landed === i) land(landed++)
      }
    })
  }

  function hit(amount: number) {
    hits++
    sum += amount
    idle = 0
    bump = 1
    count.textContent = String(hits)
    tally.dataset.rank = String(ranks.filter((rank) => hits >= rank).length)
  }

  function step(dt: number) {
    if (!hits) return
    idle += dt
    bump *= Math.exp(-dt * 9)
    shown = calm ? sum : Math.min(sum, shown + Math.max(1, (sum - shown) * Math.min(1, dt * 12)))
    total.textContent = String(Math.round(shown))
    tally.style.opacity = String(hits < 2 ? 0 : Math.min(1, Math.max(0, 5 - idle * 2)))
    if (calm) return
    count.style.transform = `scale(${1 + bump * 0.75}) rotate(${-bump * 9}deg)`
  }

  function reset() {
    for (const node of passing) node.remove()
    passing.clear()
    hits = sum = shown = idle = bump = 0
    tally.style.opacity = '0'
  }
  return { cutIn, banner, hit, step, reset }
}
