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

// Hand-picked looks for the newest regulars.
type Silhouette = Pick<ResidentDesign, 'hair' | 'accessory' | 'outfit'>
const designOverrides = new Map(
  Object.entries({
    'ai-agents-without-ssot': {
      hair: 'braid',
      accessory: 'beret',
      outfit: 'apron',
      hairColor: '#6a4535',
      top: '#3fa79a',
      bottom: '#f4f0e6',
      accent: '#e3b867',
      backpack: true
    },
    'anti-poem-skill': {
      hair: 'bob',
      accessory: 'beret',
      outfit: 'coat',
      hairColor: '#3a2c3c',
      top: '#f4f0e6',
      bottom: '#4a4458',
      accent: '#e0574f'
    },
    'gpt-sol-luna-coding-workflow': {
      hair: 'long',
      accessory: 'headphones',
      outfit: 'coat',
      hairColor: '#e8e6f0',
      top: '#f08a3c',
      bottom: '#4a5a9c',
      accent: '#7fbfe6'
    },
    'understanding-harnesses-again': {
      hair: 'ponytail',
      accessory: 'helmet',
      outfit: 'riding',
      hairColor: '#a5653f',
      top: '#2f6e5a',
      bottom: '#f4f0e6',
      accent: '#e3b867'
    },
    'skills-inventory': {
      hair: 'buns',
      accessory: 'visor',
      outfit: 'apron',
      hairColor: '#4a5a9c',
      top: '#f2c84b',
      bottom: '#f4f0e6',
      accent: '#e0574f'
    },
    'give-the-ai-precise-instructions': {
      hair: 'short',
      accessory: 'strawHat',
      outfit: 'pants',
      hairColor: '#3a2c3c',
      top: '#3fa79a',
      bottom: '#9b6a46',
      accent: '#f08a3c',
      backpack: true
    }
  } satisfies Record<string, Silhouette & Partial<ResidentDesign>>)
)

const silhouetteCount = hairStyles.length * accessories.length * outfits.length

function silhouetteCode(silhouette: Silhouette) {
  return (
    hairStyles.indexOf(silhouette.hair) +
    hairStyles.length *
      (accessories.indexOf(silhouette.accessory) +
        accessories.length * outfits.indexOf(silhouette.outfit))
  )
}

function defaultSilhouette(slug: string) {
  return hashSlug(slug) % silhouetteCount
}

// Older originals get first choice. Translations reuse that assignment regardless of
// publication date. Only collisions need an extra field in the town's post list.
export function getResidentSilhouetteOverrides(posts: { slug: string; date: string }[]) {
  const taken = new Set<number>()
  for (const override of designOverrides.values()) taken.add(silhouetteCode(override))
  const adjusted = new Map<string, number>()
  const oldestFirst = [...posts].sort(
    (a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug)
  )
  for (const { slug } of oldestFirst) {
    // After exhausting the palette, later residents keep their default look.
    if (taken.size === silhouetteCount) break
    if (designOverrides.has(slug)) continue
    const initial = defaultSilhouette(slug)
    let code = initial
    // The stride is coprime to the 1,280 silhouettes and visits each one.
    while (taken.has(code)) code = (code + 397) % silhouetteCount
    taken.add(code)
    if (code !== initial) adjusted.set(slug, code)
  }
  return adjusted
}

export type ResidentAppearance = {
  slug: string
  residentSilhouette?: number
}

export function getResidentDesign({
  slug,
  residentSilhouette
}: ResidentAppearance): ResidentDesign {
  const code = residentSilhouette ?? defaultSilhouette(slug)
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
    skin: pick('skin', skinTones),
    ...designOverrides.get(slug)
  }
}
