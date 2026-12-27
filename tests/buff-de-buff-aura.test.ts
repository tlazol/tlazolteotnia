import { describe, expect, it } from 'vitest'
import { type Aura, auraImage, auraLinks } from '#/lib/buff-de-buff/aura'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import { hit, inflict } from '#/lib/buff-de-buff/units'

function linksOf(order: string[], ops = [hit(8)]) {
  const act = { name: '棒', wait: 2, magic: false, ops }
  const battle = {
    hp: 100,
    rounds: 1,
    forms: [{ name: '的', art: 'slime', hp: 1000, acts: [act] }]
  }
  const { rounds } = battleTimeline(battle, order)
  const cards = lineupCards(rounds[0], order.length + 1)
  const names = cards.map((card) =>
    card.kind === 'ally' ? card.unit.id : card.kind === 'foe' ? `foe-${card.at}` : 'empty'
  )
  return auraLinks(cards.map((card) => (card.kind === 'empty' ? undefined : card.effects))).map(
    ({ from, to, id }) => `${names[from]} ${id} ${names[to]}`
  )
}

describe('aura links', () => {
  it('leads a buff to every ally who holds it, and skips the enemy between them', () => {
    expect(linksOf(['priest', 'warrior', 'swordsman'])).toEqual([
      'priest might warrior',
      'priest might swordsman'
    ])
  })

  it('leads a debuff to the enemy who has it, not to the ally who profits from it', () => {
    expect(linksOf(['wizard', 'warrior'])).toEqual([
      'wizard vulnerable foe-2',
      'wizard vulnerable foe-final'
    ])
  })

  it('leads poison to the enemy, though no action ever uses it', () => {
    expect(linksOf(['poisoner', 'warrior'])).toContain('poisoner poison foe-2')
  })

  it('leads what the enemy inflicts to the allies after it', () => {
    expect(linksOf(['warrior', 'monk', 'lancer'], [inflict('weak', 3)])).toEqual([
      'foe-2 weak lancer'
    ])
  })
})

describe('aura image', () => {
  const sheet = {
    width: 400,
    height: 200,
    card: 105,
    colors: { buff: '#3df2b5', debuff: '#c583ff' }
  }
  const aura = (kind: Aura['kind'], x: number, lit = true): Aura => ({
    start: { x, y: 10 },
    end: { x: x + 100, y: 120 },
    kind,
    lit
  })
  const draw = (auras: Aura[]) =>
    decodeURIComponent(auraImage(auras, sheet).replace(/^url\("data:image\/svg\+xml,|"\)$/g, ''))

  it('draws each kind once in its own color, however many auras it has', () => {
    const svg = draw([aura('buff', 0), aura('debuff', 50), aura('buff', 100)])
    expect(svg.match(/<g stroke="[^"]+"/g)).toEqual(['<g stroke="#c583ff"', '<g stroke="#3df2b5"'])
    expect(svg).toContain('M0 10C0 76 100 54 100 120M100 10C100 76 200 54 200 120')
  })

  it('keeps the other auras fainter than those of the card just moved', () => {
    const opacity = (svg: string) => Number(/opacity="([^"]+)"/.exec(svg)?.[1])
    expect(opacity(draw([aura('buff', 0, false)]))).toBeLessThan(opacity(draw([aura('buff', 0)])))
  })

  it('cannot break out of the CSS url', () => {
    expect(auraImage([aura('buff', 0)], sheet).slice(5, -2)).not.toMatch(/["\s#]/)
  })
})
