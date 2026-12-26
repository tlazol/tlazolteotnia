import type { Look } from './unit-art.ts'

/** How a physical attack is drawn. */
export type AttackStyle = 'slash' | 'claw' | 'thrust' | 'smash' | 'shot'
/** Which recording it plays on contact. */
export type AttackSound = 'slash' | 'strike'

export function enemyWeapon(art: string): AttackStyle {
  switch (art) {
    case 'imp':
    case 'golem':
    case 'colossus':
    case 'minotaur':
    case 'hydra-stone':
      return 'smash'
    case 'king':
    case 'dullahan':
    case 'castellan':
    case 'ogre':
      return 'slash'
    case 'castle':
    case 'clam':
    case 'spider':
      return 'shot'
    default:
      return 'claw'
  }
}

export function weapon(gear: Look['gear']): AttackStyle {
  switch (gear) {
    case 'bow':
    case 'gun':
    case 'boomerang':
      return 'shot'
    case 'spear':
    case 'lance':
    case 'rapier':
      return 'thrust'
    case 'fists':
    case 'shield':
    case 'flail':
      return 'smash'
    default:
      return 'slash'
  }
}

// Arrows, bullets and cannonballs have no recording and stay synthesized.
const sounds: Record<AttackStyle, AttackSound | undefined> = {
  slash: 'slash',
  claw: 'slash',
  thrust: 'slash',
  smash: 'strike',
  shot: undefined
}

export const enemySound = (art: string) => sounds[enemyWeapon(art)]

export function weaponSound(gear: Look['gear']) {
  switch (gear) {
    // These swing in the same arc as a sword, but have no edge.
    case 'club':
    case 'drum':
    case 'jar':
    case 'orb':
    case 'whip':
      return 'strike'
    default:
      return sounds[weapon(gear)]
  }
}
