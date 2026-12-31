import { ease, glint, inks, polygon, pulse, ring, tau, white } from './battle-art.ts'

// The tell belongs to the caster. Two spells that inflict the same condition still
// have different wind-ups. Each motion + silhouette pair is used by just one skill.
type SkillArt = readonly [motion: Motion, motif: keyof typeof motifs, palette: keyof typeof inks]

export const allySkills: Record<string, SkillArt> = {
  warrior: ['sweep', 'sword', 'blade'],
  swordsman: ['cross', 'sword', 'ice'],
  monk: ['rush', 'fist', 'blade'],
  berserker: ['cleave', 'axe', 'foe'],
  samurai: ['dash', 'moon', 'steel'],
  ninja: ['wheel', 'shuriken', 'dark'],
  thief: ['gather', 'coin', 'blade'],
  pirate: ['arch', 'skull', 'blade'],
  lancer: ['dash', 'spear', 'buff'],
  axeman: ['swing', 'axe', 'blade'],
  archer: ['rush', 'arrow', 'buff'],
  hunter: ['arch', 'arrow', 'foe'],
  assassin: ['cross', 'fang', 'dark'],
  gladiator: ['cleave', 'sword', 'foe'],
  dragoon: ['arch', 'spear', 'ice'],
  shieldbreaker: ['dash', 'shield', 'steel'],
  crusher: ['swing', 'spike', 'blade'],
  mercenary: ['flanks', 'sword', 'blade'],
  wrestler: ['crash', 'fist', 'fire'],
  juggler: ['orbit', 'moon', 'blade'],
  spellblade: ['sweep', 'flame', 'fire'],
  duelist: ['dash', 'sword', 'debuff'],
  executioner: ['crash', 'axe', 'dark'],
  gunner: ['rush', 'spark', 'blade'],

  wizard: ['gather', 'crack', 'foe'],
  pyromancer: ['rise', 'flame', 'fire'],
  cryomancer: ['bloom', 'snow', 'ice'],
  stormcaller: ['rain', 'bolt', 'bolt'],
  hydromancer: ['fountain', 'drop', 'tide'],
  oilman: ['arch', 'drop', 'earth'],
  windcaller: ['sweep', 'feather', 'buff'],
  sage: ['crest', 'book', 'rose'],
  paladin: ['sweep', 'cross', 'holy'],
  bishop: ['crown', 'cross', 'holy'],
  warlock: ['gather', 'moon', 'dark'],
  necromancer: ['rise', 'skull', 'venom'],
  summoner: ['bloom', 'bat', 'dark'],
  spiritist: ['orbit', 'leaf', 'buff'],
  elementalist: ['wheel', 'gem', 'bolt'],
  flamesmith: ['forge', 'flame', 'fire'],
  frostsmith: ['forge', 'shard', 'ice'],
  thundersmith: ['forge', 'bolt', 'bolt'],
  electrician: ['cross', 'bolt', 'bolt'],
  vampire: ['gather', 'bat', 'rose'],

  poisoner: ['rise', 'bubble', 'poison'],
  snaker: ['spiral', 'fang', 'venom'],
  pharmacist: ['flanks', 'drop', 'poison'],
  bomber: ['fountain', 'bomb', 'fire'],
  chronoburner: ['dash', 'hourglass', 'bolt'],
  plaguedoctor: ['veil', 'skull', 'poison'],
  gardener: ['rise', 'leaf', 'heal'],
  beekeeper: ['orbit', 'bee', 'blade'],
  torturer: ['swing', 'thorn', 'debuff'],
  toxicologist: ['sweep', 'needle', 'poison'],
  gasman: ['bloom', 'cloud', 'poison'],
  reaper: ['sweep', 'skull', 'dark'],

  priest: ['rise', 'sword', 'holy'],
  bard: ['wave', 'note', 'rose'],
  dancer: ['spiral', 'petal', 'tide'],
  strategist: ['fan', 'feather', 'buff'],
  bannerman: ['rise', 'flag', 'foe'],
  mentor: ['gather', 'spark', 'blade'],
  fortuneteller: ['halo', 'star', 'debuff'],
  twins: ['flanks', 'heart', 'rose'],
  drummer: ['echo', 'fist', 'fire'],
  beastmaster: ['fan', 'claw', 'fire'],
  falconer: ['arch', 'feather', 'buff'],
  locksmith: ['wheel', 'key', 'blade'],
  mime: ['flanks', 'card', 'ice'],
  clockmaker: ['crest', 'hourglass', 'dusk'],
  cook: ['fountain', 'heart', 'heal'],
  hero: ['crest', 'sword', 'holy'],
  gravekeeper: ['flanks', 'flame', 'dark'],

  knight: ['sweep', 'shield', 'steel'],
  shieldbearer: ['flanks', 'shield', 'tide'],
  healer: ['rise', 'cross', 'heal'],
  friar: ['bloom', 'leaf', 'heal'],
  warder: ['wheel', 'paper', 'holy'],
  illusionist: ['fan', 'card', 'debuff'],
  mirrorist: ['flanks', 'gem', 'tide'],
  phoenix: ['wings', 'flame', 'fire'],
  thornknight: ['bloom', 'thorn', 'heal'],
  dollmaker: ['swing', 'heart', 'rose'],
  saint: ['rain', 'cross', 'holy'],
  avenger: ['spiral', 'sword', 'foe'],

  hypnotist: ['swing', 'moon', 'dusk'],
  petrifier: ['gather', 'rock', 'steel'],
  acupuncturist: ['rush', 'needle', 'bolt'],
  sandman: ['spiral', 'cloud', 'earth'],
  librarian: ['crash', 'book', 'ice'],
  succubus: ['wings', 'heart', 'rose'],
  clown: ['fountain', 'card', 'dusk'],
  witch: ['spiral', 'bubble', 'venom'],
  fairy: ['gather', 'petal', 'buff'],
  contrarian: ['wheel', 'arrow', 'foe'],
  general: ['crash', 'sword', 'blade'],
  exorcist: ['fan', 'paper', 'holy'],
  armorsmith: ['forge', 'crack', 'steel'],
  gravitist: ['crash', 'moon', 'dark'],
  changeling: ['cross', 'gem', 'dusk'],

  vanguard: ['sweep', 'spear', 'buff'],
  ronin: ['cleave', 'moon', 'foe'],
  pikeman: ['cross', 'spear', 'foe'],
  brawler: ['flanks', 'fist', 'foe'],
  acrobat: ['wheel', 'sword', 'buff'],
  musketeer: ['dash', 'spark', 'fire'],
  falconknight: ['wings', 'feather', 'ice'],
  reaver: ['sweep', 'axe', 'poison'],
  harpooner: ['wave', 'spear', 'tide'],
  cavalry: ['rush', 'spear', 'holy'],
  bodyguard: ['crash', 'shield', 'blade'],
  matador: ['swing', 'sword', 'foe'],
  shogun: ['crown', 'sword', 'holy'],
  raider: ['cross', 'moon', 'foe'],
  woodsman: ['forge', 'axe', 'blade'],
  marauder: ['cleave', 'spear', 'dark'],
  bandmaster: ['flanks', 'note', 'blade'],
  trickshot: ['fan', 'arrow', 'blade'],
  blackknight: ['wings', 'sword', 'dark'],
  valkyrie: ['wings', 'spear', 'holy'],

  firebreather: ['rush', 'flame', 'fire'],
  blizzard: ['spiral', 'snow', 'ice'],
  thunderbird: ['wings', 'bolt', 'bolt'],
  seraph: ['wings', 'cross', 'holy'],
  batkeeper: ['wave', 'bat', 'dark'],
  salamander: ['arch', 'flame', 'fire'],
  skater: ['sweep', 'shard', 'tide'],
  tempest: ['wheel', 'bolt', 'bolt'],
  sunpriest: ['crest', 'sun', 'holy'],
  oracle: ['halo', 'eye', 'dark'],
  comet: ['cleave', 'rock', 'fire'],
  lamplighter: ['rise', 'spark', 'holy'],
  polaris: ['crest', 'star', 'ice'],
  eel: ['wave', 'bolt', 'bolt'],

  chaplain: ['halo', 'sword', 'holy'],
  shade: ['orbit', 'sword', 'dark'],
  firekeeper: ['gather', 'flame', 'fire'],
  icecarver: ['forge', 'snow', 'ice'],
  galvanist: ['wheel', 'gear', 'bolt'],
  lightkeeper: ['sweep', 'sun', 'holy'],
  stargazer: ['orbit', 'star', 'dark'],

  captain: ['flanks', 'flag', 'holy'],
  ranger: ['gather', 'arrow', 'buff'],
  maestro: ['sweep', 'note', 'rose'],
  monarch: ['crest', 'crown', 'holy'],
  outlaw: ['cross', 'claw', 'foe'],
  herald: ['dash', 'flag', 'blade'],
  sniper: ['crest', 'sight', 'foe'],
  piper: ['rush', 'note', 'buff'],
  echoist: ['echo', 'note', 'rose'],
  miner: ['forge', 'spike', 'blade'],
  fletcher: ['rise', 'arrow', 'buff'],
  mason: ['forge', 'shield', 'ice'],
  coach: ['rise', 'fist', 'fire'],
  yogi: ['gather', 'sun', 'holy'],

  smith: ['forge', 'gear', 'steel'],
  fencer: ['cross', 'needle', 'steel'],
  weaver: ['spiral', 'needle', 'debuff'],
  hermit: ['halo', 'leaf', 'heal'],
  sentinel: ['flanks', 'spear', 'steel'],
  nun: ['crown', 'heart', 'holy'],
  herbalist: ['sweep', 'leaf', 'heal'],
  architect: ['rise', 'shield', 'blade'],
  brewer: ['fountain', 'bubble', 'tide'],
  medic: ['gather', 'cross', 'heal'],

  snowmaker: ['rain', 'snow', 'ice'],
  astronomer: ['halo', 'moon', 'dark'],
  judge: ['crash', 'cross', 'holy'],
  tinker: ['crest', 'bolt', 'bolt'],
  potter: ['wheel', 'crack', 'earth'],
  stonecutter: ['forge', 'rock', 'steel'],
  scout: ['dash', 'sight', 'buff'],
  sapper: ['forge', 'bomb', 'fire'],
  trapper: ['gather', 'spike', 'debuff'],
  woodcutter: ['cleave', 'flame', 'fire'],
  glazier: ['bloom', 'shard', 'ice'],
  magnetist: ['flanks', 'bolt', 'bolt'],

  bailiff: ['cleave', 'spike', 'debuff'],
  mistweaver: ['wave', 'cloud', 'dusk'],
  rebel: ['sweep', 'flag', 'foe'],
  bandit: ['swing', 'fang', 'blade'],
  scribe: ['veil', 'paper', 'ice'],
  alchemist: ['rain', 'gear', 'earth'],
  mycologist: ['halo', 'bubble', 'venom'],
  ratcatcher: ['spiral', 'note', 'venom'],
  inquisitor: ['cleave', 'cross', 'dark'],
  yeti: ['crash', 'snow', 'ice'],
  lender: ['rain', 'coin', 'foe'],
  hexer: ['wheel', 'skull', 'debuff'],
  coroner: ['gather', 'needle', 'debuff'],
  nightwatch: ['swing', 'eye', 'dark'],
  desertguide: ['gather', 'drop', 'earth'],
  bogwitch: ['wave', 'fang', 'earth'],
  bellringer: ['echo', 'hourglass', 'blade'],

  butcher: ['swing', 'drop', 'foe'],
  tailor: ['orbit', 'needle', 'rose'],
  distiller: ['spiral', 'drop', 'poison'],
  surgeon: ['flanks', 'cross', 'heal'],
  courier: ['dash', 'paper', 'buff'],
  smuggler: ['cross', 'key', 'blade'],

  mandalist: ['bloom', 'gem', 'rose'],
  prismatist: ['arch', 'gem', 'debuff'],
  spellarcher: ['rain', 'arrow', 'ice'],
  runeblade: ['wheel', 'moon', 'debuff'],
  resonator: ['echo', 'gem', 'tide'],
  painter: ['sweep', 'petal', 'rose'],
  engraver: ['crest', 'needle', 'steel'],
  enchanter: ['spiral', 'spark', 'debuff'],
  tuner: ['swing', 'note', 'buff'],

  pyrotechnist: ['fountain', 'star', 'fire'],
  lavamancer: ['fountain', 'rock', 'fire'],
  detonator: ['echo', 'flame', 'fire'],
  firewalker: ['orbit', 'flame', 'fire'],
  icebreaker: ['crash', 'shard', 'ice'],
  icewarden: ['crown', 'shard', 'ice'],
  coldwind: ['wave', 'snow', 'ice'],
  glacialist: ['cleave', 'shard', 'ice'],
  frostknight: ['orbit', 'snow', 'ice'],
  boltlancer: ['dash', 'bolt', 'bolt'],
  discharger: ['echo', 'bolt', 'bolt'],
  raijin: ['orbit', 'bolt', 'bolt'],
  chainlighter: ['spiral', 'bolt', 'bolt'],
  crusader: ['rush', 'sword', 'holy'],
  purifier: ['veil', 'cross', 'holy'],
  requiem: ['wave', 'cross', 'holy'],
  choirmaster: ['halo', 'note', 'holy'],
  soulreaper: ['arch', 'moon', 'dark'],
  nightmare: ['veil', 'eye', 'dark'],
  offering: ['rise', 'heart', 'dark'],
  shadowstitcher: ['fan', 'needle', 'dark'],

  wisp: ['halo', 'flame', 'fire'],
  firebottler: ['arch', 'bomb', 'fire'],
  fieldburner: ['wave', 'flame', 'fire'],
  flamearcher: ['dash', 'arrow', 'fire'],
  firefist: ['wheel', 'fist', 'fire'],
  bellowsman: ['sweep', 'cloud', 'fire'],
  mirager: ['veil', 'flame', 'fire'],
  bathkeeper: ['rise', 'cloud', 'fire'],
  torchdancer: ['spiral', 'flame', 'fire'],
  blaster: ['gather', 'bomb', 'fire'],

  igloobuilder: ['crown', 'snow', 'ice'],
  icefloater: ['wave', 'shard', 'ice'],
  icicler: ['rain', 'shard', 'ice'],
  chiller: ['sweep', 'snow', 'ice'],
  wintergeneral: ['cleave', 'snow', 'ice'],
  icekeeper: ['gather', 'hourglass', 'ice'],
  beartamer: ['swing', 'claw', 'ice'],
  iceshaver: ['fountain', 'snow', 'ice'],
  rimemaiden: ['rise', 'shard', 'ice'],
  snowhunter: ['gather', 'sight', 'ice'],

  stormherd: ['rain', 'cloud', 'bolt'],
  railgunner: ['rush', 'bolt', 'bolt'],
  staticker: ['orbit', 'spark', 'bolt'],
  telegrapher: ['echo', 'spark', 'bolt'],
  accumulator: ['gather', 'bolt', 'bolt'],
  swiftfoot: ['dash', 'feather', 'bolt'],
  scolder: ['crash', 'bolt', 'bolt'],
  thunderdrummer: ['halo', 'bolt', 'bolt'],
  radiographer: ['sweep', 'eye', 'bolt'],
  boltsamurai: ['cleave', 'bolt', 'bolt'],

  pilgrim: ['rise', 'star', 'holy'],
  dazzler: ['bloom', 'spark', 'holy'],
  holygunner: ['dash', 'cross', 'holy'],
  grailknight: ['gather', 'sword', 'holy'],
  thurifer: ['swing', 'cloud', 'holy'],
  cherub: ['wings', 'star', 'holy'],
  copyist: ['sweep', 'book', 'holy'],
  missionary: ['echo', 'book', 'holy'],
  lightarcher: ['spiral', 'arrow', 'holy'],
  whiteknight: ['crest', 'spear', 'holy'],

  shadowtag: ['flanks', 'moon', 'dark'],
  grudgekeeper: ['orbit', 'skull', 'dark'],
  hexreturner: ['swing', 'paper', 'dark'],
  blackcat: ['dash', 'claw', 'dark'],
  mothkeeper: ['wings', 'petal', 'dark'],
  crowkeeper: ['spiral', 'feather', 'dark'],
  cursedblade: ['veil', 'sword', 'dark'],
  nocturnist: ['arch', 'note', 'dark'],
  leechkeeper: ['bloom', 'fang', 'dark'],
  pactmaker: ['rise', 'paper', 'dark']
}

export const foeSkills: Record<string, SkillArt> = {
  こん棒: ['cleave', 'fist', 'foe'],
  大なぎ払い: ['sweep', 'claw', 'foe'],
  突進: ['dash', 'fang', 'blade'],
  二段突き: ['flanks', 'needle', 'blade'],
  殻にこもる: ['gather', 'shield', 'ice'],
  かみつき: ['crash', 'fang', 'foe'],
  体当たり: ['dash', 'spike', 'foe'],
  うらみ: ['spiral', 'skull', 'dark'],
  踏みつけ: ['crash', 'crack', 'blade'],
  王の号令: ['crown', 'flag', 'blade'],
  王の剣: ['fan', 'sword', 'foe'],
  のみこみ: ['gather', 'fang', 'poison'],
  呪詛: ['crown', 'skull', 'debuff'],
  呪いの火: ['halo', 'flame', 'dark'],
  首狩り: ['sweep', 'moon', 'foe'],
  闇の羽根: ['rain', 'feather', 'dark'],
  夜の帳: ['veil', 'moon', 'dusk'],
  蜜を吸う: ['gather', 'heart', 'heal'],
  雷の角: ['flanks', 'thorn', 'bolt'],
  枝角払い: ['sweep', 'thorn', 'buff'],
  眠りの鱗粉: ['rain', 'petal', 'dusk'],
  夢食い: ['spiral', 'moon', 'dark'],
  回転のこぎり: ['wheel', 'spike', 'blade'],
  しっぽ: ['sweep', 'rock', 'blade'],
  大樹のめぐみ: ['rain', 'leaf', 'heal'],
  根のムチ: ['wave', 'thorn', 'heal'],
  連続パンチ: ['cross', 'fist', 'fire'],
  渾身: ['gather', 'fist', 'foe'],
  糸: ['fan', 'needle', 'ice'],
  毒牙: ['flanks', 'fang', 'poison'],
  光線: ['dash', 'bolt', 'bolt'],
  鏡をはる: ['wheel', 'card', 'tide'],
  水鉄砲: ['rush', 'drop', 'tide'],
  からにこもる: ['veil', 'shield', 'ice'],
  頭突き: ['dash', 'rock', 'blade'],
  炎の息: ['fan', 'flame', 'fire'],
  丸のみ: ['crown', 'fang', 'dark'],
  吸いつき: ['spiral', 'bat', 'foe'],
  音波: ['echo', 'moon', 'dark'],
  宝の山: ['fountain', 'coin', 'blade'],
  箱ばさみ: ['cross', 'thorn', 'blade'],
  掘り進む: ['spiral', 'spike', 'earth'],
  落盤: ['rain', 'crack', 'earth'],
  毒針: ['dash', 'needle', 'venom'],
  はさみ: ['flanks', 'claw', 'debuff'],
  岩落とし: ['rain', 'rock', 'earth'],
  地ならし: ['echo', 'crack', 'steel'],
  大岩落とし: ['crash', 'rock', 'steel'],
  まやかし: ['orbit', 'eye', 'dusk'],
  夜風: ['wave', 'feather', 'dark'],
  かなしばり: ['gather', 'eye', 'debuff'],
  夜のとばり: ['veil', 'bat', 'dark'],
  砲撃: ['dash', 'bomb', 'fire'],
  城門をとじる: ['cross', 'shield', 'ice'],
  一斉砲撃: ['fan', 'bomb', 'fire'],
  勅令: ['crash', 'crown', 'foe'],
  ひっかき: ['cleave', 'claw', 'foe'],
  灰の息: ['rush', 'cloud', 'fire'],
  はばたき: ['fan', 'bat', 'dark'],
  咆哮: ['echo', 'fang', 'foe'],
  終の息: ['wave', 'flame', 'fire'],
  散弾: ['fan', 'spark', 'blade'],
  装填: ['gather', 'bomb', 'blade'],
  機銃掃射: ['rush', 'bomb', 'fire'],
  火花: ['fountain', 'spark', 'fire'],
  炎の柱: ['crash', 'flame', 'fire'],
  消灯: ['gather', 'cloud', 'dark'],
  警鐘: ['echo', 'shield', 'bolt'],
  矢の雨: ['rain', 'arrow', 'blade'],
  落雷: ['crash', 'bolt', 'bolt'],
  罪の刻印: ['crest', 'skull', 'debuff'],
  断罪: ['cross', 'axe', 'foe'],
  とどめ: ['crest', 'axe', 'foe'],
  あく取り: ['gather', 'bubble', 'venom'],
  煮沸: ['bloom', 'bubble', 'heal'],
  噴きこぼれ: ['fountain', 'flame', 'fire'],
  石つぶて: ['fan', 'rock', 'earth'],
  翼払い: ['wave', 'rock', 'blade'],
  石化の目: ['crest', 'eye', 'poison'],
  火の粉: ['spiral', 'flame', 'fire'],
  蘇生: ['rise', 'heart', 'heal'],
  紅蓮の翼: ['wings', 'spark', 'fire'],
  星巡り: ['wheel', 'star', 'holy'],
  光の環: ['orbit', 'sun', 'holy'],
  星落とし: ['crash', 'star', 'holy'],
  流星群: ['rain', 'star', 'ice'],
  凍る尾: ['swing', 'shard', 'ice'],
  氷の核: ['gather', 'snow', 'ice'],
  砂の静寂: ['halo', 'hourglass', 'blade'],
  砂嵐: ['wheel', 'cloud', 'earth'],
  巻き戻し: ['swing', 'hourglass', 'dusk'],
  時の刃: ['sweep', 'hourglass', 'blade'],
  欠けゆく月: ['crest', 'moon', 'dark'],
  黒い光: ['fan', 'sun', 'dark'],
  日没: ['veil', 'sun', 'fire'],
  夜明け: ['rise', 'sun', 'holy'],
  審判: ['fan', 'cross', 'holy'],
  光の剣: ['rain', 'sword', 'holy'],
  六連星: ['bloom', 'star', 'holy'],
  天の門: ['flanks', 'sun', 'holy'],
  殻の雨: ['rain', 'shield', 'ice'],
  脱皮: ['bloom', 'shield', 'buff'],
  万の光: ['bloom', 'bolt', 'bolt'],
  写し取り: ['gather', 'gem', 'ice'],
  霧散: ['veil', 'cloud', 'ice'],
  霧の爪: ['wave', 'claw', 'ice'],
  根しばり: ['spiral', 'thorn', 'poison'],
  吸い上げ: ['gather', 'leaf', 'heal'],
  万象: ['halo', 'crown', 'dark'],
  終焉: ['gather', 'skull', 'foe'],
  重い一撃: ['crash', 'skull', 'foe'],
  とどめの一撃: ['cleave', 'skull', 'foe']
}

// Each Path2D is centred on (0, 0) and points up. Interior contours are cut-outs.
const motifs = {
  sword: 'M0 -17L4 -10V5L10 3V8H2V14H-2V8H-10V3L-4 5V-10Z',
  axe: 'M-2 -15H2V-12Q6 -10 12 -15Q17 -7 12 1L2 -3V15H-2V-3L-12 1Q-17 -7 -12 -15Q-6 -10 -2 -12Z',
  fist: 'M-11 2V-7H-6V-10H0V-9H6V-6H11V5L6 11H-5L-11 6H-1V2Z',
  spear: 'M0 -18L7 -2L2 -5V15H-2V-5L-7 -2Z',
  needle: 'M0 -18L3 9Q0 18 -3 9Z',
  arrow: 'M0 -14L8 -2L2 -4V5L6 8V14L0 11L-6 14V8L-2 5V-4L-8 -2Z',
  shield: 'M0 -13L11 -9Q12 7 0 14Q-12 7 -11 -9ZM0 -8V8Q7 3 6 -5Z',
  shuriken: 'M0 -14L6 -5L14 0L5 6L0 14L-6 5L-14 0L-5 -6ZM0 -4L4 0L0 4L-4 0Z',
  spike: 'M0 -15L4 -7L13 -8L8 0L13 8L4 7L0 15L-4 7L-13 8L-8 0L-13 -8L-4 -7Z',
  flag: 'M-10 13V-12Q0 -15 12 -10L7 -4L12 3Q3 -2 -6 2V13Z',
  crown: 'M-10 9L-14 -8L-5 -3L0 -13L5 -3L14 -8L10 9Z',
  coin: 'M0 -12A10 12 0 1 1 0 12A10 12 0 1 1 0 -12ZM-2 -6H2V6H-2Z',
  key: 'M-2 14V0A7 7 0 1 1 2 0V4H6V8H2V10H7V14ZM0 -9A3 3 0 1 1 0 -3A3 3 0 1 1 0 -9Z',
  bomb: 'M-5 -8V-12H1Q3 -18 12 -14Q7 -15 5 -10V-8A11 11 0 1 1 -5 -8Z',
  gear: 'M-3 -13H3L4 -8L10 -10L13 -4L9 0L13 4L10 10L4 8L3 13H-3L-4 8L-10 10L-13 4L-9 0L-13 -4L-10 -10L-4 -8ZM0 -4A4 4 0 1 1 0 4A4 4 0 1 1 0 -4Z',
  sight:
    'M-2 -14H2V-10Q9 -9 10 -2H14V2H10Q9 9 2 10V14H-2V10Q-9 9 -10 2H-14V-2H-10Q-9 -9 -2 -10ZM0 -6A6 6 0 1 1 0 6A6 6 0 1 1 0 -6Z',
  claw: 'M-13 10Q-12 -5 -3 -11L-9 7ZM-6 13Q-5 -5 5 -14L-2 10ZM2 10Q3 -5 13 -11L6 7Z',
  fang: 'M-9 -11Q0 -7 10 -12Q9 8 -4 14Q0 3 -9 -11Z',
  bat: 'M-15 5Q-16 -10 -6 -7L-4 -2L-3 -10L0 -6L4 -10L5 -2Q14 -15 15 5Q5 0 0 11Q-6 0 -15 5Z',
  skull: 'M-6 12V7A11 11 0 1 1 6 7V12H2V8H-2V12ZM-7 -4L-2 -2V2H-7ZM7 -4L2 -2V2H7Z',
  eye: 'M-15 0Q0 -17 15 0Q0 17 -15 0ZM0 -5A4 5 0 1 1 0 5A4 5 0 1 1 0 -5Z',
  thorn: 'M-4 14L-12 6L-5 7L-10 -7L-3 -3L0 -16L3 -3L11 -7L5 7L12 6L4 14Z',
  bee: 'M-8 -1Q-17 -14 -3 -10L0 -4Q11 -18 13 -7L8 -1L7 6L0 13L-7 6ZM-5 0H5V3H-5Z',
  feather: 'M-10 14L-7 7Q-10 -9 10 -14L7 -3L1 -1L7 0L2 6L-4 8Z',
  leaf: 'M-8 12Q-15 -9 10 -12Q14 9 -3 11L3 -4Z',
  petal: 'M0 14Q-17 -14 -5 -12L0 -7L5 -12Q17 -14 0 14Z',
  heart: 'M0 12C-27 -6 -6 -17 0 -7C6 -17 27 -6 0 12Z',
  cross: 'M-4 -12H4V-4H12V4H4V12H-4V4H-12V-4H-4Z',
  hourglass: 'M-9 -12H9V-7L3 0L9 7V12H-9V7L-3 0L-9 -7ZM-5 9H5L0 4Z',
  note: 'M-2 1V-14Q13 -12 9 -3L2 -7V7A6 6 0 1 1 -2 1Z',
  paper: 'M-7 -14H7V14L0 10L-7 14ZM-3 -9H3V-5H-3ZM-2 -2H2V5H-2Z',
  card: 'M-9 -13H9V13H-9ZM0 -7L5 0L0 7L-5 0Z',
  book: 'M-14 -10Q-6 -13 0 -7Q6 -13 14 -10V9Q7 6 0 12Q-7 6 -14 9ZM-1 -5H1V7H-1Z',
  gem: 'M-13 -3L-7 -10H7L13 -3L0 13ZM-5 -2L0 6L5 -2Z',
  shard: 'M0 -16L8 -4L5 8L0 14L-7 4L-6 -8Z',
  crack: 'M-5 -15L5 -6L3 -2L15 -3L5 2L11 9L0 4L-5 16L-6 5L-15 3L-2 -3Z',
  rock: 'M-13 5L-10 -6L-4 -11L7 -9L13 3L5 11L-5 10Z',
  flame: 'M-10 5Q-12 -3 -3 -9L-5 -16Q4 -13 6 -3L10 -7Q14 12 0 13Q-7 13 -10 5Z',
  snow: 'M-2 -14H2V-4L11 -9L14 -5L5 0L14 5L11 9L2 4V14H-2V4L-11 9L-14 5L-5 0L-14 -5L-11 -9L-2 -4Z',
  bolt: 'M7 -16L3 -3H11L-7 16L-3 3H-11Z',
  drop: 'M0 -14Q17 9 0 13Q-17 9 0 -14Z',
  bubble: 'M0 -11A11 11 0 1 1 0 11A11 11 0 1 1 0 -11ZM-6 1Q-6 -6 1 -6Q0 3 -6 1Z',
  cloud: 'M-9 8A6 6 0 0 1 -9 -4A9 9 0 0 1 8 -4A6 6 0 0 1 9 8Z',
  spark: 'M0 -16L4 -4L13 0L4 4L0 16L-4 4L-13 0L-4 -4Z',
  star: 'M0 -14L4 -5L14 -4L6 3L9 12L0 7L-9 12L-6 3L-14 -4L-4 -5Z',
  sun: 'M-4 -9L0 -15L4 -9L11 -11L9 -4L15 0L9 4L11 11L4 9L0 15L-4 9L-11 11L-9 4L-15 0L-9 -4L-11 -11ZM0 -5A5 5 0 1 1 0 5A5 5 0 1 1 0 -5Z',
  moon: 'M5 -13A13 13 0 1 0 11 9Q-8 9 5 -13Z'
}

const paths = new Map<keyof typeof motifs, Path2D>()

type Motion =
  | 'arch'
  | 'bloom'
  | 'cleave'
  | 'crash'
  | 'crest'
  | 'cross'
  | 'crown'
  | 'dash'
  | 'echo'
  | 'fan'
  | 'flanks'
  | 'forge'
  | 'fountain'
  | 'gather'
  | 'halo'
  | 'orbit'
  | 'rain'
  | 'rise'
  | 'rush'
  | 'spiral'
  | 'sweep'
  | 'swing'
  | 'veil'
  | 'wave'
  | 'wheel'
  | 'wings'

/** Keep the wind-up outside the face. The front of the caster points right in local space. */
export function skillArt(
  c: CanvasRenderingContext2D,
  t: number,
  skill: string,
  enemy: boolean,
  floor: number
) {
  const design = (enemy ? foeSkills : allySkills)[skill]
  if (!design) return
  const [motion, motif, palette] = design
  const [shadow, face, light] = inks[palette]
  let path = paths.get(motif)
  if (!path) {
    path = new Path2D(motifs[motif])
    paths.set(motif, path)
  }
  const shape = path
  const p = pulse(t)
  const out = ease(t)
  const r = 26 + floor * 0.82
  const top = -floor * 1.2 - 12
  const { cos, sin, PI } = Math
  const sides = [-1, 1]

  c.save()
  if (enemy) c.scale(-1, 1)
  c.lineJoin = 'round'
  const paint = c.createLinearGradient(-6, -12, 5, 12)
  paint.addColorStop(0, white)
  paint.addColorStop(0.38, light)
  paint.addColorStop(0.42, face)
  paint.addColorStop(1, face)

  function mark(x: number, y: number, size = 1, angle = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    const scale = (0.48 + 0.58 * p) * size
    c.scale(scale, scale)
    c.lineWidth = 3.5
    c.strokeStyle = shadow
    c.stroke(shape)
    c.fillStyle = paint
    c.fill(shape, 'evenodd')
    c.restore()
  }

  // Tapered trails point along the movement, with the motif at the leading end.
  function streak(x: number, y: number, angle: number, size = 1, length = 52) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    const w = 6 * p * size
    polygon(c, face, -w, 0, 0, length, w, 0)
    polygon(c, light, -w / 2, 0, 0, length * 0.88, w / 2, 0)
    c.restore()
    mark(x, y, size, angle)
  }

  switch (motion) {
    case 'arch': {
      const a = PI * (0.9 + t)
      ring(c, r + 10, face, 5 * p, a - 1.3, 1.3)
      ring(c, r + 3, light, 2, a - 1, 1)
      mark(
        (r + 10) * cos(a),
        (r + 10) * sin(a),
        1.46,
        motif === 'arrow' || motif === 'spear' ? a - PI : a - PI * 1.5
      )
      break
    }
    case 'bloom':
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6)
        const distance = r * (0.72 + 0.54 * out)
        polygon(c, face, -4, -distance, 0, -distance + 22 * p, 4, -distance)
        mark(0, -distance, 1.05, (1 - out) * PI)
      }
      break
    case 'cleave': {
      const a = -1.8 + 2.42 * t * t
      ring(c, r, shadow, 12 * p, a - 1.12, 1.12)
      ring(c, r, light, 7 * p, a - 1.08, 1.08)
      mark(r * cos(a), r * sin(a), 1.98, a + 1.16)
      break
    }
    case 'crash': {
      const fall = Math.min(1, 2 * t)
      for (const s of sides) {
        const y = (floor - 16 - top) * fall ** 2 + top
        polygon(c, face, s * r - 6, y, s * r, top - 28, s * r + 6, y)
        mark(s * r, y, 1.42, s * (1 - fall))
        if (t >= 0.5) glint(c, s * (r + 46 * (t - 0.5)), floor, 12 * p, light)
      }
      break
    }
    case 'crest':
      c.translate(0, top - 18 * out)
      ring(c, 15 + 21 * out, face, 4 * p, t, tau)
      for (const s of sides) glint(c, s * (25 + 22 * out), 0, 11 * p, light)
      mark(0, 0, 1.65)
      break
    case 'cross':
      for (const s of sides)
        streak(s * (2 * t - 0.46) * r, floor + 12 - 1.84 * r * t, s * 0.83, 1.4, r * 1.6)
      break
    case 'crown':
      for (let i = -2; i <= 2; i++) {
        const a = i * (0.26 + 0.32 * out)
        const radius = r + 14 * p
        mark(sin(a) * radius, -cos(a) * radius, 1.26 - 0.24 * Math.abs(i), a)
      }
      break
    case 'dash':
      streak((2.8 * t - 0.24) * r, floor * 0.65 - 43 * t, 1.27, 1.65, 108)
      break
    case 'echo':
      for (const s of sides) {
        const angle = s === 1 ? 0 : PI
        for (let i = 0; i < 3; i++)
          ring(c, r + 11 * i + 22 * t, i === 0 ? light : face, 4 * p, angle - 0.69, 1.38)
        mark(s * (r - 16 + 24 * t), 0, 1.12)
      }
      break
    case 'fan':
      for (let i = -2; i <= 2; i++) {
        const a = 0.59 * i
        streak(sin(a) * r * 1.66 * out, floor - cos(a) * r * 1.87 * out, a, 0.98, 40)
      }
      break
    case 'flanks':
      for (const s of sides) {
        const x = s * (r + 52 * (1 - out))
        mark(x, 0, 1.58, -s * 0.24 * p)
        glint(c, x, 33 * p, 8 * p, light)
        glint(c, x, -33 * p, 8 * p, light)
      }
      break
    case 'forge':
      c.translate(0, floor)
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const x = s * (16 + (i + 1) * 22 * out)
          const y = -(72 - i * 24) * p
          polygon(c, face, x - 4, y, s * 20, 0, x + 4, y)
          mark(x, y, 0.96 - 0.07 * i, s * t * 2.3)
        }
      }
      break
    case 'fountain':
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * (6 + 29 * t)
        const y = floor - (80 + (i % 2) * 30) * p
        mark(x, y, 0.86, (i - 3) * t * 0.48)
      }
      break
    case 'gather':
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6)
        const y = r * (0.64 + 1.5 * (1 - t) ** 2)
        streak(0, y, 0, 1.04, 50 * (1 - t))
      }
      break
    case 'halo':
      c.translate(0, top + 26 - 42 * out)
      c.save()
      c.scale(1, 0.27)
      ring(c, r, face, 6 * p)
      c.restore()
      for (let i = 0; i < 5; i++) {
        const a = tau * (i / 5 + t * 0.42)
        mark(r * cos(a), r * sin(a) * 0.27, 0.89 + 0.25 * sin(a))
      }
      break
    case 'orbit':
      for (const s of sides) {
        c.save()
        c.rotate(s * 0.68)
        c.scale(1.32, 0.52)
        const a = s * tau * t
        ring(c, r, face, 3, s > 0 ? a - 1.5 : a, 1.5)
        c.scale(1 / 1.32, 1 / 0.52)
        mark(r * 1.32 * cos(a), r * 0.52 * sin(a), 1.2, a)
        c.restore()
      }
      break
    case 'rain':
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 20 + (0.5 - t) * 36
        const y = top - 18 + 136 * t - ((i * 19) % 44)
        streak(x, y, PI + 0.24, 0.89, 36)
      }
      break
    case 'rise':
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const x = s * (r + 12 * sin(5 * t - i))
          const y = floor + 30 * i - 2.96 * r * t
          if (y <= floor + 5) mark(x, y, 1.23 - 0.19 * i)
        }
      break
    case 'rush':
      for (let i = -1; i <= 1; i++) {
        const x = r * (0.23 + 1.85 * t) - Math.abs(i * 20)
        streak(x, 25 * i - 22 * t, 1.36, i ? 0.84 : 1.25, 51)
      }
      break
    case 'spiral':
      for (let i = 0; i < 8; i++) {
        const a = i * 1.18 + t * tau
        const y = floor - i * 12 - 58 * t + 27
        mark(cos(a) * r, y, 0.83 + 0.3 * sin(a), cos(a) * 0.48)
      }
      break
    case 'sweep': {
      const a = 2.55 - t * 3.9
      ring(c, r, face, 7 * p, a, 1.6)
      ring(c, r - 6, light, 3 * p, a, 1.2)
      mark(r * cos(a), r * sin(a), 1.65, a + 1.16)
      break
    }
    case 'swing': {
      const a = 1.28 * cos(t * PI)
      const length = r * 1.94
      c.translate(0, top)
      c.rotate(a)
      polygon(c, light, 0, 0, 3, length, -3, length)
      mark(0, length, 1.62, t * 0.3)
      break
    }
    case 'veil':
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6 + 1.5 * t
        const x = r * cos(a)
        const y = top + r * (1.64 * t + 0.3 * sin(a))
        polygon(c, face, x - 3, y, x, y - 58 * p, x + 3, y)
        mark(x, y, 0.9 + 0.2 * sin(a))
      }
      break
    case 'wave':
      for (let i = 0; i < 6; i++) {
        const a = t * tau - i * 0.8
        mark(122 * t - i * 18, -14 + 30 * sin(a), 1.18 - 0.1 * i, cos(a))
      }
      break
    case 'wheel':
      for (let i = 0; i < 4; i++) {
        const a = tau * (0.25 * i + 0.6 * t)
        ring(c, r, light, 3 * p, a - 1, 1)
        mark(r * cos(a), r * sin(a), 1.16, 2 * a)
      }
      break
    case 'wings':
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const x = s * (r - 10 + (1.8 - 0.65 * i) * 26 * out)
          const y = 19 * i - 42 * p
          polygon(c, face, s * 16, 7, x, y - 4, x, y + 4)
          mark(x, y, 1.14 - 0.1 * i, s * (0.9 + i * 0.32 - 0.46 * p))
        }
      }
      break
  }
  c.restore()
}
