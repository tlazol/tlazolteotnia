import type { Locale } from './locale'

export const editMessages = {
  ja: {
    outside: '編集できる範囲の外です',
    sameGround: (ground: string) => `もう${ground}です`,
    highest: 'これ以上高くできません',
    lowest: 'これ以上深く掘れません',
    sea: 'ここはもう海です',
    sameDecor: (name: string) => `もう同じ${name}があります`,
    nothingToRemove: '撤去できる装飾がありません',
    protectedLand: '島の中心は削れません',
    protectedDecor: '島の中心には置けません',
    conflict: (name: string) => `${name}があります。先に「撤去」してください`,
    decoration: '装飾',
    waterLevel: '水面の高さは変えられません',
    needsWater: (name: string) => `${name}は海に浮かべてください`,
    needsLand: '海の上には置けません'
  },
  en: {
    outside: 'This tile is outside the editable area',
    sameGround: (ground: string) => `Already covered with ${ground.toLowerCase()}`,
    highest: 'This tile is already at its highest level',
    lowest: 'This tile is already at its lowest level',
    sea: 'This tile is already sea',
    sameDecor: (name: string) => `Already placed here: ${name}`,
    nothingToRemove: 'There is nothing to remove here',
    protectedLand: 'The center of the island must stay above water',
    protectedDecor: 'The center of the island must stay clear',
    conflict: (name: string) => `Remove the existing decoration first (${name.toLowerCase()})`,
    decoration: 'Decoration',
    waterLevel: 'The water level is fixed',
    needsWater: (name: string) => `Place this decoration in the sea (${name.toLowerCase()})`,
    needsLand: 'Place this decoration on land'
  }
} satisfies Record<Locale, unknown>
