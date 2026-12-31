import {
  type Attunement,
  type Condition,
  type Element,
  elementStatuses,
  type Op,
  type Scale,
  type Skill,
  type Target
} from './engine.ts'
import { type StatusId, statusKindNames } from './statuses.ts'

// Each ally has exactly one skill, and it never changes between stages,
// so whatever a player learns about someone stays true all the way to the last boss.
// Everyone with the role of `spell` attacks. Whoever only helps others to strike with an element has
// the role of what they bring: `boost` or `trick`.

export const roles = {
  blade: { name: '武器', color: '#ff7a59' },
  spell: { name: '属性', color: '#8f7bff' },
  venom: { name: '仕込み', color: '#7ed957' },
  boost: { name: statusKindNames.buff, color: '#ffc93c' },
  guard: { name: '守り', color: '#4cc3ff' },
  trick: { name: statusKindNames.debuff, color: '#ff6fb5' }
} as const
export type Role = keyof typeof roles

/** `look` is read by `readLook` in `unit-art.ts`. */
export type Unit = Skill & { id: string; name: string; role: Role; look: string }

type HitOptions = Omit<Extract<Op, { do: 'hit' }>, 'do' | 'power'>
export const hit = (power: number, options: HitOptions = {}): Op => ({
  do: 'hit',
  power,
  ...options
})
const spell = (power: number, element: Element | 'last' | 'weak', options: HitOptions = {}) =>
  hit(power, { element, ...options })
const per = (by: Scale['by'], add: number): Scale => ({ by, add })
export const gain = (status: StatusId, n: number): Op => ({ do: 'give', to: 'own', status, n })
export const inflict = (status: StatusId, n: number): Op => ({ do: 'give', to: 'foe', status, n })
/** The battle decides the element, so one ally suits a party of any. */
const attune = (kind: Attunement, n: number): Op => ({ do: 'attune', kind, n })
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
  list.push({ id, name, role, ops, magic, look })
}
const cast = (role: Role, id: string, name: string, look: string, ops: Op[]) =>
  add(role, id, name, look, ops, true)

// ---- Blades -----------------------------------------------------------------
add('blade', 'warrior', '戦士', 'short helm sword armor chestnut red steel 1', [hit(12)])
add('blade', 'swordsman', '剣士', 'ponytail band twin tunic indigo blue ivory 1', [
  hit(5, { times: 3 })
])
add('blade', 'monk', '武闘家', 'short band fists bare ink orange yellow 2', [hit(3, { times: 5 })])
add('blade', 'berserker', '狂戦士', 'long horned greataxe bare coral tan red 2', [pay(12), hit(28)])
add('blade', 'samurai', '侍', 'ponytail topknot katana kimono ink royal ivory 1', [
  when({ is: 'hpFull', on: 'foe' }, [hit(26)], [hit(9)])
])
add('blade', 'ninja', '忍者', 'short mask dagger tunic ink night red 1', [
  hit(3, { times: 2, scale: per('foeDebuffs', 2) })
])
add('blade', 'thief', '盗賊', 'spiky bandana dagger tunic blond green tan 2', [
  { do: 'steal' },
  hit(5)
])
add('blade', 'pirate', '海賊', 'long tricorn cutlass coat brown red ivory 2', [
  hit(6, { scale: per('ownBuffs', 4) })
])
add('blade', 'lancer', '槍使い', 'braid helm spear armor blond teal steel 0', [
  hit(11, { pierce: true })
])
add('blade', 'axeman', '斧使い', 'braid horned axe tunic orange moss tan 1', [
  hit(8),
  inflict('sunder', 2)
])
add('blade', 'archer', '弓使い', 'ponytail feather bow tunic blond green tan 0', [
  hit(10, { sure: true })
])
add('blade', 'hunter', '狩人', 'bob fur bow cloak brown tan moss 3', [hit(4), inflict('bleed', 5)])
add('blade', 'assassin', '暗殺者', 'long hood dagger cloak ink abyss wine 1', [
  when({ is: 'hpAtMost', on: 'foe', percent: 35 }, [hit(36)], [hit(8)])
])
add('blade', 'gladiator', '剣闘士', 'short crest sword bare chestnut red yellow 3', [
  hit(7, { scale: per('lost', 5) })
])
add('blade', 'dragoon', '竜騎士', 'long dragon lance armor sky blue sky 0', [
  hit(5, { scale: per('turn', 2) })
])
add('blade', 'shieldbreaker', '重戦士', 'short fullhelm shield armor ink wine iron 1', [
  hit(5, { scale: per('barrier', 2) })
])
add('blade', 'crusher', '鉄球使い', 'bald none flail bare ink night orange 4', [
  when(foeHas('freeze', 'petrify', 'sleep'), [hit(30)], [hit(10)])
])
add('blade', 'mercenary', '傭兵', 'spiky bandana greatsword armor chestnut wine iron 3', [
  hit(22),
  gain('weak', 2)
])
add('blade', 'wrestler', '力士', 'short topknot fists bare ink blue ivory 1', [
  hit(7),
  inflict('stun', 1)
])
add('blade', 'juggler', '投げ師', 'twintails cap boomerang tunic coral red yellow 0', [
  hit(2, { times: 6 })
])
add('blade', 'spellblade', '魔法剣士', 'bob band sword coat coral purple yellow 1', [
  hit(10, { element: 'fire', blade: true })
])
add('blade', 'duelist', '決闘者', 'long feather rapier coat cream rose ivory 0', [
  hit(7, { scale: per('combo', 4) })
])
add('blade', 'executioner', '処刑人', 'bald sack greataxe bare ink night wine 2', [
  { do: 'burst', status: 'bleed', power: 5 },
  hit(7)
])
add('blade', 'gunner', '銃士', 'ponytail cowboy gun coat chestnut tan blue 2', [
  hit(6, { times: 2, pierce: true, sure: true })
])

// ---- Spells -----------------------------------------------------------------
cast('trick', 'wizard', '魔法使い', 'long wizard staff robe snow purple yellow 1', [
  inflict('vulnerable', 3)
])
cast('spell', 'pyromancer', '炎術士', 'spiky none torch robe red orange yellow 1', [
  spell(12, 'fire'),
  inflict('burn', 3)
])
cast('spell', 'cryomancer', '氷術士', 'long tiara staff dress sky blue sky 0', [
  spell(8, 'ice'),
  inflict('freeze', 1)
])
cast('spell', 'stormcaller', '雷術士', 'spiky none staff robe yellow royal yellow 2', [
  spell(16, 'bolt')
])
cast('trick', 'hydromancer', '水術士', 'long veil orb dress sky blue mint 1', [
  heal(6),
  inflict('wet', 4)
])
add('trick', 'oilman', '油売り', 'short cloth jar apron ink tan brown 3', [inflict('oil', 1)])
cast('spell', 'windcaller', '風使い', 'twintails feather fan cloak mint green ivory 0', [
  { do: 'dispel' },
  hit(4, { times: 2 })
])
cast('boost', 'sage', '賢者', 'long beard book robe snow teal cream 1', [gain('arcana', 3)])
cast('spell', 'paladin', '聖騎士', 'long helm sword armor blond ivory yellow 0', [
  hit(8, { element: 'holy', blade: true }),
  heal(8)
])
cast('spell', 'bishop', '司教', 'short mitre staff robe snow ivory red 2', [
  spell(12, 'holy'),
  gain('immunity', 1)
])
cast('spell', 'warlock', '闇術士', 'long hood orb robe lilac abyss purple 0', [
  pay(8),
  spell(24, 'dark')
])
cast('trick', 'necromancer', '死霊術師', 'long skull staff robe snow moss lime 0', [
  inflict('undead', 4)
])
cast('spell', 'summoner', '召喚士', 'long antlers book dress mint teal yellow 1', [
  spell(6, 'dark', { scale: per('left', 1) })
])
cast('trick', 'spiritist', '精霊使い', 'twintails flower orb dress pink green ivory 0', [
  inflict('expose', 3)
])
cast('spell', 'elementalist', '元素術師', 'buns halo orb robe lilac red sky 1', [
  spell(5, 'fire'),
  spell(5, 'ice'),
  spell(5, 'bolt')
])
add('boost', 'flamesmith', '炎の鍛冶師', 'short goggles hammer apron coral brown orange 2', [
  gain('fireblade', 4),
  gain('strength', 1)
])
add('boost', 'frostsmith', '氷の鍛冶師', 'bob goggles hammer apron sky indigo sky 0', [
  gain('iceblade', 4),
  gain('strength', 1)
])
add('boost', 'thundersmith', '雷の鍛冶師', 'spiky goggles hammer apron yellow purple yellow 1', [
  gain('boltblade', 4),
  gain('strength', 1)
])
cast('spell', 'electrician', '電気技師', 'short cap wrench coat ink yellow blue 3', [
  spell(4, 'bolt'),
  inflict('shock', 3)
])
cast('spell', 'vampire', '吸血鬼', 'short fangs goblet cloak ink abyss wine 0', [
  spell(8, 'dark'),
  gain('drain', 3)
])

// ---- Set-ups that pay off later ------------------------------------------------
add('venom', 'poisoner', '毒使い', 'bob hood flask cloak moss moss lime 1', [inflict('poison', 8)])
add('venom', 'snaker', '蛇使い', 'short turban snake robe ink orange teal 4', [inflict('venom', 3)])
add('venom', 'pharmacist', '薬師', 'braid cloth flask apron chestnut green rose 1', [
  { do: 'double', to: 'foe', statuses: ['poison', 'venom', 'bleed'], most: 12 }
])
add('venom', 'bomber', '爆弾魔', 'spiky goggles bomb coat red night orange 1', [inflict('bomb', 4)])
cast('venom', 'chronoburner', '早送り師', 'twintails cap clock coat pink purple yellow 0', [
  { do: 'forward', n: 2 }
])
add('venom', 'plaguedoctor', '疫病医', 'short beak none cloak ink night iron 1', [
  inflict('plague', 4)
])
add('venom', 'gardener', '植物使い', 'bob sprout ladle apron green moss tan 2', [
  inflict('leech', 5)
])
add('venom', 'beekeeper', '蜂使い', 'bob net lantern tunic blond yellow ink 1', [
  inflict('poison', 3),
  inflict('bleed', 3)
])
add('venom', 'torturer', '拷問官', 'bald sack whip bare ink wine iron 2', [extend('foe', 2)])
add('venom', 'toxicologist', '毒塗り師', 'ponytail mask needle tunic purple purple lime 0', [
  gain('toxic', 3)
])
add('venom', 'gasman', 'ガス師', 'short gasmask flask coat ink moss lime 2', [
  { do: 'burst', status: 'poison', power: 4 }
])
cast('venom', 'reaper', '死神', 'long hood scythe cloak snow ink iron 0', [inflict('doom', 5)])

// ---- Boosters -----------------------------------------------------------------
cast('boost', 'priest', '僧侶', 'bob mitre staff robe blond ivory blue 0', [gain('might', 3)])
add('boost', 'bard', '吟遊詩人', 'bob feather lute tunic chestnut teal yellow 1', [
  extend('own', 2)
])
add('boost', 'dancer', '踊り子', 'long veil fan dress coral rose yellow 3', [gain('haste', 1)])
add('boost', 'strategist', '軍師', 'long mandarin feathers robe ink teal ivory 0', [
  gain('strength', 3)
])
add('boost', 'bannerman', '旗手', 'ponytail crest flag armor chestnut red yellow 1', [
  gain('momentum', 5)
])
add('boost', 'mentor', '老師', 'bald beard cane kimono snow tan ivory 2', [gain('charge', 1)])
cast('boost', 'fortuneteller', '占い師', 'long veil orb robe indigo purple yellow 3', [
  gain('crit', 1)
])
add('boost', 'twins', '双子', 'twintails bow twin dress pink rose sky 0', [gain('multi', 1)])
add('boost', 'drummer', '鼓手', 'buns band drum tunic ink red ivory 2', [
  { do: 'double', to: 'own', statuses: ['strength'], most: 6 }
])
add('boost', 'beastmaster', '猛獣使い', 'spiky fur whip bare orange tan yellow 3', [
  gain('berserk', 3)
])
add('boost', 'falconer', '鷹匠', 'short hunting falcon cloak brown moss orange 2', [
  hit(5, { sure: true }),
  gain('truesight', 4)
])
add('boost', 'locksmith', '鍵師', 'short beret key coat blond royal ivory 1', [gain('pierce', 4)])
add('boost', 'mime', '物真似師', 'short jester none tunic snow ink ivory 0', [{ do: 'mimic' }])
cast('boost', 'clockmaker', '時計職人', 'short tophat clock coat iron tan yellow 1', [
  gain('stop', 3)
])
add('boost', 'cook', '料理人', 'short chef ladle apron brown ivory red 1', [
  heal(12),
  gain('strength', 1)
])
cast('spell', 'hero', '勇者', 'spiky circlet greatsword cloak blond red blue 0', [
  hit(6, { element: 'holy', blade: true, scale: per('ownBuffs', 3) })
])
cast('boost', 'gravekeeper', '墓守', 'long straw lantern cloak iron night sand 1', [
  pay(10),
  gain('desperation', 3)
])

// ---- Guards -------------------------------------------------------------------
add('guard', 'knight', '騎士', 'short fullhelm shield armor ink blue steel 1', [
  hit(6),
  gain('guard', 3)
])
add('guard', 'shieldbearer', '盾兵', 'short helm tower armor brown blue iron 2', [
  gain('barrier', 14)
])
cast('guard', 'healer', '治癒師', 'long hood staff robe coral ivory green 0', [heal(24)])
cast('guard', 'friar', '修道士', 'short none book robe brown tan sand 2', [
  gain('regen', 5),
  { do: 'cleanse' }
])
cast('guard', 'warder', '結界師', 'long eboshi talisman kimono ink ivory red 0', [
  gain('ward', 4),
  gain('immunity', 1)
])
cast('guard', 'illusionist', '幻術師', 'bob tophat cards coat lilac abyss pink 0', [
  gain('evade', 2)
])
cast('guard', 'mirrorist', '鏡術師', 'long circlet mirror dress snow lilac ivory 0', [
  gain('reflect', 2)
])
cast('guard', 'phoenix', '不死鳥使い', 'ponytail plume torch cloak orange red yellow 2', [
  gain('endure', 1),
  spell(6, 'fire')
])
add('guard', 'thornknight', '茨の騎士', 'long thorn sword armor wine moss rose 0', [
  gain('thorns', 5),
  hit(6)
])
cast('guard', 'dollmaker', '人形師', 'buns bow doll dress ink wine pink 0', [gain('link', 4)])
cast('guard', 'saint', '聖女', 'long halo bell dress cream ivory yellow 0', [
  { do: 'cleanse' },
  heal(10)
])
add('guard', 'avenger', '復讐者', 'spiky none greatsword coat snow wine night 1', [
  gain('rage', 3),
  hit(6)
])

// ---- Tricksters ----------------------------------------------------------------
cast('trick', 'hypnotist', '催眠術師', 'short turban pendulum robe ink purple yellow 3', [
  inflict('sleep', 3)
])
cast('trick', 'petrifier', '石化術師', 'long snakes orb dress green moss sand 1', [
  inflict('petrify', 3)
])
add('trick', 'acupuncturist', '針師', 'short pin needle kimono ink wine ivory 0', [
  hit(3),
  inflict('paralyze', 2)
])
add('trick', 'sandman', '砂使い', 'short turban jar cloak brown sand tan 4', [
  inflict('blind', 3),
  hit(5)
])
cast('trick', 'librarian', '司書', 'braid glasses book dress brown indigo sand 0', [
  inflict('silence', 5),
  spell(5, 'bolt')
])
cast('trick', 'succubus', '夢魔', 'long devil none dress rose abyss wine 0', [inflict('charm', 1)])
add('trick', 'clown', '道化師', 'spiky jester cards tunic red yellow blue 0', [
  inflict('confuse', 1)
])
cast('trick', 'witch', '魔女', 'long wizard cauldron dress green abyss lime 0', [
  inflict('frog', 1),
  inflict('poison', 2)
])
cast('trick', 'fairy', '妖精', 'buns wings wand dress yellow mint sky 0', [inflict('mini', 3)])
cast('trick', 'contrarian', '天邪鬼', 'spiky oni club kimono snow red ink 1', [{ do: 'flip' }])
add('trick', 'general', '将軍', 'ponytail helmGold katana armor ink wine yellow 1', [
  inflict('fear', 4),
  hit(8)
])
cast('trick', 'exorcist', '祓魔師', 'short eboshi talisman robe ink ivory purple 1', [
  { do: 'pass' },
  heal(6)
])
add('trick', 'armorsmith', '鎧師', 'bald goggles hammer bare brown tan steel 4', [
  inflict('sunder', 4)
])
cast('trick', 'gravitist', '重力使い', 'bob halo orb coat indigo abyss lilac 1', [
  { do: 'delay', n: 3 },
  hit(5)
])
cast('trick', 'changeling', '取り替え子', 'bob ears mirror tunic cream teal pink 0', [
  { do: 'swap' }
])

// ---- The second hundred: weapon techniques ---------------------------------------
add('blade', 'vanguard', '先陣武者', 'short crest spear armor ink green steel 3', [
  when({ is: 'hpFull', on: 'own' }, [hit(21)], [hit(7)])
])
add('blade', 'ronin', '浪人', 'long straw katana kimono iron night sand 2', [
  when({ is: 'hpAtMost', on: 'own', percent: 25 }, [hit(32)], [hit(9)])
])
add('blade', 'pikeman', '長槍兵', 'short fullhelm spear armor brown orange steel 2', [
  pay(5),
  hit(7, { times: 2, pierce: true })
])
add('blade', 'brawler', '拳闘士', 'spiky none fists bare coral blue red 4', [
  hit(4, { times: 4 }),
  gain('sunder', 2)
])
add('blade', 'acrobat', '軽業師', 'buns jester twin tunic mint purple orange 1', [
  hit(3, { times: 3, scale: per('combo', 1) })
])
add('blade', 'musketeer', '鉄砲足軽', 'short straw gun armor ink red iron 2', [
  hit(16, { sure: true }),
  gain('blind', 1)
])
add('blade', 'falconknight', '鷹騎士', 'braid plume falcon armor cream royal steel 1', [
  hit(5, { times: 2, sure: true }),
  gain('evade', 1)
])
add('blade', 'reaver', '追いはぎ', 'bald mask axe cloak ink moss wine 2', [
  when(foeHas('bleed', 'poison'), [hit(25)], [hit(8)])
])
add('blade', 'harpooner', '銛打ち', 'ponytail bandana spear bare sky teal ivory 4', [
  when(foeHas('wet'), [hit(24)], [hit(10)])
])
add('blade', 'cavalry', '騎兵', 'short helmGold lance armor blond blue ivory 2', [
  hit(8, { scale: per('left', 1) })
])
add('blade', 'bodyguard', '用心棒', 'long band club kimono brown wine sand 3', [
  hit(10),
  gain('barrier', 7)
])
add('blade', 'matador', '闘牛士', 'buns none rapier cloak ink red yellow 2', [
  when({ is: 'has', on: 'own', any: ['evade', 'parry'] }, [hit(20)], [hit(8)])
])
add('blade', 'shogun', '大名', 'short eboshi katana kimono snow purple yellow 1', [
  hit(10),
  gain('might', 1)
])
add('blade', 'raider', '山賊', 'spiky fur cutlass bare brown moss orange 3', [
  hit(5, { times: 2 }),
  inflict('bleed', 4)
])
add('blade', 'woodsman', '薪割り', 'ponytail cloth axe tunic chestnut blue tan 2', [
  when(foeHas('sunder'), [hit(24)], [hit(9)])
])
add('blade', 'marauder', '破戒僧', 'bald band spear robe ink wine night 2', [
  { do: 'dispel' },
  hit(9, { pierce: true })
])
add('blade', 'bandmaster', '楽隊長', 'bob plume drum coat blond blue yellow 3', [
  hit(8),
  gain('strength', 2)
])
add('blade', 'trickshot', '曲射手', 'twintails cowboy bow tunic chestnut wine orange 2', [
  hit(2, { times: 5, sure: true })
])
add('blade', 'blackknight', '黒騎士', 'long devil greatsword armor snow abyss iron 0', [
  pay(8),
  hit(15, { element: 'dark', blade: true })
])
add('blade', 'valkyrie', '戦乙女', 'long wings lance armor blond blue ivory 1', [
  hit(6, { element: 'holy', blade: true, times: 2 })
])

// ---- Elemental attacks ----------------------------------------------------------
add('spell', 'firebreather', '火吹き師', 'bald turban torch bare ink red yellow 4', [
  spell(4, 'fire', { times: 3 })
])
cast('spell', 'blizzard', '雪女', 'long none fan kimono sky ivory sky 0', [
  spell(3, 'ice', { times: 4 })
])
cast('spell', 'thunderbird', '雷鳥使い', 'spiky wings falcon coat blond night yellow 3', [
  spell(5, 'bolt', { times: 3 })
])
cast('spell', 'seraph', '熾天使', 'braid wings bell robe snow ivory yellow 0', [
  spell(4, 'holy', { times: 3 })
])
cast('spell', 'batkeeper', '蝙蝠使い', 'twintails fangs whip dress lilac night purple 0', [
  spell(3, 'dark', { times: 4 })
])
cast('spell', 'salamander', '火竜使い', 'buns dragon orb robe orange red yellow 2', [
  when(foeHas('burn'), [spell(22, 'fire')], [spell(9, 'fire')])
])
add('spell', 'skater', '氷上剣士', 'ponytail tiara rapier dress cream royal sky 0', [
  hit(13, { element: 'ice', blade: true }),
  inflict('wet', 2)
])
add('spell', 'tempest', '雷剣士', 'spiky circlet twin armor ink yellow blue 1', [
  hit(5, { element: 'bolt', blade: true, times: 2 }),
  inflict('shock', 1)
])
cast('spell', 'sunpriest', '日輪の巫女', 'long halo talisman kimono ink red ivory 1', [
  { do: 'cleanse' },
  spell(9, 'holy')
])
cast('spell', 'oracle', '託宣者', 'short veil book robe lilac night rose 3', [
  spell(7, 'dark', { scale: per('foeDebuffs', 3) })
])
cast('spell', 'comet', '隕石術師', 'spiky wizard orb cloak orange wine orange 2', [
  spell(6, 'fire', { scale: per('turn', 1) })
])
cast('spell', 'lamplighter', '点灯夫', 'short cap lantern coat chestnut royal yellow 2', [
  spell(8, 'holy', { scale: per('combo', 4) })
])
cast('spell', 'polaris', '星詠み', 'bob circlet wand cloak indigo blue sky 0', [
  spell(9, 'ice', { pierce: true }),
  gain('evade', 1)
])
cast('spell', 'eel', '電気鰻使い', 'short net snake tunic ink teal yellow 3', [
  spell(10, 'bolt'),
  inflict('wet', 3)
])

// ---- Enchantments ---------------------------------------------------------------
cast('boost', 'chaplain', '従軍司祭', 'short mitre sword robe brown blue ivory 2', [
  heal(6),
  gain('holyblade', 4)
])
cast('spell', 'shade', '影法師', 'long mask katana kimono lilac night purple 0', [
  spell(5, 'dark'),
  gain('darkblade', 4)
])
add('spell', 'firekeeper', '火守り', 'braid hood torch cloak brown wine orange 3', [
  spell(5, 'fire'),
  gain('ember', 5)
])
add('spell', 'icecarver', '氷彫師', 'bob fur hammer apron snow blue sky 1', [
  spell(5, 'ice'),
  gain('sleet', 5)
])
add('spell', 'galvanist', '発電技師', 'buns goggles wrench apron indigo yellow orange 4', [
  spell(5, 'bolt'),
  gain('spark', 5)
])
cast('spell', 'lightkeeper', '灯台守', 'short beard lantern coat snow red yellow 3', [
  spell(5, 'holy'),
  gain('radiance', 5)
])
cast('spell', 'stargazer', '星見師', 'braid wizard book robe mint night sky 1', [
  spell(5, 'dark'),
  gain('abyss', 5)
])

// ---- Setting up attacks ---------------------------------------------------------
add('boost', 'captain', '隊長', 'short helmGold flag armor brown blue yellow 2', [gain('vigor', 3)])
add('boost', 'ranger', '追跡者', 'long hunting bow cloak ink green sand 3', [gain('hunt', 3)])
add('boost', 'maestro', '指揮者', 'spiky glasses wand coat snow night ivory 2', [
  gain('cadence', 4)
])
add('boost', 'monarch', '女王', 'long crown staff dress blond wine yellow 3', [gain('ambition', 4)])
add('boost', 'outlaw', '無法者', 'short cowboy dagger cloak red night orange 2', [
  gain('vendetta', 4)
])
add('boost', 'herald', '先触れ', 'ponytail feather flag tunic cream orange teal 1', [
  gain('opening', 3)
])
add('boost', 'sniper', '狙撃手', 'short goggles gun cloak ink moss tan 2', [gain('precision', 3)])
add('boost', 'piper', '笛吹き', 'braid beret flute tunic chestnut rose yellow 1', [
  gain('barrage', 4)
])
cast('boost', 'echoist', '山彦使い', 'twintails ears bell kimono mint green yellow 0', [
  gain('echo', 1)
])
add('boost', 'miner', '鉱夫', 'short helm pickaxe bare chestnut orange iron 4', [gain('shred', 3)])
add('boost', 'fletcher', '矢師', 'buns pin bow apron red moss sand 2', [gain('serration', 3)])
add('boost', 'mason', '石工', 'bald cloth hammer tunic ink iron sky 2', [gain('bolster', 3)])
add('boost', 'coach', '拳法師範', 'long beard fists kimono snow red night 2', [gain('fervor', 3)])
add('boost', 'yogi', '行者', 'bald topknot cane robe ink orange red 4', [gain('focus', 2)])

// ---- Defences and recovery ------------------------------------------------------
add('guard', 'smith', '鍛冶屋', 'short band hammer apron ink wine iron 3', [gain('armor', 5)])
add('guard', 'fencer', '剣術家', 'ponytail mask rapier coat blond blue steel 1', [
  hit(10),
  gain('parry', 1)
])
cast('guard', 'weaver', '機織り', 'braid flower needle kimono ink rose sky 1', [
  gain('veil', 1),
  gain('barrier', 6)
])
cast('guard', 'hermit', '隠者', 'short beard staff cloak iron moss sand 3', [
  gain('shelter', 5),
  heal(8)
])
add('guard', 'sentinel', '衛兵', 'short crest tower armor chestnut teal steel 2', [
  gain('counter', 6),
  gain('armor', 2)
])
cast('guard', 'nun', '修道女', 'long veil goblet robe snow night ivory 0', [
  gain('grace', 4),
  heal(5)
])
add('guard', 'herbalist', '薬草師', 'buns sprout flask tunic blond green mint 2', [
  gain('mending', 4)
])
add('guard', 'architect', '築城師', 'short mandarin tower robe iron purple sand 1', [
  gain('rampart', 5)
])
add('guard', 'brewer', '醸造家', 'ponytail cloth jar apron orange green wine 3', [
  gain('spring', 2)
])
add('guard', 'medic', '衛生兵', 'bob helm flask coat brown ivory red 2', [
  gain('antidote', 4),
  heal(12)
])

// ---- Weak spots and traps -------------------------------------------------------
cast('trick', 'snowmaker', '雪降らし', 'short fur wand coat sky teal snow 1', [
  inflict('frostbite', 1)
])
cast('trick', 'astronomer', '天文学者', 'long glasses pendulum robe iron royal yellow 1', [
  inflict('eclipse', 1)
])
add('trick', 'judge', '裁判官', 'bob none hammer robe snow night purple 3', [
  inflict('judgment', 1)
])
add('trick', 'tinker', '鋳掛け屋', 'ponytail goggles cauldron apron blue orange yellow 2', [
  inflict('conductor', 1)
])
add('trick', 'potter', '陶芸家', 'short band jar apron iron green blue 2', [inflict('brittle', 1)])
add('trick', 'stonecutter', '石切り', 'spiky bandana pickaxe tunic chestnut teal iron 3', [
  inflict('fracture', 3)
])
add('trick', 'scout', '斥候', 'short hunting dagger tunic mint teal orange 1', [
  hit(6),
  inflict('mark', 1)
])
add('venom', 'sapper', '工兵', 'short helm bomb coat brown moss iron 2', [inflict('mine', 1)])
add('venom', 'trapper', '罠師', 'long hunting key cloak blond tan orange 2', [inflict('trap', 1)])
add('venom', 'woodcutter', '木こり', 'short beard axe tunic brown red moss 2', [
  hit(8),
  inflict('kindling', 4)
])
add('venom', 'glazier', 'ガラス職人', 'twintails goggles mirror apron coral purple sky 0', [
  inflict('shatter', 4)
])
cast('venom', 'magnetist', '磁力使い', 'spiky cap orb coat red blue red 2', [inflict('static', 4)])

// ---- Hindering the enemy --------------------------------------------------------
add('trick', 'bailiff', '執行官', 'short hood flail armor iron purple iron 3', [
  hit(7),
  inflict('attrition', 7)
])
cast('trick', 'mistweaver', '霧使い', 'long tiara fan dress lilac sky ivory 2', [
  inflict('haze', 4),
  inflict('wet', 4)
])
add('venom', 'rebel', '反逆者', 'spiky mask flag coat red wine ink 2', [inflict('backfire', 4)])
add('trick', 'bandit', '野盗', 'short bandana whip cloak brown orange night 3', [
  hit(8),
  inflict('disarm', 1)
])
cast('trick', 'scribe', '書記官', 'short beret book robe chestnut blue sand 1', [
  hit(8),
  inflict('seal', 1)
])
add('trick', 'alchemist', '錬金術師', 'long glasses flask coat blond wine lime 1', [
  inflict('rust', 4),
  inflict('sunder', 2)
])
add('venom', 'mycologist', '菌類学者', 'bob straw book apron coral orange ivory 2', [
  inflict('rot', 5)
])
add('venom', 'ratcatcher', '鼠捕り', 'spiky ears flute tunic iron wine sand 2', [
  inflict('infection', 3)
])
cast('venom', 'inquisitor', '審問官', 'long mitre scythe robe snow wine night 0', [
  inflict('blight', 4)
])
cast('venom', 'yeti', '雪男', 'spiky fur club bare snow sky ivory 3', [inflict('chill', 4)])
add('venom', 'lender', '金貸し', 'bald glasses book coat iron teal yellow 2', [inflict('debt', 8)])
cast('venom', 'hexer', '呪術師', 'long skull doll cloak ink purple wine 3', [inflict('curse', 5)])
add('venom', 'coroner', '検視官', 'braid beak needle coat snow royal ivory 1', [
  inflict('peril', 3)
])
add('venom', 'nightwatch', '夜警', 'short fullhelm lantern armor ink night steel 2', [
  inflict('insomnia', 5),
  inflict('blind', 2)
])
add('venom', 'desertguide', '砂漠案内人', 'long turban flask cloak blond sand lime 4', [
  inflict('thirst', 5),
  inflict('poison', 4)
])
cast('venom', 'bogwitch', '沼の魔女', 'braid hood snake dress lilac moss purple 0', [
  inflict('mire', 5),
  inflict('venom', 2)
])
add('trick', 'bellringer', '鐘つき', 'bald none bell robe ink indigo sand 2', [
  inflict('countdown', 2)
])

// ---- Other ways to use a status -------------------------------------------------
add('venom', 'butcher', '肉屋', 'short chef axe apron ink red ivory 3', [
  { do: 'burst', status: 'venom', power: 5 }
])
add('guard', 'tailor', '仕立て屋', 'bob beret needle dress lilac indigo pink 1', [
  { do: 'double', to: 'own', statuses: ['barrier', 'armor'], most: 10 }
])
add('venom', 'distiller', '蒸留師', 'short goggles flask apron blond tan lime 2', [
  inflict('poison', 4),
  { do: 'forward', n: 1 }
])
add('guard', 'surgeon', '外科医', 'buns mask needle coat brown ivory teal 2', [
  when({ is: 'hpAtMost', on: 'own', percent: 50 }, [heal(30)], [heal(10)])
])
add('boost', 'courier', '飛脚', 'short band talisman tunic ink blue ivory 2', [
  { do: 'delay', n: 1 },
  extend('own', 1)
])
add('trick', 'smuggler', '密輸商', 'long tricorn key coat chestnut night yellow 3', [
  { do: 'steal' },
  { do: 'pass' }
])

// ---- Any element ----------------------------------------------------------------
// A party of one element has only a fifth of the spells to choose from. These fit every one of
// them, and those who count or change elements give a mixed party a reason of its own.
cast('spell', 'mandalist', '曼荼羅師', 'bald none talisman kimono ink orange purple 3', [
  spell(3, 'fire'),
  spell(3, 'ice'),
  spell(3, 'bolt'),
  spell(3, 'holy'),
  spell(3, 'dark')
])
cast('spell', 'prismatist', '虹術士', 'twintails halo wand robe pink ivory sky 0', [
  hit(6, { scale: per('elements', 6) })
])
add('spell', 'spellarcher', '魔弓士', 'braid hood bow coat snow royal lilac 1', [
  spell(2, 'last', { times: 6 })
])
add('spell', 'runeblade', '魔装剣士', 'long circlet katana armor iron purple night 1', [
  spell(10, 'last', { blade: true })
])
cast('boost', 'resonator', '共鳴術師', 'bob ears pendulum robe teal mint ivory 1', [
  gain('resonance', 4)
])
add('boost', 'painter', '絵師', 'spiky beret wand apron chestnut rose sky 1', [gain('prism', 4)])
add('trick', 'engraver', '刻印師', 'ponytail glasses needle apron ink royal tan 2', [
  attune('weakness', 1)
])
cast('boost', 'enchanter', '付与術師', 'long pin book dress blond royal yellow 0', [
  attune('blade', 4),
  gain('strength', 1)
])
cast('spell', 'tuner', '調律師', 'short glasses lute coat snow teal sand 1', [spell(12, 'weak')])

// ---- More ways to strike with one element ---------------------------------------
add('spell', 'pyrotechnist', '花火師', 'short band bomb kimono ink night orange 2', [
  spell(1, 'fire', { times: 7 })
])
cast('spell', 'lavamancer', '溶岩術師', 'bald horned staff robe ink abyss orange 4', [
  spell(24, 'fire'),
  gain('burn', 2)
])
cast('spell', 'detonator', '爆炎術師', 'spiky goggles orb robe orange wine yellow 2', [
  spell(6, 'fire', { scale: per('burn', 4) })
])
add('spell', 'firewalker', '火渡り僧', 'bald band torch robe ink orange ivory 3', [
  when(
    { is: 'hpAtMost', on: 'own', percent: 50 },
    [spell(7, 'fire', { times: 4 })],
    [spell(9, 'fire')]
  )
])
add('spell', 'icebreaker', '砕氷兵', 'spiky fur pickaxe coat snow blue ivory 1', [
  when(foeHas('freeze', 'petrify'), [spell(26, 'ice')], [spell(9, 'ice')])
])
add('spell', 'icewarden', '氷壁の番人', 'long fur tower armor sky sky steel 0', [
  spell(10, 'ice'),
  gain('barrier', 7)
])
cast('spell', 'coldwind', '木枯らし使い', 'bob hood fan cloak sky ivory blue 0', [
  when(foeHas('wet'), [spell(6, 'ice', { times: 4 })], [spell(9, 'ice')])
])
cast('spell', 'glacialist', '氷河術師', 'long beard staff robe snow blue sky 1', [
  spell(24, 'ice'),
  gain('stun', 1)
])
add('spell', 'frostknight', '氷の騎士', 'short fullhelm greatsword armor snow sky indigo 0', [
  hit(8, { element: 'ice', blade: true }),
  gain('ward', 3)
])
add('spell', 'boltlancer', '迅雷兵', 'spiky crest lance armor yellow royal yellow 2', [
  when(
    { is: 'hpFull', on: 'foe' },
    [hit(23, { element: 'bolt', blade: true })],
    [hit(8, { element: 'bolt', blade: true })]
  )
])
cast('spell', 'discharger', '放電術師', 'buns goggles staff coat yellow night yellow 1', [
  spell(5, 'bolt', { scale: per('shock', 7) })
])
cast('spell', 'raijin', '雷獣使い', 'spiky horned drum bare yellow purple yellow 4', [
  spell(7, 'bolt'),
  inflict('stun', 1)
])
cast('spell', 'chainlighter', '稲妻術師', 'ponytail wizard wand robe yellow blue yellow 0', [
  when(foeHas('wet'), [spell(5, 'bolt', { times: 4 })], [spell(9, 'bolt')])
])
add('spell', 'crusader', '十字騎士', 'short helm greatsword armor blond red ivory 1', [
  when(
    { is: 'hpFull', on: 'own' },
    [hit(19, { element: 'holy', blade: true })],
    [hit(8, { element: 'holy', blade: true })]
  )
])
cast('spell', 'purifier', '破邪僧', 'bald eboshi talisman robe ink ivory yellow 2', [
  { do: 'dispel' },
  spell(9, 'holy')
])
cast('spell', 'requiem', '鎮魂歌手', 'long veil none dress lilac ivory night 0', [
  inflict('undead', 2),
  spell(7, 'holy')
])
cast('spell', 'choirmaster', '聖歌隊長', 'bob mitre book robe chestnut royal ivory 1', [
  spell(7, 'holy'),
  gain('arcana', 2)
])
cast('spell', 'soulreaper', '魂狩り', 'long skull scythe robe lilac abyss rose 0', [
  when({ is: 'hpAtMost', on: 'foe', percent: 35 }, [spell(32, 'dark')], [spell(8, 'dark')])
])
cast('spell', 'nightmare', '悪夢使い', 'twintails devil pendulum dress night purple wine 0', [
  spell(8, 'dark'),
  extend('foe', 1)
])
cast('spell', 'offering', '生贄の巫女', 'long none dagger kimono ink ivory wine 0', [
  spell(24, 'dark'),
  gain('vulnerable', 2)
])
add('spell', 'shadowstitcher', '影縫い', 'ponytail mask needle kimono night abyss purple 1', [
  hit(4, { element: 'dark', blade: true, times: 2 }),
  inflict('blind', 2)
])

// ---- Ten more for each element ----------------------------------------------------
// Each one does what nobody of the same element did before. One of every ten waits for whoever came
// before to have used the element too, so there is something to gain from a party of just one.
const follows = (element: Element): Condition => ({ is: 'follows', element })

add('spell', 'wisp', '鬼火使い', 'long horned lantern kimono snow red orange 0', [
  when(follows('fire'), [spell(6, 'fire', { times: 3 })], [spell(8, 'fire')])
])
add('spell', 'firebottler', '火炎瓶使い', 'short mask flask coat ink wine orange 1', [
  inflict('oil', 1),
  spell(5, 'fire')
])
add('spell', 'fieldburner', '焼き畑農家', 'short straw torch tunic brown moss orange 3', [
  inflict('kindling', 2),
  spell(5, 'fire')
])
add('spell', 'flamearcher', '火矢兵', 'ponytail band bow armor red wine orange 1', [
  hit(6, { element: 'fire', blade: true, times: 2, sure: true })
])
add('spell', 'firefist', '烈火の拳士', 'ponytail band fists kimono orange red yellow 3', [
  pay(10),
  hit(4, { element: 'fire', blade: true, times: 4 })
])
add('spell', 'bellowsman', 'ふいご師', 'bald band fan apron ink brown orange 3', [
  { do: 'double', to: 'foe', statuses: ['burn'], most: 6 },
  spell(8, 'fire')
])
cast('spell', 'mirager', '陽炎使い', 'long veil fan dress orange sand rose 3', [
  spell(8, 'fire'),
  inflict('haze', 2)
])
add('spell', 'bathkeeper', '湯守', 'bob cloth ladle kimono brown red ivory 1', [
  spell(7, 'fire'),
  gain('regen', 3)
])
add('spell', 'torchdancer', '炎の踊り子', 'twintails veil torch dress red orange yellow 3', [
  spell(3, 'fire', { times: 2 }),
  gain('fervor', 2)
])
add('spell', 'blaster', '発破師', 'buns band jar tunic chestnut iron orange 1', [
  spell(5, 'fire'),
  inflict('bomb', 6)
])

add('spell', 'igloobuilder', 'かまくら職人', 'buns fur ladle kimono chestnut red snow 1', [
  when(follows('ice'), [gain('barrier', 12)]),
  spell(8, 'ice')
])
cast('spell', 'icefloater', '流氷使い', 'short tricorn staff coat sky ivory blue 1', [
  gain('barrier', 5),
  spell(5, 'ice', { scale: per('barrier', 1) })
])
cast('spell', 'icicler', '氷柱使い', 'ponytail crest spear robe snow sky blue 0', [
  spell(3, 'ice', { times: 3, pierce: true })
])
cast('spell', 'chiller', '冷気使い', 'long wizard wand cloak snow teal ivory 0', [
  spell(8, 'ice'),
  inflict('chill', 3)
])
add('spell', 'wintergeneral', '冬将軍', 'long helmGold greatsword armor snow blue ivory 1', [
  hit(6, { element: 'ice', blade: true }),
  inflict('weak', 2)
])
cast('spell', 'icekeeper', '氷室守', 'short straw key kimono iron blue ivory 2', [
  spell(7, 'ice'),
  gain('stop', 1)
])
add('spell', 'beartamer', '白熊使い', 'short ears club coat snow ivory blue 2', [
  hit(10, { element: 'ice', blade: true }),
  gain('armor', 2)
])
add('spell', 'iceshaver', 'かき氷屋', 'bob band goblet apron coral sky red 1', [
  spell(2, 'ice', { times: 3 }),
  heal(6)
])
cast('spell', 'rimemaiden', '樹氷の巫女', 'long tiara bell kimono sky ivory teal 0', [
  spell(5, 'ice'),
  inflict('shatter', 2)
])
add('spell', 'snowhunter', '雪原の射手', 'bob hunting gun cloak snow ivory teal 0', [
  spell(8, 'ice'),
  gain('precision', 2)
])

cast('spell', 'stormherd', '嵐呼び', 'long beard staff cloak purple night yellow 1', [
  when(follows('bolt'), [spell(5, 'bolt', { times: 4 })], [spell(8, 'bolt')])
])
add('spell', 'railgunner', '電磁砲兵', 'short fullhelm gun armor ink royal yellow 2', [
  spell(22, 'bolt', { pierce: true }),
  gain('backfire', 2)
])
cast('spell', 'staticker', '静電気使い', 'spiky glasses orb dress blond yellow purple 0', [
  inflict('static', 2),
  spell(5, 'bolt')
])
add('spell', 'telegrapher', '通信士', 'bob cap key coat brown royal yellow 1', [
  spell(4, 'bolt', { times: 2 }),
  gain('barrage', 2)
])
add('spell', 'accumulator', '蓄電師', 'short goggles jar coat iron orange yellow 2', [
  { do: 'double', to: 'own', statuses: ['strength', 'spark'], most: 4 },
  spell(5, 'bolt')
])
add('spell', 'swiftfoot', '韋駄天', 'ponytail band none bare yellow blue yellow 3', [
  spell(7, 'bolt'),
  { do: 'forward', n: 1 }
])
add('spell', 'scolder', '雷親父', 'spiky beard cane kimono iron yellow brown 2', [
  pay(8),
  spell(5, 'bolt'),
  gain('haste', 1)
])
add('spell', 'thunderdrummer', '雷太鼓打ち', 'long oni drum kimono snow yellow royal 2', [
  spell(6, 'bolt'),
  gain('cadence', 2)
])
cast('spell', 'radiographer', 'X線技師', 'bob glasses lantern coat teal ivory night 1', [
  spell(7, 'bolt'),
  inflict('expose', 1)
])
add('spell', 'boltsamurai', '紫電の侍', 'ponytail topknot katana kimono purple night yellow 0', [
  hit(4, { element: 'bolt', blade: true, times: 2, scale: per('combo', 2) })
])

cast('spell', 'pilgrim', '巡礼者', 'long straw staff cloak brown ivory sand 2', [
  when(follows('holy'), [heal(14)]),
  spell(8, 'holy')
])
cast('spell', 'dazzler', '閃光術師', 'spiky glasses mirror robe blond ivory yellow 1', [
  spell(24, 'holy'),
  gain('blind', 2)
])
add('spell', 'holygunner', '聖銃士', 'long cowboy gun coat blond night ivory 1', [
  spell(6, 'holy', { scale: per('foeBuffs', 6) })
])
add('spell', 'grailknight', '聖杯騎士', 'ponytail helm goblet armor blond ivory blue 1', [
  hit(9, { element: 'holy', blade: true }),
  gain('mending', 2)
])
cast('spell', 'thurifer', '香炉持ち', 'bob none lantern robe chestnut ivory red 3', [
  spell(7, 'holy'),
  gain('grace', 3)
])
cast('spell', 'cherub', '天使見習い', 'buns halo bell tunic blond ivory yellow 0', [
  spell(6, 'holy'),
  gain('vigor', 2)
])
cast('spell', 'copyist', '写本僧', 'bald beard book robe snow brown ivory 2', [
  spell(7, 'holy'),
  extend('own', 1)
])
cast('spell', 'missionary', '伝道師', 'short tophat book coat brown night ivory 3', [
  spell(6, 'holy'),
  gain('ambition', 2)
])
add('spell', 'lightarcher', '光弓兵', 'braid circlet bow dress blond ivory yellow 0', [
  spell(2, 'holy', { times: 4 })
])
add('spell', 'whiteknight', '白馬の騎士', 'long plume lance cloak blond ivory red 0', [
  when(
    { is: 'has', on: 'own', any: ['guard', 'ward', 'barrier'] },
    [hit(6, { element: 'holy', blade: true, times: 3 })],
    [hit(8, { element: 'holy', blade: true })]
  )
])

cast('spell', 'shadowtag', '影踏み', 'twintails bow none dress lilac purple ivory 0', [
  when(follows('dark'), [spell(22, 'dark')], [spell(8, 'dark')])
])
cast('spell', 'grudgekeeper', '丑の刻参り', 'long crown hammer kimono ink ivory wine 0', [
  spell(8, 'dark', { scale: per('ownDebuffs', 8) })
])
cast('spell', 'hexreturner', '呪い返し師', 'ponytail eboshi mirror robe night purple ivory 1', [
  { do: 'pass' },
  spell(9, 'dark')
])
cast('spell', 'blackcat', '黒猫使い', 'bob ears bell dress night rose yellow 1', [
  spell(7, 'dark'),
  inflict('peril', 2)
])
cast('spell', 'mothkeeper', '毒蛾使い', 'buns wings fan dress purple lilac lime 0', [
  spell(6, 'dark'),
  inflict('venom', 2)
])
add('spell', 'crowkeeper', '鴉使い', 'spiky plume crow cloak ink royal night 2', [
  spell(2, 'dark', { times: 3 }),
  inflict('bleed', 2)
])
add('spell', 'cursedblade', '妖刀使い', 'long straw katana kimono ink wine iron 1', [
  hit(12, { element: 'dark', blade: true }),
  inflict('noheal', 3)
])
cast('spell', 'nocturnist', '夜想曲弾き', 'long tophat lute coat steel night lilac 1', [
  spell(6, 'dark'),
  gain('hunt', 2)
])
cast('spell', 'leechkeeper', '蛭使い', 'bald cloth jar robe ink moss wine 1', [
  spell(6, 'dark'),
  inflict('leech', 2)
])
cast('spell', 'pactmaker', '悪魔の契約者', 'spiky devil book robe wine abyss red 1', [
  spell(6, 'dark', { times: 3 }),
  gain('debt', 4)
])

export const units: readonly Unit[] = list

export const elements = Object.keys(elementStatuses) as Element[]
function elementsIn(ops: Op[]): Element[] {
  return ops.flatMap((op) => {
    if (op.do === 'if') return elementsIn([...op.then, ...op.else])
    return op.do === 'hit' ? elements.filter((element) => element === op.element) : []
  })
}

/** The one element an ally attacks with. Whoever goes with any has none. */
export function devotionOf({ ops }: Unit): Element | undefined {
  const [first, ...others] = new Set(elementsIn(ops))
  return others.length ? undefined : first
}

/** Allies of one role. Those devoted to a single element stand together, before the ones who go
 * with any, so that a party of one element can be picked from one place. */
export function ofRole(role: Role, from: readonly Unit[] = units) {
  const members = from.filter((unit) => unit.role === role)
  if (role !== 'spell') return members
  const place = (unit: Unit) => {
    const element = devotionOf(unit)
    return element ? elements.indexOf(element) : elements.length
  }
  return members.sort((a, b) => place(a) - place(b))
}
export const unitById = new Map(units.map((unit) => [unit.id, unit]))
export function getUnit(id: string) {
  const unit = unitById.get(id)
  if (!unit) throw new Error(`Unknown unit: ${id}`)
  return unit
}
