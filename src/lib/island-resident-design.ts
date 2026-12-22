import { hashSlug } from './scene-math.ts'

const hairStyles = [
  'short',
  'bob',
  'long',
  'twintails',
  'ponytail',
  'buns',
  'spiky',
  'braid'
] as const
const accessories = [
  'none',
  'cap',
  'strawHat',
  'beret',
  'ribbon',
  'flower',
  'catEars',
  'witchHat',
  'crown',
  'headphones',
  'goggles',
  'visor',
  'beanie',
  'hood',
  'sprout',
  'helmet'
] as const
const outfits = [
  'dress',
  'skirt',
  'pants',
  'overalls',
  'coat',
  'kimono',
  'sailor',
  'hoodie',
  'apron',
  'riding'
] as const
const hairColors = [
  '#3a2c3c',
  '#6a4535',
  '#a5653f',
  '#e3b867',
  '#f1dfae',
  '#d8645a',
  '#f2a6bd',
  '#a58be0',
  '#7fbfe6',
  '#86cdb0',
  '#e8e6f0',
  '#4a5a9c'
] as const
const clothColors = [
  '#e0574f',
  '#f08a3c',
  '#f2c84b',
  '#7ac55a',
  '#3fa79a',
  '#4b8fd6',
  '#5b62c9',
  '#9a6bd6',
  '#e070a8',
  '#f4f0e6',
  '#4a4458',
  '#9b6a46'
] as const
const skinTones = ['#ffe3d1', '#fbd7bd', '#eebd98', '#d39a72', '#a8714f'] as const

export type ResidentDesign = {
  hair: (typeof hairStyles)[number]
  accessory: (typeof accessories)[number]
  outfit: (typeof outfits)[number]
  hairColor: string
  top: string
  bottom: string
  accent: string
  skin: string
  backpack?: boolean
}

export const silhouetteCount = hairStyles.length * accessories.length * outfits.length

export function silhouetteCode(silhouette: ResidentDesign) {
  return (
    hairStyles.indexOf(silhouette.hair) +
    hairStyles.length *
      (accessories.indexOf(silhouette.accessory) +
        accessories.length * outfits.indexOf(silhouette.outfit))
  )
}

export function defaultSilhouette(slug: string) {
  return hashSlug(slug) % silhouetteCount
}

export type ResidentAppearance = {
  slug: string
  /** Sent only when the saved design differs from the slug's default. */
  residentDesign?: ResidentDesign
}

export function getResidentDesign({ slug, residentDesign }: ResidentAppearance): ResidentDesign {
  return residentDesign ?? designFor(slug, defaultSilhouette(slug))
}

export function designFor(slug: string, code: number): ResidentDesign {
  const pick = <T>(key: string, list: readonly T[]) =>
    list[hashSlug(`${key}:${slug}`) % list.length]
  const top = pick('top', clothColors)
  let bottom = pick('bottom', clothColors)
  if (bottom === top) bottom = clothColors[(clothColors.indexOf(top) + 5) % clothColors.length]
  return {
    hair: hairStyles[code % hairStyles.length],
    accessory: accessories[Math.floor(code / hairStyles.length) % accessories.length],
    outfit: outfits[Math.floor(code / (hairStyles.length * accessories.length)) % outfits.length],
    hairColor: pick('hair', hairColors),
    top,
    bottom,
    accent: pick('accent', clothColors),
    skin: pick('skin', skinTones)
  }
}

const designFields: ReadonlySet<string> = new Set([
  'hair',
  'accessory',
  'outfit',
  'hairColor',
  'top',
  'bottom',
  'accent',
  'skin',
  'backpack'
] satisfies (keyof ResidentDesign)[])

export function validDesign(design: ResidentDesign) {
  return (
    design &&
    Object.keys(design).every((key) => designFields.has(key)) &&
    hairStyles.includes(design.hair) &&
    accessories.includes(design.accessory) &&
    outfits.includes(design.outfit) &&
    [design.hairColor, design.top, design.bottom, design.accent, design.skin].every(
      (color) => typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color)
    ) &&
    (design.backpack === undefined || typeof design.backpack === 'boolean')
  )
}
