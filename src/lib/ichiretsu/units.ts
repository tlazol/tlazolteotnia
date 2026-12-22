import type { Condition, Element, Op, Scale, Skill, Target } from './engine.ts'
import type { StatusId } from './statuses.ts'

// One hundred allies. Each has exactly one skill, and it never changes between stages,
// so whatever a player learns about someone stays true all the way to the last boss.

export const roles = {
  blade: { name: '武器', color: '#ff7a59' },
  spell: { name: '魔法', color: '#8f7bff' },
  venom: { name: '仕込み', color: '#7ed957' },
  boost: { name: '強化', color: '#ffc93c' },
  guard: { name: '守り', color: '#4cc3ff' },
  trick: { name: '妨害', color: '#ff6fb5' }
} as const
export type Role = keyof typeof roles

/** hat, weapon, body, hair colour, main colour, second colour */
export type Look = readonly [string, string, string, string, string, string]
export type Unit = Skill & { id: string; name: string; role: Role; look: Look }

type HitOptions = Omit<Extract<Op, { do: 'hit' }>, 'do' | 'power'>
export const hit = (power: number, options: HitOptions = {}): Op => ({
  do: 'hit',
  power,
  ...options
})
const spell = (power: number, element: Element, options: HitOptions = {}) =>
  hit(power, { element, ...options })
const per = (by: Scale['by'], add: number): Scale => ({ by, add })
export const gain = (status: StatusId, n: number): Op => ({ do: 'give', to: 'own', status, n })
export const inflict = (status: StatusId, n: number): Op => ({ do: 'give', to: 'foe', status, n })
export const heal = (n: number): Op => ({ do: 'heal', n })
const pay = (n: number): Op => ({ do: 'pay', n })
const extend = (to: Target, n: number): Op => ({ do: 'extend', to, n })
const when = (condition: Condition, then: Op[], otherwise: Op[] = []): Op => ({
  do: 'if',
  when: condition,
  then,
  else: otherwise
})
const foeHas = (...any: StatusId[]): Condition => ({ is: 'has', on: 'foe', any })

// Shared links store positions in this list: add people at the end and never reorder it.
const list: Unit[] = []
function add(role: Role, id: string, name: string, look: string, ops: Op[], magic = false) {
  list.push({ id, name, role, ops, magic, look: look.split(' ') as unknown as Look })
}
const cast = (role: Role, id: string, name: string, look: string, ops: Op[]) =>
  add(role, id, name, look, ops, true)

// ---- Blades -----------------------------------------------------------------
add('blade', 'warrior', '戦士', 'helm sword armor 7a4a2b d8483b 8d97a8', [hit(12)])
add('blade', 'swordsman', '剣士', 'band twin tunic 2f3a66 3b6fd4 e8e2d0', [hit(5, { times: 3 })])
add('blade', 'monk', '武闘家', 'band fists bare 2a2228 f08a2c 5b3a22', [hit(3, { times: 5 })])
add('blade', 'berserker', '狂戦士', 'horned greataxe bare c4452e 7a3b2a 3d2a24', [pay(12), hit(28)])
add('blade', 'samurai', '侍', 'topknot katana kimono 1f1c28 37406e d9d3c2', [
  when({ is: 'hpFull', on: 'foe' }, [hit(26)], [hit(9)])
])
add('blade', 'ninja', '忍者', 'mask dagger tunic 24242e 3a3f55 c23b4a', [
  hit(3, { times: 2, scale: per('foeDebuffs', 2) })
])
add('blade', 'thief', '盗賊', 'bandana dagger tunic 8a5a34 4f7a4a caa36a', [
  { do: 'steal' },
  hit(5)
])
add('blade', 'pirate', '海賊', 'tricorn cutlass coat 50342a 7d2438 d9a441', [
  hit(6, { scale: per('ownBuffs', 4) })
])
add('blade', 'lancer', '槍使い', 'helm spear armor 9a6a3a 4a8f6a c9ced8', [
  hit(11, { pierce: true })
])
add('blade', 'axeman', '斧使い', 'horned axe tunic b5622e 8a5b34 5b6b3a', [
  hit(8),
  inflict('sunder', 2)
])
add('blade', 'archer', '弓使い', 'feather bow tunic c98b45 4d9a57 7a4f2e', [
  hit(10, { sure: true })
])
add('blade', 'hunter', '狩人', 'fur bow cloak 6b4429 7a6a45 a8794a', [hit(4), inflict('bleed', 5)])
add('blade', 'assassin', '暗殺者', 'hood dagger cloak 1d1a26 2f2a44 8b1e3f', [
  when({ is: 'hpAtMost', on: 'foe', percent: 35 }, [hit(36)], [hit(8)])
])
add('blade', 'gladiator', '剣闘士', 'crest sword bare a34a2a b8862f 7a2f24', [
  hit(7, { scale: per('lost', 5) })
])
add('blade', 'dragoon', '竜騎士', 'dragon lance armor 3a4a8a 3657a8 8fb4e8', [
  hit(5, { scale: per('turn', 2) })
])
add('blade', 'shieldbreaker', '重戦士', 'fullhelm shield armor 555f70 6d7688 c9a54a', [
  hit(5, { scale: per('barrier', 2) })
])
add('blade', 'crusher', '鉄球使い', 'none flail bare 3b2b25 6a4a3a 9099a5', [
  when(foeHas('freeze', 'petrify', 'sleep'), [hit(30)], [hit(10)])
])
add('blade', 'mercenary', '傭兵', 'bandana greatsword armor 6d5a48 5a6248 a99b7c', [
  hit(22),
  gain('weak', 2)
])
add('blade', 'wrestler', '力士', 'topknot fists bare 221c22 3a5fb0 f0e6d2', [
  hit(7),
  inflict('stun', 1)
])
add('blade', 'juggler', '投げ師', 'cap boomerang tunic e0a040 e0574f f7e2a0', [
  hit(2, { times: 6 })
])
add('blade', 'spellblade', '魔法剣士', 'band sword coat d86a4a b8344a f2b84b', [
  hit(10, { element: 'fire', blade: true })
])
add('blade', 'duelist', '決闘者', 'feather rapier coat e8d08a 7a2f6a f4ecd8', [
  hit(7, { scale: per('combo', 4) })
])
add('blade', 'executioner', '処刑人', 'sack greataxe bare 2a2a2a 3a3036 8b2530', [
  { do: 'burst', status: 'bleed', power: 5 },
  hit(7)
])
add('blade', 'gunner', '銃士', 'cowboy gun coat 6a452e 8a5a3a 3d4a5a', [
  hit(6, { times: 2, pierce: true, sure: true })
])

// ---- Spells -----------------------------------------------------------------
cast('spell', 'wizard', '魔法使い', 'wizard staff robe e8e2f4 5a3fb0 f2c84b', [
  inflict('vulnerable', 3)
])
cast('spell', 'pyromancer', '炎術士', 'none torch robe e8562f c8372f f7a83c', [
  spell(12, 'fire'),
  inflict('burn', 3)
])
cast('spell', 'cryomancer', '氷術士', 'crown staff dress bfe4f5 5fb4e0 e8f8ff', [
  spell(8, 'ice'),
  inflict('freeze', 1)
])
cast('spell', 'stormcaller', '雷術士', 'spiky staff robe f7e04a 3f3f8f f7d33c', [spell(16, 'bolt')])
cast('spell', 'hydromancer', '水術士', 'veil orb dress 3f8fd0 2f7fc4 9fe0f0', [
  heal(6),
  inflict('wet', 4)
])
add('spell', 'oilman', '油売り', 'cloth jar apron 4a3a30 a8782f 5a4632', [inflict('oil', 1)])
cast('spell', 'windcaller', '風使い', 'feather fan cloak a8e0b0 5fc090 f0fae8', [
  { do: 'dispel' },
  hit(4, { times: 2 })
])
cast('spell', 'sage', '賢者', 'beard book robe f0f0f0 2f6f7a e8d08a', [gain('arcana', 3)])
cast('spell', 'paladin', '聖騎士', 'helm sword armor f0d890 f0ece0 e0b84a', [
  hit(8, { element: 'holy', blade: true }),
  heal(8)
])
cast('spell', 'bishop', '司教', 'mitre staff robe d8d0c8 f4f0e8 c8433f', [
  spell(12, 'holy'),
  gain('immunity', 1)
])
cast('spell', 'warlock', '闇術士', 'hood orb robe 5a4a7a 3a2558 b048d0', [
  pay(8),
  spell(24, 'dark')
])
cast('spell', 'necromancer', '死霊術師', 'skull staff robe d0d8c0 38423a 9ad07a', [
  inflict('undead', 4)
])
cast('spell', 'summoner', '召喚士', 'antlers book dress 7ac0a0 3a8a6a f2d27a', [
  spell(6, 'dark', { scale: per('left', 1) })
])
cast('spell', 'spiritist', '精霊使い', 'flower orb dress f2a6c8 7ac58a f7e2f0', [
  inflict('expose', 3)
])
cast('spell', 'elementalist', '元素術師', 'halo orb robe 9a8af0 e06a5a 5ab0f0', [
  spell(5, 'fire'),
  spell(5, 'ice'),
  spell(5, 'bolt')
])
add('spell', 'flamesmith', '炎の鍛冶師', 'goggles hammer apron d85a2a 8a3a2a f0a040', [
  gain('fireblade', 4),
  gain('strength', 1)
])
add('spell', 'frostsmith', '氷の鍛冶師', 'goggles hammer apron c0e8f8 3a7aa8 d0f0ff', [
  gain('iceblade', 4),
  gain('strength', 1)
])
add('spell', 'thundersmith', '雷の鍛冶師', 'goggles hammer apron f7e04a 5a4a9a f7d33c', [
  gain('boltblade', 4),
  gain('strength', 1)
])
cast('spell', 'electrician', '電気技師', 'cap wrench coat f0c040 e0a82f 3a4a6a', [
  spell(4, 'bolt'),
  inflict('shock', 3)
])
cast('spell', 'vampire', '吸血鬼', 'slick none cloak 1c1822 6a1530 2a2030', [
  spell(8, 'dark'),
  gain('drain', 3)
])

// ---- Set-ups that pay off later ------------------------------------------------
add('venom', 'poisoner', '毒使い', 'hood flask cloak 5a7a3a 4a6a2f b8e05a', [inflict('poison', 8)])
add('venom', 'snaker', '蛇使い', 'turban snake robe 3a2a22 c89a3a 3f8f5a', [inflict('venom', 3)])
add('venom', 'pharmacist', '薬師', 'cloth flask apron 7a5a3a 6aa07a f0ead8', [
  { do: 'double', to: 'foe', statuses: ['poison', 'venom', 'bleed'], most: 12 }
])
add('venom', 'bomber', '爆弾魔', 'goggles bomb coat d0503a 4a4a52 f08a3a', [inflict('bomb', 4)])
cast('venom', 'chronoburner', '早送り師', 'cap clock coat e0a0d0 8a4a9a f2d27a', [
  { do: 'forward', n: 2 }
])
add('venom', 'plaguedoctor', '疫病医', 'beak cane cloak 2a2a30 33333d b8b0a0', [
  inflict('plague', 4)
])
add('venom', 'gardener', '植物使い', 'sprout ladle apron 8fce5a 4f8f3f a8794a', [
  inflict('leech', 5)
])
add('venom', 'beekeeper', '蜂使い', 'net lantern tunic e0b040 f0c83c 3a322a', [
  inflict('poison', 3),
  inflict('bleed', 3)
])
add('venom', 'torturer', '拷問官', 'sack whip bare 3a3a3a 4a2a3a 8a8a92', [extend('foe', 2)])
add('venom', 'toxicologist', '毒塗り師', 'mask needle tunic 6a4a8a 5a3f7a a8e04a', [
  gain('toxic', 3)
])
add('venom', 'gasman', 'ガス師', 'gasmask flask coat 5a5a4a 6a7a3a c8d05a', [
  { do: 'burst', status: 'poison', power: 4 }
])
cast('venom', 'reaper', '死神', 'hood scythe cloak e0e0e0 1f1c28 6a6a7a', [inflict('doom', 5)])

// ---- Boosters -----------------------------------------------------------------
cast('boost', 'priest', '僧侶', 'mitre staff robe c8a05a f4f0e8 3f8fd0', [gain('might', 3)])
add('boost', 'bard', '吟遊詩人', 'feather lute tunic e0a85a 4a9a8a f2c84b', [extend('own', 2)])
add('boost', 'dancer', '踊り子', 'veil fan dress d85a8a e0457a f7c84b', [gain('haste', 1)])
add('boost', 'strategist', '軍師', 'mandarin feathers robe 2a2a30 3a5a4a e8e0c8', [
  gain('strength', 3)
])
add('boost', 'bannerman', '旗手', 'crest flag armor a85a3a c23b3b f2d27a', [gain('momentum', 5)])
add('boost', 'mentor', '老師', 'beard cane kimono f0f0f0 7a5a3a d8c8a0', [gain('charge', 1)])
cast('boost', 'fortuneteller', '占い師', 'veil orb robe 5a3a7a 7a3f9a f2c84b', [gain('crit', 1)])
add('boost', 'twins', '双子', 'bow twin dress f2c0d8 f08ab0 8ab0f0', [gain('multi', 1)])
add('boost', 'drummer', '鼓手', 'band drum tunic 3a2a2a c8472f f0e0b0', [
  { do: 'double', to: 'own', statuses: ['strength'], most: 4 },
  gain('strength', 1)
])
add('boost', 'beastmaster', '猛獣使い', 'fur whip bare d07a3a a8632f f0d8a0', [gain('berserk', 3)])
add('boost', 'falconer', '鷹匠', 'hunting falcon cloak 7a5a3a 6a7a5a c89a5a', [
  hit(5, { sure: true }),
  gain('truesight', 4)
])
add('boost', 'locksmith', '鍵師', 'beret key coat 9a7a4a 4a5a7a e0b84a', [gain('pierce', 4)])
add('boost', 'mime', '物真似師', 'jester none tunic f0f0f0 2a2a32 f0f0f0', [{ do: 'mimic' }])
cast('boost', 'clockmaker', '時計職人', 'tophat clock coat a8a8b0 6a4a2f e0b84a', [gain('stop', 3)])
add('boost', 'cook', '料理人', 'chef ladle apron 6a4a3a f4f4f0 e0574f', [
  heal(12),
  gain('strength', 1)
])
cast('boost', 'hero', '勇者', 'circlet greatsword cloak f0c050 3a6fd0 e0453f', [
  hit(6, { element: 'holy', blade: true, scale: per('ownBuffs', 3) })
])
cast('boost', 'gravekeeper', '墓守', 'straw lantern cloak 7a7a82 4a4a42 a89a6a', [
  pay(10),
  gain('desperation', 3)
])

// ---- Guards -------------------------------------------------------------------
add('guard', 'knight', '騎士', 'fullhelm shield armor 8a8a92 4a7ac8 e8e8f0', [
  hit(6),
  gain('guard', 3)
])
add('guard', 'shieldbearer', '盾兵', 'helm tower armor 7a5a3a 5a7a9a d0a84a', [gain('barrier', 14)])
cast('guard', 'healer', '治癒師', 'hood staff robe f0c8a0 f4f4f0 5fc08a', [heal(24)])
cast('guard', 'friar', '修道士', 'bald book robe 6a4a32 8a6238 e8d8b0', [
  gain('regen', 5),
  { do: 'cleanse' }
])
cast('guard', 'warder', '結界師', 'eboshi talisman kimono 1f1c28 e8e4f0 c8433f', [
  gain('ward', 4),
  gain('immunity', 1)
])
cast('guard', 'illusionist', '幻術師', 'tophat cards coat d0b0f0 4a2f7a f2a6d8', [gain('evade', 2)])
cast('guard', 'mirrorist', '鏡術師', 'circlet mirror dress d0d8f0 8a9ad0 f0f4ff', [
  gain('reflect', 2)
])
cast('guard', 'phoenix', '不死鳥使い', 'plume torch cloak f07a3a e0452f f7c84b', [
  gain('endure', 1),
  spell(6, 'fire')
])
add('guard', 'thornknight', '茨の騎士', 'thorn sword armor 6a2a4a 4a7a4a c84a7a', [
  gain('thorns', 5),
  hit(6)
])
cast('guard', 'dollmaker', '人形師', 'bow doll dress 2a2230 6a2f4a e8d0d8', [gain('link', 4)])
cast('guard', 'saint', '聖女', 'halo bell dress f7e6b0 f7f4ec f2c84b', [
  { do: 'cleanse' },
  heal(10)
])
add('guard', 'avenger', '復讐者', 'spiky greatsword coat c0c0c8 5a1f2f 2a2a32', [
  gain('rage', 3),
  hit(6)
])

// ---- Tricksters ----------------------------------------------------------------
cast('trick', 'hypnotist', '催眠術師', 'turban pendulum robe 4a3a5a 6a4fa0 e8c86a', [
  inflict('sleep', 3)
])
cast('trick', 'petrifier', '石化術師', 'snakes orb dress 5a9a6a 7a8a7a c8d0b0', [
  inflict('petrify', 3)
])
add('trick', 'acupuncturist', '針師', 'bun needle kimono 2a2430 8a4a5a e8dcc8', [
  hit(3),
  inflict('paralyze', 2)
])
add('trick', 'sandman', '砂使い', 'turban jar cloak a87a4a d8b46a 8a6a3a', [
  inflict('blind', 3),
  hit(5)
])
cast('trick', 'librarian', '司書', 'glasses book dress 6a4a3a 3a5a6a d8c8a0', [
  inflict('silence', 5),
  spell(5, 'bolt')
])
cast('trick', 'succubus', '夢魔', 'horned none dress e060a0 6a2f6a f08ac0', [inflict('charm', 1)])
add('trick', 'clown', '道化師', 'jester cards tunic e84a4a f2c84b 4a6fd0', [inflict('confuse', 1)])
cast('trick', 'witch', '魔女', 'wizard cauldron dress 7ac05a 2f2a3a 9ad04a', [
  inflict('frog', 1),
  inflict('poison', 2)
])
cast('trick', 'fairy', '妖精', 'antenna wand dress f7d86a 8ae0b0 f0f8ff', [inflict('mini', 3)])
cast('trick', 'contrarian', '天邪鬼', 'oni club kimono e8e8e8 c8372f 2a2a32', [{ do: 'flip' }])
add('trick', 'general', '将軍', 'crest katana armor 1f1c28 8b1e2f e0b84a', [
  inflict('fear', 4),
  hit(8)
])
cast('trick', 'exorcist', '祓魔師', 'eboshi talisman robe 3a3a4a f0f0f4 6a4fa0', [
  { do: 'pass' },
  heal(6)
])
add('trick', 'armorsmith', '鎧師', 'goggles hammer bare 8a5a3a 6a4a3a 9aa4b0', [
  inflict('sunder', 4)
])
cast('trick', 'gravitist', '重力使い', 'halo orb coat 4a4a8a 2a2f5a a08af0', [
  { do: 'delay', n: 3 },
  hit(5)
])
cast('trick', 'changeling', '取り替え子', 'ears mirror tunic f0e0a8 5a9a8a f2a6c8', [
  { do: 'swap' }
])

export const units: readonly Unit[] = list
export const unitById = new Map(units.map((unit) => [unit.id, unit]))
export function getUnit(id: string) {
  const unit = unitById.get(id)
  if (!unit) throw new Error(`Unknown unit: ${id}`)
  return unit
}
