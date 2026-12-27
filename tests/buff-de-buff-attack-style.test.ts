import { describe, expect, it } from 'vitest'
import { enemySound, weaponSound } from '#/lib/buff-de-buff/attack-style'
import { readLook } from '#/lib/buff-de-buff/unit-art'
import { getUnit } from '#/lib/buff-de-buff/units'

const soundOf = (id: string) => weaponSound(readLook(getUnit(id).look).gear)

describe('buff-de-buff attack sounds', () => {
  it('cuts with blades and thuds with everything blunt', () => {
    expect(['warrior', 'swordsman', 'lancer', 'axeman'].map(soundOf)).toEqual(
      Array(4).fill('slash')
    )
    expect(['monk', 'crusher', 'shieldbreaker'].map(soundOf)).toEqual(Array(3).fill('strike'))
    // Drawn like a sword, but heard as a blow.
    expect((['club', 'drum', 'whip'] as const).map(weaponSound)).toEqual(Array(3).fill('strike'))
    expect(['king', 'wolf'].map(enemySound)).toEqual(['slash', 'slash'])
    expect(['imp', 'minotaur'].map(enemySound)).toEqual(['strike', 'strike'])
  })

  it('leaves arrows and cannonballs to the synthesizer', () => {
    expect(soundOf('archer')).toBeUndefined()
    expect(enemySound('castle')).toBeUndefined()
  })
})
