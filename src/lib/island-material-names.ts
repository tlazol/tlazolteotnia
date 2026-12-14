import {
  BLACKSAND,
  BRICK,
  CLAY,
  CLOVER,
  COBBLE,
  DECK,
  type DecorKind,
  DRYGRASS,
  type decorGroups,
  type decorInfo,
  GRASS,
  GRAVEL,
  type Ground,
  type groundGroups,
  HOTSPRING,
  LAVA,
  MOSS,
  MUD,
  PATH,
  ROCK,
  SAND,
  SHALLOWS,
  SOIL,
  STEPPING,
  SWAMP,
  WATER,
  WHITESAND
} from './island-world'
import type { Locale } from './locale'

type Label = Record<Locale, string>

export const groundNames = {
  [WATER]: { ja: '海', en: 'Sea' },
  [SAND]: { ja: '砂浜', en: 'Beach' },
  [GRASS]: { ja: '草地', en: 'Grass' },
  [PATH]: { ja: '小道', en: 'Path' },
  [DECK]: { ja: '桟橋', en: 'Pier' },
  [SOIL]: { ja: '土', en: 'Soil' },
  [COBBLE]: { ja: '石畳', en: 'Cobblestone' },
  [SWAMP]: { ja: '湖', en: 'Lake' },
  [MOSS]: { ja: '苔地', en: 'Moss' },
  [DRYGRASS]: { ja: '乾いた草地', en: 'Dry grass' },
  [CLOVER]: { ja: 'クローバー', en: 'Clover' },
  [WHITESAND]: { ja: '白砂', en: 'White sand' },
  [BLACKSAND]: { ja: '黒砂', en: 'Black sand' },
  [CLAY]: { ja: '赤土', en: 'Red clay' },
  [MUD]: { ja: '泥', en: 'Mud' },
  [GRAVEL]: { ja: '砂利', en: 'Gravel' },
  [ROCK]: { ja: '岩場', en: 'Rock' },
  [LAVA]: { ja: '溶岩石', en: 'Lava rock' },
  [BRICK]: { ja: 'レンガ道', en: 'Brick path' },
  [STEPPING]: { ja: '飛び石', en: 'Stepping stones' },
  [SHALLOWS]: { ja: '浅瀬', en: 'Shallows' },
  [HOTSPRING]: { ja: '温泉', en: 'Hot spring' }
} satisfies Record<Ground, Label>

export const decorNames = {
  tree: { ja: '木', en: 'Tree' },
  palm: { ja: 'ヤシ', en: 'Palm' },
  bush: { ja: '茂み', en: 'Bush' },
  rock: { ja: '岩', en: 'Rock' },
  flowers: { ja: '花', en: 'Flowers' },
  driftwood: { ja: '流木', en: 'Driftwood' },
  torch: { ja: 'たいまつ', en: 'Torch' },
  searock: { ja: '岩礁', en: 'Reef rock' },
  bamboo: { ja: '竹', en: 'Bamboo' },
  banana: { ja: 'バナナの木', en: 'Banana tree' },
  deadtree: { ja: '枯れ木', en: 'Dead tree' },
  monstera: { ja: 'モンステラ', en: 'Monstera' },
  cactus: { ja: 'サボテン', en: 'Cactus' },
  relic: { ja: '遺物', en: 'Relic' },
  mushroom: { ja: 'キノコ', en: 'Mushrooms' },
  shell: { ja: '貝殻', en: 'Seashell' },
  campfire: { ja: '焚き火', en: 'Campfire' },
  fireflies: { ja: 'ホタル', en: 'Fireflies' },
  flotsam: { ja: '浮き流木', en: 'Floating driftwood' },
  buoy: { ja: 'ブイ', en: 'Buoy' },
  resortLight: { ja: 'リゾートライト', en: 'Resort light' }
} satisfies Record<DecorKind, Label>

export const resortLightNames = [
  { ja: '青硝子のペンダント', en: 'Blue glass pendant' },
  { ja: '琥珀硝子のペンダント', en: 'Amber glass pendant' },
  { ja: 'ウニ殻のテーブルランプ', en: 'Sea urchin table lamp' },
  { ja: '真鍮のマリンブラケット', en: 'Brass marine wall lamp' },
  { ja: '水紋のガラスキューブ', en: 'Ripple glass cube' }
] as const satisfies readonly Label[] & { length: typeof decorInfo.resortLight.looks }

export const groupNames = {
  grassland: { ja: '草地', en: 'Grassland' },
  sandAndSoil: { ja: '砂と土', en: 'Sand and soil' },
  rocks: { ja: '岩', en: 'Rock' },
  paths: { ja: '道', en: 'Paths' },
  water: { ja: '水', en: 'Water' },
  nature: { ja: '自然', en: 'Nature' },
  lights: { ja: 'あかり', en: 'Lights' },
  sea: { ja: '海', en: 'Sea' }
} satisfies Record<(typeof groundGroups | typeof decorGroups)[number]['id'], Label>
