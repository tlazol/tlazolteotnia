import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getIconLinks } from '#/lib/icons'
import { buffDeBuffPath } from '#/lib/buff-de-buff/page'

describe('icons', () => {
  const game = getIconLinks(buffDeBuffPath)
  const site = getIconLinks('/about')

  it('shows the icons of the game on its page and those of the site elsewhere', () => {
    expect(game.map(({ rel }) => rel)).toEqual(['icon', 'apple-touch-icon'])
    expect(game.every(({ href }) => href.startsWith('/images/buff-de-buff/'))).toBe(true)
    expect(site.some(({ href }) => href.startsWith('/images/buff-de-buff/'))).toBe(false)
    expect(getIconLinks(undefined)).toEqual(site)
  })

  it.each([...game, ...site])('serves $href', ({ href }) => {
    expect(existsSync(`public${href}`)).toBe(true)
  })
})
