import {
  type Condition,
  type Element,
  type Nature,
  natureNames,
  natures,
  type Op,
  type Scale,
  type Skill,
  type Target
} from './engine.ts'
import { grow, isGrown, rootOf } from './growth.ts'
import { type StatusId, statusKindNames } from './statuses.ts'

// Each ally has exactly one skill, and it never changes between stages,
// so whatever a player learns about someone stays true all the way to the last boss.
// Only on a 出撃 can it get better, as `growth.ts` tells.
// Each nature of attack has a role of its own, and everyone with it attacks. Whoever only helps others
// to strike has the role of what they bring: `boost` or `trick`.

export const roles = {
  physical: { name: natureNames.physical, color: '#ff7a59' },
  magic: { name: natureNames.magic, color: '#7487ff' },
  mind: { name: natureNames.mind, color: '#cf7bff' },
  venom: { name: '仕込み', color: '#7ed957' },
  boost: { name: statusKindNames.buff, color: '#ffc93c' },
  guard: { name: '耐久', color: '#4cc3ff' },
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
const strike =
  (nature: Nature) =>
  (power: number, element?: Element, options: HitOptions = {}) =>
    hit(power, { nature, ...(element && { element }), ...options })
// Fire, ice and bolts are magic, light and darkness go to the mind. Nobody but a scolding old man and
// a monk who walks on fire goes against that, and what they do speaks for itself.
export const magic = strike('magic')
export const mind = strike('mind')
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
const follows = (nature: Nature): Condition => ({ is: 'follows', nature })

// Shared links store positions in this list, so removing or moving anyone changes what older links open.
// That is fine: never keep a person or a skill only for the sake of links.
const list: Unit[] = []
function add(role: Role, id: string, name: string, look: string, ops: Op[], spell = false) {
  list.push({ id, name, role, ops, spell, look })
}
/** Whoever strikes with magic casts a spell. So do many of those who help. */
const cast = (role: Role, id: string, name: string, look: string, ops: Op[]) =>
  add(role, id, name, look, ops, true)

// ---- Weapons ----------------------------------------------------------------
add('physical', 'warrior', '戦士', 'short helm sword armor chestnut red steel 1', [hit(12)])
add('physical', 'swordsman', '剣士', 'ponytail band twin tunic indigo blue ivory 1', [
  hit(5, { times: 3 })
])
add('physical', 'monk', '武闘家', 'short band fists bare ink orange yellow 2', [
  hit(3, { times: 5 })
])
add('physical', 'berserker', '狂戦士', 'long horned greataxe bare coral tan red 2', [
  pay(12),
  hit(28)
])
add('physical', 'samurai', '侍', 'ponytail topknot katana kimono ink royal ivory 1', [
  when({ is: 'hpFull', on: 'foe' }, [hit(26)], [hit(9)])
])
add('physical', 'ninja', '忍者', 'short mask dagger tunic ink night red 1', [
  hit(3, { times: 2, scale: per('foeDebuffs', 2) })
])
add('physical', 'thief', '盗賊', 'spiky bandana dagger tunic blond green tan 2', [
  { do: 'steal' },
  hit(5)
])
add('physical', 'pirate', '海賊', 'long tricorn cutlass coat brown red ivory 2', [
  hit(6, { scale: per('ownBuffs', 4) })
])
add('physical', 'lancer', '槍使い', 'braid helm spear armor blond teal steel 0', [
  hit(11, { pierce: true })
])
add('physical', 'axeman', '斧使い', 'braid horned axe tunic orange moss tan 1', [
  hit(8),
  inflict('sunder', 2)
])
add('physical', 'archer', '弓使い', 'ponytail feather bow tunic blond green tan 0', [
  hit(10, { sure: true })
])
add('physical', 'hunter', '狩人', 'bob fur bow cloak brown tan moss 3', [
  hit(4),
  inflict('bleed', 5)
])
add('physical', 'assassin', '暗殺者', 'long hood dagger cloak ink abyss wine 1', [
  when({ is: 'hpAtMost', on: 'foe', percent: 35 }, [hit(36)], [hit(8)])
])
add('physical', 'gladiator', '剣闘士', 'short crest sword bare chestnut red yellow 3', [
  hit(7, { scale: per('lost', 5) })
])
add('physical', 'dragoon', '竜騎士', 'long dragon lance armor sky blue sky 0', [
  hit(5, { scale: per('turn', 2) })
])
add('physical', 'shieldbreaker', '重戦士', 'short fullhelm shield armor ink wine iron 1', [
  hit(5, { scale: per('barrier', 2) })
])
add('physical', 'crusher', '鉄球使い', 'bald none flail bare ink night orange 4', [
  when(foeHas('freeze', 'petrify', 'sleep'), [hit(30)], [hit(10)])
])
add('physical', 'mercenary', '傭兵', 'spiky bandana greatsword armor chestnut wine iron 3', [
  hit(22),
  gain('weak', 2)
])
add('physical', 'wrestler', '力士', 'short topknot fists bare ink blue ivory 1', [
  hit(7),
  inflict('stun', 1)
])
add('physical', 'juggler', '投げ師', 'twintails cap boomerang tunic coral red yellow 0', [
  hit(2, { times: 6 })
])
cast('physical', 'spellblade', '魔法剣士', 'bob band sword coat coral purple yellow 1', [
  magic(6, 'fire', { blade: true, times: 2, sure: true })
])
add('physical', 'duelist', '決闘者', 'long feather rapier coat cream rose ivory 0', [
  hit(7, { scale: per('combo', 4) })
])
add('physical', 'executioner', '処刑人', 'bald sack greataxe bare ink night wine 2', [
  { do: 'burst', status: 'bleed', power: 5 },
  hit(7)
])
add('physical', 'gunner', '銃士', 'ponytail cowboy gun coat chestnut tan blue 2', [
  hit(6, { times: 2, pierce: true, sure: true })
])

// ---- Magic and mind ---------------------------------------------------------
cast('trick', 'wizard', '魔法使い', 'long wizard staff robe snow purple yellow 1', [
  inflict('vulnerable', 3)
])
cast('magic', 'pyromancer', '炎術士', 'spiky none torch robe red orange yellow 1', [
  magic(10, 'fire'),
  inflict('burn', 2)
])
cast('magic', 'cryomancer', '氷術士', 'long tiara staff dress sky blue sky 0', [
  magic(8, 'ice'),
  inflict('freeze', 1)
])
cast('magic', 'stormcaller', '雷術士', 'spiky none staff robe yellow royal yellow 2', [
  magic(16, 'bolt')
])
cast('trick', 'hydromancer', '水術士', 'long veil orb dress sky blue mint 1', [
  heal(6),
  inflict('wet', 4)
])
cast('magic', 'windcaller', '風使い', 'twintails feather fan cloak mint green ivory 0', [
  { do: 'dispel' },
  magic(4, undefined, { times: 2 })
])
cast('boost', 'sage', '賢者', 'long beard book robe snow teal cream 1', [gain('arcana', 3)])
add('mind', 'paladin', '聖騎士', 'long helm sword armor blond ivory yellow 0', [
  mind(8, 'holy', { blade: true }),
  heal(8)
])
add('mind', 'bishop', '司教', 'short mitre staff robe snow ivory red 2', [
  mind(12, 'holy'),
  gain('immunity', 1)
])
add('mind', 'warlock', '闇術士', 'long hood orb robe lilac abyss purple 0', [
  pay(8),
  mind(24, 'dark')
])
cast('trick', 'necromancer', '死霊術師', 'long skull staff robe snow moss lime 0', [
  inflict('undead', 4)
])
add('mind', 'summoner', '召喚士', 'long antlers book dress mint teal yellow 1', [
  mind(6, 'dark', { scale: per('left', 1) }),
  inflict('venom', 2)
])
cast('trick', 'spiritist', '精霊使い', 'twintails flower orb dress pink green ivory 0', [
  inflict('shaken', 4)
])
cast('magic', 'elementalist', '元素術師', 'buns halo orb robe lilac red sky 1', [
  magic(4, 'bolt'),
  inflict('burn', 1),
  inflict('shock', 1),
  inflict('wet', 2)
])
add('boost', 'thundersmith', '雷の鍛冶師', 'spiky goggles hammer apron yellow purple yellow 1', [
  gain('magicblade', 4),
  gain('strength', 1)
])
cast('magic', 'electrician', '電気技師', 'short cap wrench coat ink yellow blue 3', [
  magic(4, 'bolt'),
  inflict('shock', 3)
])
add('mind', 'vampire', '吸血鬼', 'short fangs goblet cloak ink abyss wine 0', [
  mind(8, 'dark'),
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
add('mind', 'hero', '勇者', 'spiky circlet greatsword cloak blond red blue 0', [
  mind(6, 'holy', { blade: true, scale: per('ownBuffs', 3) })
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
  gain('composure', 4)
])
cast('guard', 'illusionist', '幻術師', 'bob tophat cards coat lilac abyss pink 0', [
  gain('evade', 2)
])
cast('guard', 'mirrorist', '鏡術師', 'long circlet mirror dress snow lilac ivory 0', [
  gain('reflect', 2)
])
cast('guard', 'phoenix', '不死鳥使い', 'ponytail plume torch cloak orange red yellow 2', [
  gain('endure', 1),
  magic(6, 'fire')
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
  magic(5, 'bolt')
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
  magic(5)
])
cast('trick', 'changeling', '取り替え子', 'bob ears mirror tunic cream teal pink 0', [
  { do: 'swap' }
])

// ---- The second hundred: weapon techniques ---------------------------------------
add('physical', 'vanguard', '先陣武者', 'short crest spear armor ink green steel 3', [
  when({ is: 'hpFull', on: 'own' }, [hit(21)], [hit(7)])
])
add('physical', 'ronin', '浪人', 'long straw katana kimono iron night sand 2', [
  when({ is: 'hpAtMost', on: 'own', percent: 25 }, [hit(32)], [hit(9)])
])
add('physical', 'pikeman', '長槍兵', 'short fullhelm spear armor brown orange steel 2', [
  pay(5),
  hit(7, { times: 2, pierce: true })
])
add('physical', 'brawler', '拳闘士', 'spiky none fists bare coral blue red 4', [
  hit(4, { times: 4 }),
  gain('sunder', 2)
])
add('physical', 'acrobat', '軽業師', 'buns jester twin tunic mint purple orange 1', [
  hit(3, { times: 3, scale: per('combo', 1) })
])
add('physical', 'musketeer', '鉄砲足軽', 'short straw gun armor ink red iron 2', [
  hit(16, { sure: true }),
  gain('blind', 1)
])
add('physical', 'falconknight', '鷹騎士', 'braid plume falcon armor cream royal steel 1', [
  hit(5, { times: 2, sure: true }),
  gain('evade', 1)
])
add('physical', 'reaver', '追いはぎ', 'bald mask axe cloak ink moss wine 2', [
  when(foeHas('bleed', 'poison'), [hit(25)], [hit(8)])
])
add('physical', 'harpooner', '銛打ち', 'ponytail bandana spear bare sky teal ivory 4', [
  when(foeHas('wet'), [hit(24)], [hit(10)])
])
add('physical', 'cavalry', '騎兵', 'short helmGold lance armor blond blue ivory 2', [
  hit(8, { scale: per('left', 1) })
])
add('physical', 'bodyguard', '用心棒', 'long band club kimono brown wine sand 3', [
  hit(10),
  gain('barrier', 7)
])
add('physical', 'matador', '闘牛士', 'buns none rapier cloak ink red yellow 2', [
  when({ is: 'has', on: 'own', any: ['evade', 'parry'] }, [hit(20)], [hit(8)])
])
add('physical', 'shogun', '大名', 'short eboshi katana kimono snow purple yellow 1', [
  hit(10),
  gain('might', 1)
])
add('physical', 'raider', '山賊', 'spiky fur cutlass bare brown moss orange 3', [
  hit(5, { times: 2 }),
  inflict('bleed', 4)
])
add('physical', 'woodsman', '薪割り', 'ponytail cloth axe tunic chestnut blue tan 2', [
  when(foeHas('sunder'), [hit(24)], [hit(9)])
])
add('physical', 'marauder', '破戒僧', 'bald band spear robe ink wine night 2', [
  { do: 'dispel' },
  hit(9, { pierce: true })
])
add('physical', 'bandmaster', '楽隊長', 'bob plume drum coat blond blue yellow 3', [
  hit(8),
  gain('strength', 2)
])
add('physical', 'trickshot', '曲射手', 'twintails cowboy bow tunic chestnut wine orange 2', [
  hit(2, { times: 5, sure: true })
])
add('physical', 'blackknight', '黒騎士', 'long devil greatsword armor snow abyss iron 0', [
  mind(12, 'dark', { blade: true }),
  inflict('noheal', 3)
])
add('physical', 'valkyrie', '戦乙女', 'long wings lance armor blond blue ivory 1', [
  mind(6, 'holy', { blade: true, times: 2 })
])

// ---- More ways to strike with magic or the mind ----------------------------------
cast('magic', 'thunderbird', '雷鳥使い', 'spiky wings falcon coat blond night yellow 3', [
  magic(5, 'bolt', { times: 3 })
])
add('mind', 'batkeeper', '蝙蝠使い', 'twintails fangs whip dress lilac night purple 0', [
  when(foeHas('bleed'), [mind(5, 'dark', { times: 4 })], [mind(3, 'dark', { times: 4 })])
])
cast('magic', 'salamander', '火竜使い', 'buns dragon orb robe orange red yellow 2', [
  when(foeHas('burn'), [magic(7, 'fire', { times: 3 })], [magic(3, 'fire', { times: 3 })])
])
cast('magic', 'skater', '氷上剣士', 'ponytail tiara rapier dress cream royal sky 0', [
  magic(11, 'ice', { blade: true }),
  inflict('wet', 2)
])
cast('magic', 'tempest', '雷剣士', 'spiky circlet twin armor ink yellow blue 1', [
  magic(5, 'bolt', { blade: true, times: 2 }),
  inflict('shock', 1)
])
add('mind', 'sunpriest', '日輪の巫女', 'long halo talisman kimono ink red ivory 1', [
  { do: 'cleanse' },
  mind(5, 'holy', { times: 2 })
])
add('mind', 'oracle', '託宣者', 'short veil book robe lilac night rose 3', [
  mind(3, 'dark', { times: 2, scale: per('foeDebuffs', 2) })
])
cast('magic', 'comet', '隕石術師', 'spiky wizard orb cloak orange wine orange 2', [
  magic(6, 'fire', { scale: per('turn', 1) })
])
add('mind', 'lamplighter', '点灯夫', 'short cap lantern coat chestnut royal yellow 2', [
  mind(4, 'holy', { times: 2, scale: per('combo', 2) })
])
cast('magic', 'polaris', '星詠み', 'bob circlet wand cloak indigo blue sky 0', [
  magic(9, 'ice', { pierce: true }),
  gain('evade', 1)
])
cast('magic', 'eel', '電気鰻使い', 'short net snake tunic ink teal yellow 3', [
  magic(8, 'bolt'),
  inflict('wet', 3)
])

// ---- Enchantments ---------------------------------------------------------------
cast('boost', 'chaplain', '従軍司祭', 'short mitre sword robe brown blue ivory 2', [
  heal(6),
  gain('mindblade', 4)
])
add('mind', 'shade', '影法師', 'long mask katana kimono lilac night purple 0', [
  mind(2, 'dark', { times: 3 }),
  gain('mindblade', 4)
])
cast('magic', 'galvanist', '発電技師', 'buns goggles wrench apron indigo yellow orange 4', [
  magic(5, 'bolt'),
  gain('mana', 5)
])
add('mind', 'stargazer', '星見師', 'braid wizard book robe mint night sky 1', [
  mind(5, 'dark'),
  gain('will', 5)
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
add('trick', 'judge', '裁判官', 'bob none hammer robe snow night purple 3', [inflict('guilt', 1)])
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
  magic(8),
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

// ---- Across the natures ---------------------------------------------------------
// They go along with any party, or give a mixed one a reason of its own.
cast('mind', 'mandalist', '曼荼羅師', 'bald none talisman kimono ink orange purple 3', [
  hit(5),
  magic(5),
  mind(5)
])
add('mind', 'prismatist', '虹術士', 'twintails halo wand robe pink ivory sky 0', [
  mind(6, undefined, { scale: per('natures', 8) })
])
add('magic', 'spellarcher', '魔弓士', 'braid hood bow coat snow royal lilac 1', [
  hit(2, { nature: 'last', times: 5 })
])
add('magic', 'runeblade', '魔装剣士', 'long circlet katana armor iron purple night 1', [
  hit(10, { nature: 'last', blade: true })
])
cast('boost', 'resonator', '共鳴術師', 'bob ears pendulum robe teal mint ivory 1', [
  gain('resonance', 3)
])
add('boost', 'painter', '絵師', 'spiky beret wand apron chestnut rose sky 1', [gain('prism', 4)])
add('trick', 'engraver', '刻印師', 'ponytail glasses needle apron ink royal tan 2', [
  { do: 'attune', n: 1 }
])
add('boost', 'storyteller', '語り部', 'long pin book dress blond royal yellow 0', [
  gain('psyche', 3)
])
add('mind', 'tuner', '調律師', 'short glasses lute coat snow teal sand 1', [
  hit(12, { nature: 'weak' })
])

// ---- Strikes that ask for something ----------------------------------------------
cast('magic', 'lavamancer', '溶岩術師', 'bald horned staff robe ink abyss orange 4', [
  magic(24, 'fire'),
  gain('burn', 2)
])
cast('magic', 'detonator', '爆炎術師', 'spiky goggles orb robe orange wine yellow 2', [
  inflict('burn', 1),
  magic(6, 'fire', { scale: per('burn', 3) })
])
add('mind', 'firewalker', '火渡り僧', 'bald band torch robe ink orange ivory 3', [
  when(
    { is: 'hpAtMost', on: 'own', percent: 50 },
    [mind(7, 'fire', { times: 4 })],
    [mind(5, 'fire', { times: 2 })]
  )
])
cast('magic', 'icebreaker', '砕氷兵', 'spiky fur pickaxe coat snow blue ivory 1', [
  when(
    foeHas('freeze', 'petrify'),
    [magic(12, 'ice', { times: 2, pierce: true })],
    [magic(3, 'ice', { times: 2, pierce: true })]
  )
])
cast('magic', 'icewarden', '氷壁の番人', 'long fur tower armor sky sky steel 0', [
  gain('barrier', 7),
  magic(5, 'ice', { scale: per('barrier', 1) })
])
cast('magic', 'glacialist', '氷河術師', 'long beard staff robe snow blue sky 1', [
  magic(24, 'ice'),
  gain('stun', 1)
])
cast('magic', 'frostknight', '氷の騎士', 'short fullhelm greatsword armor snow sky indigo 0', [
  magic(8, 'ice', { blade: true }),
  gain('ward', 3)
])
cast('magic', 'boltlancer', '迅雷兵', 'spiky crest lance armor yellow royal yellow 2', [
  when(
    { is: 'hpFull', on: 'foe' },
    [magic(12, 'bolt', { blade: true, times: 2 })],
    [magic(4, 'bolt', { blade: true, times: 2 })]
  )
])
cast('magic', 'discharger', '放電術師', 'buns goggles staff coat yellow night yellow 1', [
  magic(4, 'bolt', { times: 2, scale: per('shock', 3) })
])
cast('magic', 'raijin', '雷獣使い', 'spiky horned drum bare yellow purple yellow 4', [
  magic(7, 'bolt'),
  inflict('stun', 1)
])
cast('magic', 'chainlighter', '稲妻術師', 'ponytail wizard wand robe yellow blue yellow 0', [
  when(foeHas('wet'), [magic(5, 'bolt', { times: 4 })], [magic(9, 'bolt')])
])
add('mind', 'crusader', '十字騎士', 'short helm greatsword armor blond red ivory 1', [
  when(
    { is: 'hpFull', on: 'own' },
    [mind(19, 'holy', { blade: true })],
    [mind(8, 'holy', { blade: true })]
  )
])
add('mind', 'purifier', '破邪僧', 'bald eboshi talisman robe ink ivory yellow 2', [
  { do: 'dispel' },
  mind(9, 'holy')
])
add('mind', 'requiem', '鎮魂歌手', 'long veil none dress lilac ivory night 0', [
  inflict('undead', 2),
  mind(7, 'holy')
])
add('mind', 'choirmaster', '聖歌隊長', 'bob mitre book robe chestnut royal ivory 1', [
  mind(7, 'holy'),
  gain('psyche', 2)
])
add('mind', 'soulreaper', '魂狩り', 'long skull scythe robe lilac abyss rose 0', [
  when({ is: 'hpAtMost', on: 'foe', percent: 35 }, [mind(32, 'dark')], [mind(8, 'dark')])
])
add('mind', 'nightmare', '悪夢使い', 'twintails devil pendulum dress night purple wine 0', [
  mind(4, 'dark', { times: 2 }),
  extend('foe', 1)
])
add('mind', 'offering', '生贄の巫女', 'long none dagger kimono ink ivory wine 0', [
  mind(10, 'dark', { times: 2 }),
  gain('debt', 4)
])
add('mind', 'shadowstitcher', '影縫い', 'ponytail mask needle kimono night abyss purple 1', [
  mind(4, 'dark', { blade: true, times: 2 }),
  inflict('blind', 2)
])

cast('magic', 'firebottler', '火炎瓶使い', 'short mask flask coat ink wine orange 1', [
  inflict('kindling', 2),
  magic(5, 'fire')
])
cast('magic', 'torchdancer', '炎の踊り子', 'twintails veil torch dress red orange yellow 3', [
  magic(3, 'fire', { times: 2 }),
  gain('fervor', 1)
])
cast('magic', 'blaster', '発破師', 'buns band jar tunic chestnut iron orange 1', [
  magic(5, 'fire'),
  inflict('bomb', 6)
])

cast('magic', 'beartamer', '白熊使い', 'short ears club coat snow ivory blue 2', [
  when(follows('magic'), [gain('armor', 3)]),
  magic(10, 'ice', { blade: true })
])
cast('magic', 'chiller', '冷気使い', 'long wizard wand cloak snow teal ivory 0', [
  magic(8, 'ice'),
  inflict('chill', 3)
])
cast('magic', 'wintergeneral', '冬将軍', 'long helmGold greatsword armor snow blue ivory 1', [
  magic(5, 'ice', { blade: true }),
  inflict('weak', 2)
])
cast('magic', 'iceshaver', 'かき氷屋', 'bob band goblet apron coral sky red 1', [
  magic(3, 'ice', { times: 2 }),
  heal(6)
])
cast('magic', 'rimemaiden', '樹氷の巫女', 'long tiara bell kimono sky ivory teal 0', [
  magic(5, 'ice'),
  inflict('shatter', 2)
])

cast('magic', 'stormherd', '嵐呼び', 'long beard staff cloak purple night yellow 1', [
  when(follows('magic'), [magic(4, 'bolt', { times: 4 })], [magic(8, 'bolt')])
])
cast('magic', 'railgunner', '電磁砲兵', 'short fullhelm gun armor ink royal yellow 2', [
  magic(22, 'bolt', { pierce: true }),
  gain('backfire', 2)
])
cast('magic', 'staticker', '静電気使い', 'spiky glasses orb dress blond yellow purple 0', [
  inflict('static', 2),
  magic(5, 'bolt')
])
add('mind', 'scolder', '雷親父', 'spiky beard cane kimono iron yellow brown 2', [
  pay(8),
  mind(5, 'bolt'),
  gain('haste', 1)
])

add('mind', 'pilgrim', '巡礼者', 'long straw staff cloak brown ivory sand 2', [
  when(follows('mind'), [heal(14)]),
  mind(4, 'holy', { times: 2 })
])
add('mind', 'dazzler', '閃光術師', 'spiky glasses mirror robe blond ivory yellow 1', [
  mind(24, 'holy'),
  gain('blind', 2)
])
add('mind', 'whiteknight', '白馬の騎士', 'long plume lance cloak blond ivory red 0', [
  when(
    { is: 'has', on: 'own', any: ['guard', 'ward', 'composure', 'barrier'] },
    [mind(6, 'holy', { blade: true, times: 3 })],
    [mind(8, 'holy', { blade: true })]
  )
])

add('mind', 'shadowtag', '影踏み', 'twintails bow none dress lilac purple ivory 0', [
  when(foeHas('blind', 'fear'), [mind(11, 'dark', { times: 2 })], [mind(4, 'dark', { times: 2 })])
])
add('mind', 'hexreturner', '呪い返し師', 'ponytail eboshi mirror robe night purple ivory 1', [
  { do: 'pass' },
  mind(5, 'dark', { scale: per('foeDebuffs', 3) })
])
add('mind', 'blackcat', '黒猫使い', 'bob ears bell dress night rose yellow 1', [
  mind(7, 'dark'),
  inflict('peril', 2)
])

export const units: readonly Unit[] = list

/** What an ally strikes with, if that is what they are there for. */
export const natureOf = ({ role }: Unit) => natures.find((nature) => nature === role)
export const ofRole = (role: Role, from: readonly Unit[] = units) =>
  from.filter((unit) => unit.role === role)
export const unitById = new Map(units.map((unit) => [unit.id, unit]))
/** Those who have had a flash of insight on a 出撃, by an id of their own. Always the same object for
 * the same one, as for everyone else. */
const grown = new Map<string, Unit>()
export const isUnit = (id: string) => unitById.has(rootOf(id))
export function getUnit(id: string) {
  const unit = unitById.get(id) ?? grown.get(id)
  if (unit) return unit
  const root = isGrown(id) && unitById.get(rootOf(id))
  if (!root) throw new Error(`Unknown unit: ${id}`)
  const better = grow(root)
  grown.set(id, better)
  return better
}
