import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LineupCards } from '#/components/buff-de-buff/lineup-cards'
import { simulate } from '#/lib/buff-de-buff/engine'
import { dragViewport, lineupDrop, reorder } from '#/lib/buff-de-buff/lineup'
import { battleTimeline, lineupCards } from '#/lib/buff-de-buff/timeline'
import { getUnit, hit } from '#/lib/buff-de-buff/units'

describe('lineup edits', () => {
  const order = ['a', 'b', 'c']
  const slots = Array.from({ length: 4 }, (_, index) => ({
    left: index * 100,
    top: 150,
    width: 90,
    height: 90
  }))
  const drag = { slots, count: order.length, from: 1, x: 145, y: 195 }

  it('scrolls at each edge and ignores hidden slots only in a clipped list', () => {
    const clip = { top: 150, bottom: 250 }
    expect(dragViewport(149, clip)).toEqual({ inside: false, scroll: 0 })
    expect(dragViewport(150, clip)).toEqual({ inside: true, scroll: -4 })
    expect(dragViewport(200, clip)).toEqual({ inside: true, scroll: 0 })
    expect(dragViewport(250, clip)).toEqual({ inside: true, scroll: 4 })
    expect(dragViewport(251, clip)).toEqual({ inside: false, scroll: 0 })
    expect(dragViewport(251)).toEqual({ inside: true, scroll: 0 })
  })

  it('only removes above the heading on stages with a bench', () => {
    expect(lineupDrop({ ...drag, y: 0 })).toBeNull()
    expect(lineupDrop({ ...drag, removeAbove: 110, y: 110 })).toBeNull()
    const drop = lineupDrop({ ...drag, removeAbove: 110, y: 109 })
    expect(drop).toEqual({ kind: 'remove' })
    expect(drop && reorder(order, drag.from, drop)).toEqual(['a', 'c'])
    expect(order).toEqual(['a', 'b', 'c'])
  })

  it('keeps the preview clear over the source and the gaps beside it', () => {
    for (const x of [95, 145, 195]) expect(lineupDrop({ ...drag, x })).toBeNull()
  })

  it('previews an append in an empty slot unless the member is already last', () => {
    const drop = lineupDrop({ ...drag, x: 345 })
    expect(drop).toEqual({ kind: 'after', index: 2 })
    expect(drop && reorder(order, drag.from, drop)).toEqual(['a', 'c', 'b'])
    expect(lineupDrop({ ...drag, from: 2, x: 345 })).toBeNull()
  })
})

describe('lineup cards', () => {
  const act = { name: '棒', wait: 2, magic: false, ops: [hit(8)] }
  const foe = { name: '的', art: 'slime', hp: 100, acts: [act] }
  const battle = { hp: 100, rounds: 1, forms: [foe] }
  const { rounds, final } = battleTimeline(battle, ['wizard', 'warrior'])
  const cards = lineupCards(rounds[0], 3)
  const props = {
    lineRef: createRef<HTMLOListElement>(),
    compactFrom: cards.length,
    cards,
    controls: () => ({}),
    setPanel() {}
  }

  it('animates only visible actions up to the final strike, skipping an open slot', () => {
    const html = renderToStaticMarkup(
      createElement(LineupCards, { ...props, phase: 'plan', selected: rounds[0][0].ally })
    )
    expect(html).toContain('aria-label="味方を追加"')
    expect(html.match(/--steps:\d+/g)).toEqual(['--steps:0', '--steps:1', '--steps:2', '--steps:3'])
    expect(html.match(/data-link="[^"]+"/g)).toEqual([
      'data-link="start"',
      'data-link="mid"',
      'data-link="mid"',
      'data-link="end"'
    ])
    expect(html.match(/data-use="debuff"/g)).toHaveLength(1)
  })

  it('shows the reach of an ally just put down without hiding or dimming anything', () => {
    const card = rounds[0][0].ally
    const render = (extra: object) =>
      renderToStaticMarkup(createElement(LineupCards, { ...props, phase: 'plan', ...extra }))
    const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0
    const plain = render({})
    const placed = render({ placed: card?.unit.id })
    const selected = render({ selected: card })

    for (const pattern of [/class="bdb-trail"/g, /class="bdb-spark"/g, /data-link=/g])
      expect(count(placed, pattern)).toBe(count(selected, pattern))
    expect(placed).toContain('data-link="start"')
    expect(placed).not.toContain('data-dim')
    expect(placed).not.toContain('aria-expanded="true"')
    expect(count(placed, /bdb-status-icon/g)).toBe(count(plain, /bdb-status-icon/g))
    // Open details take over the line.
    expect(render({ selected: card, placed: 'warrior' })).toBe(selected)
  })

  it('dims the scheduled move when the enemy acts again on the same turn', () => {
    const html = renderToStaticMarkup(
      createElement(LineupCards, { ...props, phase: 'play', active: final })
    )
    expect(html.match(/data-spent=/g)).toHaveLength(3)
    expect(html).toMatch(/data-foe-at="2"[^>]*data-spent=/)
    expect(html).toMatch(/data-foe-at="final"[^>]*data-state="acting"/)
    expect(html.match(/disabled=/g)).toHaveLength(cards.length)
  })

  it('fades the actions a defeat cut off, and still calls them planned', () => {
    const fight = { ...battle, hp: 5 }
    const order = ['wizard', 'warrior', 'swordsman', 'monk']
    const result = simulate(fight, order.map(getUnit), true)
    const { rounds } = battleTimeline(fight, order, result)
    const cards = lineupCards(rounds[0], order.length)
    const html = renderToStaticMarkup(
      createElement(LineupCards, { ...props, cards, phase: 'done' })
    )
    expect(result.turns).toBe(2)
    expect(html.match(/data-idle=/g)).toHaveLength(4)
    expect(html).toContain('敵の行動　2番目の後')
    expect(html).toContain('敵の行動予定　4番目の後')
    expect(html).toContain('敵の行動予定　最終ターン終了時')
  })
})
