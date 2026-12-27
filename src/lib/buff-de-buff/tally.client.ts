function element(kind: string, parent: HTMLElement, tag = 'span') {
  const node = document.createElement(tag)
  node.className = kind
  parent.appendChild(node)
  return node
}

/** Hits needed for each step of the counter's color. */
const ranks = [3, 6, 10, 16]

/** The running count of hits and the damage they add up to. */
export function createTally(holder: HTMLElement, calm: boolean) {
  const stage = element('bdb-show', holder, 'div')
  const tally = element('bdb-tally', stage, 'div')
  const count = element('bdb-tally__count', tally)
  const total = element('bdb-tally__total', tally)
  tally.style.opacity = '0'
  let hits = 0
  let sum = 0
  let shown = 0
  let idle = 0
  let bump = 0

  function hit(amount: number) {
    hits++
    sum += amount
    idle = 0
    bump = 1
    count.textContent = String(hits)
    tally.dataset.rank = String(ranks.filter((rank) => hits >= rank).length)
  }

  /** Make way for the numbers of an enemy's turn. The next hit brings the count back. */
  function rest() {
    idle = Math.max(idle, 2.2)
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
    hits = sum = shown = idle = bump = 0
    tally.style.opacity = '0'
  }
  return { hit, rest, step, reset }
}
