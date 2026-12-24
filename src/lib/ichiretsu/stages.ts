import bestTurnsFound from './best-turns.json' with { type: 'json' }
import type { Battle, EnemyAct, EnemyForm, Op } from './engine.ts'
import { gain, heal, hit, inflict, units } from './units.ts'

export type Stage = {
  id: string
  chapter: number
  name: string
  /** Shown only when asked for. */
  hint: string
  pool: string[]
  pick: number
  /** The order the stage opens with. It must lose. */
  first: string[]
  battle: Battle
  /** Turns in the best line found while balancing; tests keep a line that does it. */
  best: number
}

const act = (name: string, wait: number, ops: Op[], magic = false): EnemyAct => ({
  name,
  wait,
  ops,
  magic
})
const foe = (
  name: string,
  art: string,
  hp: number,
  acts: EnemyAct[] = [],
  rest: Partial<EnemyForm> = {}
): EnemyForm => ({ name, art, hp, acts, ...rest })

export const chapters = [
  {
    name: '灰の城下',
    opening: '黒い太陽が昇った朝、王都の鐘は鳴らなかった。',
    text: '全員の行動順を決め、1周で城下の魔物を倒せ。'
  },
  {
    name: '亡霊の森',
    opening: '鐘守の亡霊が、鍵を鳴らして森の奥へと誘う。',
    text: '霧に潜む敵の動きに合わせ、バフとデバフを組み合わせよ。'
  },
  {
    name: '地下墓所',
    opening: '王家の棺はどれも空だ。灰の足跡が砦へ続く。',
    text: '面ごとに仲間を選び、行動順を決めて王家の墓を抜けよ。'
  },
  {
    name: '竜の砦',
    opening: '竜の炎が、歴代の王の冠を一つに溶かしていく。',
    text: '最大15人で燃えさかる砦を登り、星の玉座を目指せ。'
  },
  {
    name: '星の玉座',
    opening: '一つの冠の下から、幾代もの王の声が響く。',
    text: '1周で万象王の全5形態を倒し、王国に夜明けを取り戻せ。'
  }
] as const

type Draft = Omit<Stage, 'pick' | 'first' | 'pool' | 'best'> & {
  pool: string
  pick?: number
  first?: string
}
const bestTurns: Record<string, number> = bestTurnsFound
const words = (text: string) => text.split(' ').filter(Boolean)
const stage = ({ pool, pick, first, ...rest }: Draft): Stage => {
  const members = words(pool)
  const count = pick ?? members.length
  return {
    ...rest,
    pool: members,
    pick: count,
    first: first ? words(first) : members.slice(0, count),
    best: bestTurns[rest.id] ?? 0
  }
}

export const stages: Stage[] = [
  stage({
    id: '1-1',
    chapter: 0,
    name: 'バフとデバフ',
    hint: '僧侶のバフと魔法使いのデバフは、どちらもかけた後の攻撃に効く。',
    pool: 'warrior priest wizard',
    battle: { hp: 30, rounds: 1, forms: [foe('スライム', 'slime', 48)] }
  }),
  stage({
    id: '1-2',
    chapter: 0,
    name: '3倍の攻撃',
    hint: '戦士は威力12、剣士は5×3発で合計15。「ためる」は合計が大きい方に使う。',
    pool: 'warrior swordsman mentor priest',
    battle: { hp: 30, rounds: 1, forms: [foe('ファングボア', 'boar', 112)] }
  }),
  stage({
    id: '1-3',
    chapter: 0,
    name: '敵の番',
    hint: '小鬼の攻撃までに障壁を張る。僧侶の後の3人に、攻撃役を2人とも入れる。',
    pool: 'warrior lancer priest shieldbearer',
    battle: { hp: 24, rounds: 1, forms: [foe('小鬼', 'imp', 45, [act('こん棒', 2, [hit(26)])])] }
  }),
  stage({
    id: '1-4',
    chapter: 0,
    name: '連続攻撃の威力',
    hint: '攻撃力アップは「力」と「鎧くだき」を足した後の威力を2倍にする。',
    pool: 'monk warrior strategist armorsmith priest',
    battle: { hp: 30, rounds: 1, forms: [foe('鎧かぶと', 'armor', 130)] }
  }),
  stage({
    id: '1-5',
    chapter: 0,
    name: '毒と猛毒',
    hint: '毒の強さは毎ターン1ずつ減るので、早めに倍にする。脆弱で毒のダメージも2倍になる。',
    pool: 'warrior wizard poisoner pharmacist snaker',
    battle: { hp: 30, rounds: 1, forms: [foe('大きのこ', 'mushroom', 130)] }
  }),
  stage({
    id: '1-6',
    chapter: 0,
    name: '門番オーガ',
    hint: '4番目の味方が行動した後の大なぎ払いに守備アップを合わせる。騎士が攻撃すると「ためる」も消費する。',
    pool: 'warrior monk priest strategist mentor knight',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe('門番オーガ', 'ogre', 200, [
          act('大なぎ払い', 4, [hit(40)]),
          act('大なぎ払い', 3, [hit(40)])
        ])
      ]
    }
  }),
  stage({
    id: '1-7',
    chapter: 0,
    name: '無傷の一撃',
    hint: '「万全」が効くのは味方のHPが最大のとき。角うさぎの突進を受け流せば、その後も威力が落ちない。',
    pool: 'warrior vanguard fencer captain herald priest',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('角うさぎ', 'hare', 140, [act('突進', 3, [hit(18)])])]
    }
  }),
  stage({
    id: '1-8',
    chapter: 0,
    name: 'コンボの拍子',
    hint: '攻撃以外の技を挟むとコンボが切れる。「拍子」の間に攻撃を続け、発数の多い技を後ろに置こう。',
    pool: 'acrobat swordsman warrior maestro knight piper',
    battle: {
      hp: 28,
      rounds: 1,
      forms: [foe('槍バチ', 'wasp', 95, [act('二段突き', 3, [hit(9, { times: 2 })])])]
    }
  }),
  stage({
    id: '1-9',
    chapter: 0,
    name: 'ひびの入る殻',
    hint: '「破砕」の間に攻撃を当てるたび、次の1発の威力が上がる。殻にこもられる前に鎧くだきを積み上げよう。',
    pool: 'woodsman monk bodyguard stonecutter swordsman miner',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe(
          '鉄殻マイマイ',
          'snail',
          90,
          [act('殻にこもる', 4, [gain('guard', 2), gain('barrier', 10)])],
          { start: { armor: 4 } }
        )
      ]
    }
  }),
  stage({
    id: '2-1',
    chapter: 1,
    name: '眠りと攻撃',
    hint: '眠りでダメージが2倍になるのは最初の1発だけ。1発の威力が高い技を使う。',
    pool: 'crusher wizard mentor monk hypnotist priest',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('人食い狼', 'wolf', 420, [act('かみつき', 2, [hit(20)])])]
    }
  }),
  stage({
    id: '2-2',
    chapter: 1,
    name: '雷付与',
    hint: '雷を付与した攻撃には、攻撃力アップと魔力アップの両方が効く。',
    pool: 'swordsman stormcaller hydromancer thundersmith sage priest',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('鉄のかかし', 'scarecrow', 165, [act('体当たり', 3, [hit(12)])])]
    }
  }),
  stage({
    id: '2-3',
    chapter: 1,
    name: '幽霊の回避',
    hint: '必中なら回避が残っていても当たる。威力の高い攻撃を必中の間に使う。',
    pool: 'archer berserker juggler mentor priest falconer',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe(
          '幽霊',
          'ghost',
          200,
          [act('うらみ', 3, [hit(8, { element: 'dark' }), gain('evade', 2)], true)],
          { start: { evade: 6 } }
        )
      ]
    }
  }),
  stage({
    id: '2-4',
    chapter: 1,
    name: '金剛の防御',
    hint: '爆弾を仕掛けてから4ターン後、敵が脆弱なら爆発のダメージが2倍になる。',
    pool: 'warrior swordsman strategist bomber wizard priest',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('金剛像', 'golem', 240, [act('踏みつけ', 4, [hit(18)])], { start: { cap: 99 } })]
    }
  }),
  stage({
    id: '2-5',
    chapter: 1,
    name: '王の号令',
    hint: '「王の号令」の直後なら、敵のバフを3種類まとめて奪える。',
    pool: 'pirate thief warrior bard hero priest',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe(
          '盗まれた王',
          'king',
          149,
          [
            act('王の号令', 2, [gain('might', 4), gain('strength', 5)]),
            act('王の剣', 2, [hit(12)])
          ],
          { start: { guard: 9 } }
        )
      ]
    }
  }),
  stage({
    id: '2-6',
    chapter: 1,
    name: 'デバフの種類',
    hint: '同じデバフを重ねても種類は増えない。敵に複数のデバフがかかっている間に忍者で攻撃する。',
    pool: 'beekeeper ninja pyromancer plaguedoctor twins torturer witch',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('沼の主', 'toad', 150, [act('のみこみ', 3, [hit(18)])])]
    }
  }),
  stage({
    id: '2-7',
    chapter: 1,
    name: 'のろい面の呪詛',
    hint: '「呪詛」で受けたデバフは敵に移せる。脆弱と鎧くだきで、その後の攻撃のダメージが増える。',
    pool: 'exorcist contrarian warrior swordsman wizard priest',
    battle: {
      hp: 40,
      rounds: 1,
      forms: [
        foe(
          'のろい面',
          'mask',
          200,
          [
            act(
              '呪詛',
              2,
              [inflict('weak', 4), inflict('vulnerable', 4), inflict('sunder', 6)],
              true
            ),
            act('呪いの火', 3, [hit(9, { element: 'fire' })], true)
          ],
          { start: { guard: 6 } }
        )
      ]
    }
  }),
  stage({
    id: '2-8',
    chapter: 1,
    name: '死の宣告',
    hint: '敵の攻撃を遅らせて、死の宣告の発動を待つ。威力の高い攻撃は発動後に使う。',
    pool: 'reaper warrior mentor priest gravitist strategist twins shieldbearer',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('首なし騎士', 'dullahan', 360, [act('首狩り', 3, [hit(40)])])]
    }
  }),
  stage({
    id: '2-9',
    chapter: 1,
    name: '夜を照らす剣',
    hint: '「天罰」が効くのは聖属性の最初の1発だけ。「聖付与」で物理攻撃にも聖属性を付けられる。',
    pool: 'paladin mercenary chaplain judge lightkeeper weaver sniper',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe(
          '森の夜警',
          'owl',
          180,
          [
            act('闇の羽根', 3, [hit(35, { element: 'dark' })], true),
            act('夜の帳', 2, [gain('ward', 3)], true)
          ],
          { weak: ['holy'] }
        )
      ]
    }
  }),
  stage({
    id: '2-10',
    chapter: 1,
    name: '毒の増やし方',
    hint: '「感染」は毎ターン、毒でダメージを与える直前に毒を増やす。「厄災」は毒が強くなってからでも間に合う。',
    pool: 'gasman poisoner coroner ratcatcher bandit reaver distiller',
    battle: {
      hp: 26,
      rounds: 1,
      forms: [
        foe('人食い花', 'bud', 335, [act('かみつき', 3, [hit(28)]), act('蜜を吸う', 2, [heal(35)])])
      ]
    }
  }),
  stage({
    id: '2-11',
    chapter: 1,
    name: '静かな雷鳴',
    hint: '「避雷針」は雷1発分。「水ぬれ」と重ねてから一撃の大きい雷を落とす。敵の魔法も魔除けで防げる。',
    pool: 'thunderbird stormcaller tinker mistweaver galvanist weaver sage',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe('苔むす大鹿', 'stag', 335, [
          act('雷の角', 3, [hit(36, { element: 'bolt' })], true),
          act('枝角払い', 3, [hit(22)])
        ])
      ]
    }
  }),
  stage({
    id: '2-12',
    chapter: 1,
    name: '眠りの前に',
    hint: '「時限の鎖」は残りターンが0になったときに気絶させる。鱗粉を止め、集中で得た「ためる」で一気に攻めよう。',
    pool: 'raider reaver bellringer yogi scout shogun potter echoist',
    battle: {
      hp: 32,
      rounds: 1,
      forms: [
        foe('眠り蛾', 'moth', 220, [
          act('眠りの鱗粉', 4, [inflict('sleep', 4)], true),
          act('夢食い', 3, [hit(24, { element: 'dark' })], true)
        ])
      ]
    }
  }),
  stage({
    id: '3-1',
    chapter: 2,
    name: '4人の編成',
    hint: '攻撃役を1人に絞ると、残りの3人でその攻撃の威力を上げられる。',
    pool: 'warrior monk stormcaller priest sage strategist mentor wizard',
    pick: 4,
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe('歯車の衛兵', 'automaton', 150, [act('回転のこぎり', 3, [hit(20)])], {
          resist: ['bolt']
        })
      ]
    }
  }),
  stage({
    id: '3-2',
    chapter: 2,
    name: '出血と連続攻撃',
    hint: '出血を重ねてから倍にし、発数の多い技で攻撃する。',
    pool: 'warrior swordsman juggler executioner hunter beekeeper pharmacist twins armorsmith',
    pick: 5,
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('岩とかげ', 'lizard', 120, [act('しっぽ', 3, [hit(12), gain('guard', 2)])])]
    }
  }),
  stage({
    id: '3-3',
    chapter: 2,
    name: '千年樹の回復',
    hint: '敵にゾンビをかけると、回復がダメージに変わり、聖属性の攻撃で受けるダメージも2倍になる。',
    pool: 'warrior necromancer bishop paladin sage priest poisoner wizard torturer librarian',
    pick: 5,
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe(
          '千年樹',
          'treant',
          230,
          [act('大樹のめぐみ', 2, [heal(45)], true), act('根のムチ', 2, [hit(14)])],
          { start: { regen: 99 } }
        )
      ]
    }
  }),
  stage({
    id: '3-4',
    chapter: 2,
    name: '残りHPと威力',
    hint: '背水が効くのはHPが半分以下のとき。食いしばりがあれば、致命傷を受けてもHPが1残る。',
    pool: 'gladiator berserker warlock gravekeeper phoenix avenger priest mentor healer twins',
    pick: 6,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe('ミノタウロス', 'minotaur', 400, [
          act('連続パンチ', 2, [hit(9, { times: 2 })]),
          act('渾身', 2, [hit(45)])
        ])
      ]
    }
  }),
  stage({
    id: '3-5',
    chapter: 2,
    name: '3匹の蜘蛛',
    hint: '時止めの間は攻撃力アップや狂化の残りターン数が減らない。バフを重ねて、続けて攻撃する。',
    pool: 'warrior swordsman duelist lancer monk priest beastmaster clockmaker bard wizard knight',
    pick: 7,
    battle: {
      hp: 40,
      rounds: 1,
      forms: [
        foe('朝の蜘蛛', 'spider', 55, [act('糸', 3, [hit(8)])]),
        foe('昼の蜘蛛', 'spider-noon', 60, [act('毒牙', 3, [hit(10), inflict('poison', 4)])]),
        foe('夜の蜘蛛', 'spider-night', 70, [act('毒牙', 2, [hit(12), inflict('poison', 4)])])
      ]
    }
  }),
  stage({
    id: '3-6',
    chapter: 2,
    name: '属性攻撃の反射',
    hint: '反射はバフなので、盗賊が奪える。奪った反射で敵の「光線」を跳ね返せる。',
    pool: 'stormcaller elementalist sage spiritist thief changeling windcaller warlock hydromancer mirrorist bishop',
    pick: 6,
    battle: {
      hp: 40,
      rounds: 1,
      forms: [
        foe(
          '鏡の魔物',
          'mirror',
          230,
          [
            act('光線', 2, [hit(18, { element: 'bolt' })], true),
            act('鏡をはる', 2, [gain('reflect', 2)], true)
          ],
          { start: { reflect: 3, arcana: 9 } }
        )
      ]
    }
  }),
  stage({
    id: '3-7',
    chapter: 2,
    name: '2周目の行動',
    hint: '1周目の最後に「ためる」を使うと、2周目の最初の攻撃が3倍になる。',
    pool: 'priest wizard mentor strategist drummer monk warrior poisoner duelist shieldbearer',
    pick: 5,
    battle: {
      hp: 40,
      rounds: 2,
      forms: [
        foe('二枚貝の王', 'clam', 580, [
          act('水鉄砲', 3, [hit(14)]),
          act('からにこもる', 2, [gain('guard', 2)])
        ])
      ]
    }
  }),
  stage({
    id: '3-8',
    chapter: 2,
    name: '三つ首',
    hint: '味方のバフは次の首に持ち越せる。連続攻撃は首を倒した時点で終わる。',
    pool: 'swordsman monk priest strategist wizard mentor cryomancer pyromancer sage twins knight bard warrior bomber',
    pick: 8,
    battle: {
      hp: 45,
      rounds: 1,
      forms: [
        foe('石の首', 'hydra-stone', 30, [act('頭突き', 3, [hit(16)])], { start: { cap: 99 } }),
        foe('炎の首', 'hydra-fire', 55, [act('炎の息', 2, [hit(18, { element: 'fire' })], true)], {
          weak: ['ice'],
          resist: ['fire']
        }),
        foe('王の首', 'hydra-king', 85, [act('丸のみ', 2, [hit(26)])])
      ]
    }
  }),
  stage({
    id: '3-9',
    chapter: 2,
    name: '洞窟のこだま',
    hint: '「残響」で1発増やせば回避を使い切らせやすい。必中の攻撃なら、回避を残したままでも当たる。',
    pool: 'musketeer acrobat archer echoist cavalry trickshot scout stonecutter falconknight matador knight maestro piper sandman',
    pick: 7,
    battle: {
      hp: 38,
      rounds: 1,
      forms: [
        foe(
          '黒翼コウモリ',
          'bat',
          150,
          [
            act('吸いつき', 3, [gain('drain', 3), hit(15), gain('evade', 3)]),
            act('音波', 2, [hit(10), inflict('blind', 2)])
          ],
          { start: { evade: 4 } }
        )
      ]
    }
  }),
  stage({
    id: '3-10',
    chapter: 2,
    name: '宝箱の中身',
    hint: '宝箱がため込んだバフは「祟り」の燃料になる。中身が増えてからデバフの時間を進めよう。',
    pool: 'inquisitor thief chronoburner lender hexer mycologist coroner yeti warrior acupuncturist nightwatch plaguedoctor rebel torturer smuggler',
    pick: 7,
    battle: {
      hp: 36,
      rounds: 1,
      forms: [
        foe(
          '化け宝箱',
          'mimic',
          530,
          [
            act('宝の山', 2, [gain('strength', 4), gain('armor', 3), gain('guard', 4)]),
            act('箱ばさみ', 3, [hit(25)])
          ],
          { start: { barrier: 30, ward: 8, cap: 8 } }
        )
      ]
    }
  }),
  stage({
    id: '3-11',
    chapter: 2,
    name: '攻撃で守る',
    hint: '「盾の舞」で発数の多い攻撃をすると、障壁が一気に厚くなる。重戦士の威力は攻撃する瞬間の障壁で決まる。',
    pool: 'shieldbreaker mason juggler architect brawler bodyguard tailor swordsman warrior knight smith priest twins fencer matador shieldbearer',
    pick: 8,
    battle: {
      hp: 36,
      rounds: 1,
      forms: [
        foe('削岩モグラ', 'mole', 235, [
          act('掘り進む', 4, [hit(38), inflict('rust', 3)]),
          act('落盤', 3, [hit(45)])
        ])
      ]
    }
  }),
  stage({
    id: '3-12',
    chapter: 2,
    name: '水晶を砕く氷',
    hint: '「霜割れ」で氷攻撃のたびに鎧くだきが増える。氷の鍛冶師なら無属性の連続攻撃も氷攻撃にできる。',
    pool: 'blizzard polaris icecarver glazier snowmaker skater frostsmith monk cryomancer medic yeti warder herald trickshot sage twins archer courier',
    pick: 8,
    battle: {
      hp: 42,
      rounds: 1,
      forms: [
        foe(
          '水晶サソリ',
          'scorpion',
          400,
          [
            act('毒針', 2, [hit(10), inflict('venom', 8)]),
            act('はさみ', 3, [hit(12), inflict('disarm', 1)])
          ],
          { start: { veil: 2, armor: 5 } }
        )
      ]
    }
  }),
  stage({
    id: '4-1',
    chapter: 3,
    name: '山の巨人',
    hint: '発動に数ターンかかる技は前半に使う。後半は攻撃役の直前にバフを重ねる。',
    pool: 'warrior swordsman monk samurai ninja assassin wizard stormcaller hydromancer sage thundersmith priest strategist mentor twins bard dancer drummer poisoner pharmacist bomber reaper knight shieldbearer',
    pick: 10,
    battle: {
      hp: 50,
      rounds: 1,
      forms: [
        foe('山の巨人', 'colossus', 1300, [
          act('岩落とし', 3, [hit(20)]),
          act('地ならし', 3, [hit(16), inflict('weak', 2)]),
          act('大岩落とし', 3, [hit(60)])
        ])
      ]
    }
  }),
  stage({
    id: '4-2',
    chapter: 3,
    name: 'バフの解除',
    hint: '「夜風」や「夜のとばり」の直後なら、次にバフを解除されるまで4ターン使える。',
    pool: 'warrior swordsman monk ninja duelist gunner berserker spellblade wizard warlock sage spiritist flamesmith oilman pyromancer priest strategist mentor fortuneteller twins bard dancer beastmaster locksmith plaguedoctor toxicologist gasman bomber pharmacist exorcist friar saint illusionist hypnotist contrarian thief',
    pick: 12,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe(
          '夜の案内人',
          'guide',
          100,
          [
            act('まやかし', 2, [gain('evade', 3)], true),
            act('夜風', 2, [hit(14, { element: 'dark' }), { do: 'dispel' }], true)
          ],
          { start: { evade: 4 } }
        ),
        foe(
          '夜の女王',
          'lich',
          360,
          [
            act('かなしばり', 2, [inflict('weak', 3), inflict('vulnerable', 3)], true),
            act('夜のとばり', 2, [{ do: 'dispel' }, hit(16, { element: 'dark' })], true)
          ],
          { weak: ['holy'], resist: ['dark'], start: { regen: 99 } }
        )
      ]
    }
  }),
  stage({
    id: '4-3',
    chapter: 3,
    name: '歩く城と城主',
    hint: '「力」はターンが進んでも減らない。「勅令」を防げば、1周目に増やした分が2周目も残る。',
    pool: 'warrior swordsman monk dragoon duelist juggler shieldbreaker avenger lancer axeman wizard stormcaller hydromancer sage electrician thundersmith priest bannerman strategist drummer mentor twins bard clockmaker cook poisoner snaker pharmacist chronoburner gardener torturer knight shieldbearer friar thornknight dollmaker phoenix healer petrifier gravitist',
    pick: 10,
    battle: {
      hp: 60,
      rounds: 2,
      forms: [
        foe(
          '歩く城',
          'castle',
          245,
          [
            act('砲撃', 3, [hit(18)]),
            act('城門をとじる', 3, [gain('barrier', 80)]),
            act('一斉砲撃', 3, [hit(14, { times: 2 })])
          ],
          { start: { guard: 6, barrier: 40 } }
        ),
        foe('城のあるじ', 'castellan', 690, [
          act('王の剣', 3, [hit(30)]),
          act('勅令', 3, [{ do: 'dispel' }, inflict('fear', 2)], true)
        ])
      ]
    }
  }),
  stage({
    id: '4-4',
    chapter: 3,
    name: '竜の変身',
    hint: 'どちらの竜も氷に弱い。最初の竜に霜割れと連続攻撃を使うなら、次の竜には凍傷と一撃の大きい氷攻撃を残しておこう。',
    pool: 'warrior swordsman monk berserker samurai ninja pirate lancer assassin gladiator dragoon duelist juggler spellblade executioner gunner hunter wizard pyromancer cryomancer stormcaller hydromancer oilman sage paladin warlock necromancer summoner spiritist elementalist flamesmith thundersmith vampire poisoner pharmacist bomber chronoburner plaguedoctor torturer reaper priest bard dancer strategist mentor fortuneteller twins drummer beastmaster clockmaker hero knight shieldbearer healer friar phoenix hypnotist contrarian petrifier exorcist changeling thief blizzard glazier icecarver snowmaker frostsmith polaris skater',
    pick: 15,
    battle: {
      hp: 70,
      rounds: 1,
      forms: [
        foe(
          '灰の竜',
          'dragon',
          230,
          [
            act('ひっかき', 3, [hit(18, { times: 2 })]),
            act('灰の息', 3, [hit(24, { element: 'fire' }), inflict('burn', 3)], true),
            act('はばたき', 2, [{ do: 'dispel' }, hit(10)])
          ],
          { weak: ['ice'], resist: ['fire'], start: { guard: 4 } }
        ),
        foe(
          '目ざめた竜',
          'dragon-awake',
          650,
          [
            act('咆哮', 3, [gain('might', 4), inflict('fear', 1)]),
            act('終の息', 3, [hit(33, { element: 'fire' })], true)
          ],
          { weak: ['ice'], resist: ['fire'], start: { guard: 5 } }
        )
      ]
    }
  }),
  stage({
    id: '4-5',
    chapter: 3,
    name: '弾幕を跳ね返せ',
    hint: '装甲は弾を1発ずつ防ぐ。「反撃」や「とげ」で弾数を逆手に取り、敵が撃つターンに「厄災」を合わせよう。',
    pool: 'bodyguard sentinel smith drummer surgeon trapper fencer knight swordsman lancer bailiff thornknight tailor mason hermit bandit illusionist wrestler coroner nun dollmaker fairy shieldbreaker shieldbearer',
    pick: 9,
    battle: {
      hp: 45,
      rounds: 2,
      forms: [
        foe(
          '歩く大砲',
          'cannon',
          1000,
          [
            act('散弾', 3, [hit(9, { times: 6 })]),
            act('装填', 2, [gain('strength', 2), gain('barrier', 25)]),
            act('機銃掃射', 2, [hit(10, { times: 8 })])
          ],
          { start: { guard: 99, armor: 3 } }
        )
      ]
    }
  }),
  stage({
    id: '4-6',
    chapter: 3,
    name: '二つの罠',
    hint: '属性の付いた物理攻撃は「地雷」と「魔法の罠」を両方起動する。罠の追加ダメージは金剛で抑えられない。',
    pool: 'sapper warrior trapper pikeman icecarver polaris spellblade skater coroner gunner warder scribe healer tempest thunderbird trickshot berserker wizard electrician magnetist weaver courier mime frostsmith valkyrie juggler',
    pick: 11,
    battle: {
      hp: 50,
      rounds: 1,
      forms: [
        foe(
          '獄炎灯',
          'lantern',
          480,
          [
            act('火花', 3, [hit(18, { element: 'fire' }), inflict('burn', 3)], true),
            act('炎の柱', 3, [hit(40, { element: 'fire' }), inflict('noheal', 3)], true),
            act('消灯', 3, [{ do: 'cleanse' }, inflict('blind', 2)])
          ],
          { start: { cap: 99 }, weak: ['ice'], resist: ['fire'] }
        )
      ]
    }
  }),
  stage({
    id: '4-7',
    chapter: 3,
    name: '嵐の監視塔',
    hint: '「警鐘」で結界が張られても、混乱で矢の雨を敵自身に当てれば、結界が切れるまで待てる。水ぬれと避雷針を重ねて雷を落とす。',
    pool: 'tempest eel skater gunner tinker harpooner trickshot clown stormcaller mistweaver electrician magnetist thundersmith galvanist thunderbird sage hydromancer archer pikeman bannerman piper priest falconer librarian alchemist rebel warder warrior general',
    pick: 11,
    battle: {
      hp: 55,
      rounds: 1,
      forms: [
        foe(
          '嵐の見張り塔',
          'rook',
          450,
          [
            act('警鐘', 3, [gain('evade', 2), gain('ward', 3)]),
            act('矢の雨', 3, [hit(14, { times: 3 })]),
            act('落雷', 2, [hit(35, { element: 'bolt' })], true)
          ],
          { start: { barrier: 35, parry: 1 }, resist: ['physical'] }
        )
      ]
    }
  }),
  stage({
    id: '4-8',
    chapter: 3,
    name: '瀕死の逆襲',
    hint: '「罪の刻印」で受けたデバフが「雪辱」の威力を上げる。HPを半分まで減らし、背水も重ねて連続攻撃を放とう。',
    pool: 'gladiator ronin blackknight mercenary gravekeeper outlaw priest vanguard ranger marauder trickshot pikeman bandmaster shogun acrobat duelist brawler berserker matador warrior herbalist brewer nun phoenix fencer assassin maestro potter echoist fairy surgeon',
    pick: 12,
    battle: {
      hp: 70,
      rounds: 1,
      forms: [
        foe(
          '処刑斧',
          'axe',
          715,
          [
            act(
              '罪の刻印',
              2,
              [inflict('curse', 6), inflict('thirst', 6), inflict('sunder', 3)],
              true
            ),
            act('断罪', 2, [hit(42)]),
            act('とどめ', 4, [hit(50)])
          ],
          { start: { endure: 1 } }
        )
      ]
    }
  }),
  stage({
    id: '4-9',
    chapter: 3,
    name: '煮え立つ猛毒',
    hint: '「煮沸」は魔法なので沈黙で防げる。毒を感染で増やし、厄災と脆弱が重なる間にガス師で使い切ろう。',
    pool: 'gasman butcher librarian exorcist poisoner ratcatcher desertguide toxicologist oracle beekeeper lender reaver fletcher assassin snaker bogwitch pharmacist chronoburner hunter distiller plaguedoctor gardener torturer coroner wizard alchemist succubus clown medic acupuncturist rebel hermit yeti bellringer',
    pick: 12,
    battle: {
      hp: 50,
      rounds: 1,
      forms: [
        foe(
          '錬金釜',
          'cauldron',
          1880,
          [
            act('あく取り', 2, [inflict('poison', 6), inflict('venom', 3)]),
            act('煮沸', 3, [{ do: 'cleanse' }, heal(50)], true),
            act('噴きこぼれ', 3, [hit(18, { element: 'fire' }), inflict('peril', 3)], true)
          ],
          { start: { armor: 8, immunity: 1 } }
        )
      ]
    }
  }),
  stage({
    id: '4-10',
    chapter: 3,
    name: '目覚める石像',
    hint: '石化中は攻撃のダメージが半減する。目を覚ますまでに味方の力を蓄え、翼で払われる前に連続攻撃を叩き込もう。',
    pool: 'crusher avenger warrior valkyrie thief general knight monk coach gunner scout captain marauder axeman bodyguard ranger brawler herbalist surgeon shieldbearer smith phoenix courier acrobat juggler ronin drummer strategist miner fletcher outlaw priest herald stonecutter fairy locksmith piper bard potter',
    pick: 12,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe(
          '石翼の獣',
          'gargoyle',
          750,
          [
            act('石つぶて', 4, [hit(7, { times: 5 })]),
            act('翼払い', 3, [{ do: 'dispel' }, hit(22)]),
            act('石化の目', 2, [inflict('petrify', 3)], true)
          ],
          { start: { petrify: 3, armor: 6, guard: 6 } }
        )
      ]
    }
  }),
  stage({
    id: '4-11',
    chapter: 3,
    name: '再生の炎',
    hint: 'ゾンビなら祝福で倍になった回復もダメージになる。食いしばりでHPが1残っても、さらに攻撃を当てれば倒せる。',
    pool: 'salamander snowmaker valkyrie lightkeeper chaplain sunpriest monk necromancer warder healer skater frostsmith blizzard firebreather woodcutter priest seraph lamplighter bishop judge sage archer spiritist polaris icecarver piper maestro bandmaster assassin echoist oilman pyromancer locksmith ranger herald clockmaker surgeon illusionist weaver courier',
    pick: 13,
    battle: {
      hp: 64,
      rounds: 1,
      forms: [
        foe(
          '不死鳥',
          'phoenix',
          900,
          [
            act('火の粉', 3, [hit(16, { element: 'fire' }), inflict('burn', 3)], true),
            act('蘇生', 3, [heal(170), gain('endure', 1)], true),
            act('紅蓮の翼', 3, [hit(18, { times: 3, element: 'fire' })], true)
          ],
          { start: { grace: 99, regen: 99, endure: 2 }, weak: ['ice'], resist: ['fire'] }
        )
      ]
    }
  }),
  stage({
    id: '4-12',
    chapter: 3,
    name: '星を盗む者',
    hint: '「星巡り」の直後は敵のバフが増える。まとめて奪ってから、「大志」や海賊のようにバフの種類で威力が上がる技を使おう。',
    pool: 'hero pirate monarch sniper ranger swordsman juggler thief bodyguard mirrorist illusionist bard tinker chaplain valkyrie sage priest monk smuggler judge piper brawler drummer mentor scout locksmith falconer pikeman weaver warder herald shogun ninja assassin spellblade duelist paladin shieldbreaker exorcist hunter fencer contrarian changeling',
    pick: 13,
    battle: {
      hp: 62,
      rounds: 1,
      forms: [
        foe(
          '天球儀',
          'orrery',
          2300,
          [
            act('星巡り', 3, [gain('strength', 5), gain('might', 4), gain('radiance', 6)], true),
            act('光の環', 3, [hit(13, { times: 3, element: 'holy' }), { do: 'steal' }], true),
            act('星落とし', 3, [hit(32), inflict('stun', 1)])
          ],
          { start: { guard: 8, ward: 8, parry: 1, endure: 1 } }
        )
      ]
    }
  }),
  stage({
    id: '4-13',
    chapter: 3,
    name: '彗星の尾',
    hint: 'とげや反撃は発数が多いほど危険。炎が弱点なので、油まみれと弱点露出を重ねて大きな一撃を狙おう。',
    pool: 'firekeeper swordsman brewer spiritist priest spellblade sage oilman monk ranger poisoner woodcutter comet pyromancer salamander thornknight firebreather bishop elementalist healer dollmaker assassin weaver medic exorcist archer warder surgeon courier bodyguard yogi herald vampire sniper scout scribe bellringer echoist beastmaster general acupuncturist knight',
    pick: 13,
    battle: {
      hp: 64,
      rounds: 1,
      forms: [
        foe(
          '彗星クラゲ',
          'comet',
          1520,
          [
            act('流星群', 3, [hit(8, { times: 3, element: 'ice' }), inflict('frostbite', 1)], true),
            act('凍る尾', 3, [hit(14, { element: 'ice' }), inflict('haze', 2)], true),
            act('氷の核', 3, [gain('veil', 3), heal(120)], true)
          ],
          { start: { thorns: 4, counter: 5, barrier: 35 }, weak: ['fire'], resist: ['ice'] }
        )
      ]
    }
  }),
  stage({
    id: '4-14',
    chapter: 3,
    name: '逆さの砂時計',
    hint: '敵に時止めがかかっている間はデバフも長持ちする。2周目に威力の伸びる竜騎士や隕石術師にバフを集めよう。',
    pool: 'comet dragoon oilman cavalry mentor pyromancer ronin gardener beastmaster clockmaker yogi samurai icecarver assassin warrior saint friar scribe sage ranger priest spiritist bannerman shieldbreaker surgeon falconknight avenger frostsmith general mime drummer strategist thief outlaw librarian stormcaller weaver woodcutter flamesmith executioner duelist courier',
    pick: 10,
    battle: {
      hp: 68,
      rounds: 2,
      forms: [
        foe(
          '砂時計の番人',
          'hourglass',
          1700,
          [
            act('砂の静寂', 2, [gain('stop', 3), gain('guard', 2)], true),
            act('砂嵐', 2, [hit(23), inflict('blind', 2)]),
            act('巻き戻し', 3, [heal(140), { do: 'dispel' }], true),
            act('時の刃', 2, [hit(40)])
          ],
          { start: { endure: 2, immunity: 1 } }
        )
      ]
    }
  }),
  stage({
    id: '4-15',
    chapter: 3,
    name: '黒い太陽',
    hint: '「日食」は闇の最初の1発を3倍にする。敵の加護を先に使い切らせてから、祓魔師で日食と弱点露出を移そう。',
    pool: 'oracle shade blackknight batkeeper warlock stormcaller exorcist spellblade astronomer shogun gunner herald knight bogwitch necromancer sunpriest oilman smuggler captain sentinel stargazer executioner summoner vampire bodyguard weaver outlaw ranger scribe echoist pikeman armorsmith mentor changeling courier potter scout beastmaster hermit nun surgeon archer alchemist general contrarian piper miner',
    pick: 14,
    battle: {
      hp: 70,
      rounds: 1,
      forms: [
        foe(
          '黒い太陽',
          'eclipse',
          1800,
          [
            act(
              '欠けゆく月',
              2,
              [inflict('eclipse', 1), inflict('expose', 3), inflict('peril', 4)],
              true
            ),
            act('黒い光', 3, [hit(15, { element: 'dark' }), gain('veil', 1)], true),
            act('日没', 3, [{ do: 'cleanse' }, { do: 'dispel' }, inflict('insomnia', 3)], true),
            act('夜明け', 3, [hit(44, { element: 'holy' })], true)
          ],
          { start: { ward: 5, barrier: 40, immunity: 1 }, weak: ['dark'], resist: ['holy'] }
        )
      ]
    }
  }),
  stage({
    id: '4-16',
    chapter: 3,
    name: '最後の審判',
    hint: '回避、食いしばり、加護はまとめて奪える。「審判」の直後なら光の剣までに3人動ける。',
    pool: 'valkyrie gunner batkeeper poisoner sage priest thief mentor brawler twins judge glazier tinker archer lancer astronomer pikeman cavalry berserker monk paladin swordsman fortuneteller ranger shogun witch knight warrior pharmacist snaker bard clockmaker warlock assassin acrobat stormcaller alchemist warder dancer echoist piper captain herbalist falconer librarian thunderbird illusionist frostsmith blizzard skater pyromancer shieldbreaker hunter executioner firekeeper shade herald snowmaker strategist reaper comet scribe hexer miner spiritist',
    pick: 15,
    battle: {
      hp: 75,
      rounds: 1,
      forms: [
        foe(
          '六翼の天使',
          'seraph',
          1600,
          [
            act('審判', 3, [{ do: 'dispel' }, inflict('judgment', 1)], true),
            act('光の剣', 3, [hit(18, { element: 'holy' }), gain('guard', 3)], true),
            act('六連星', 3, [hit(7, { element: 'holy', times: 6 })], true),
            act('天の門', 3, [heal(200), gain('endure', 2)], true)
          ],
          { start: { evade: 2, endure: 2, immunity: 2 }, resist: ['holy'] }
        )
      ]
    }
  }),
  stage({
    id: '5-1',
    chapter: 4,
    name: '万象王',
    hint: '最初の20人でも勝てる。殻で力を蓄え、鏡のバフを奪う。霧散は沈黙で防ぎ、根には貫通と聖を重ねる。最後は万象を遅らせよう。',
    pool: units.map((unit) => unit.id).join(' '),
    pick: 20,
    first:
      'falconer monk coach juggler thief priest librarian swordsman oilman firebreather pyromancer locksmith judge sage hero fortuneteller gravitist mentor twins berserker',
    battle: {
      hp: 125,
      rounds: 1,
      forms: [
        foe(
          '第一相・殻',
          'omega-shell',
          60,
          [
            act('殻の雨', 3, [hit(12, { times: 2 })]),
            act('脱皮', 2, [{ do: 'dispel' }, gain('thorns', 3)])
          ],
          { start: { cap: 99, thorns: 2, evade: 2 } }
        ),
        foe(
          '第二相・鏡',
          'omega-mirror',
          105,
          [
            act('万の光', 3, [hit(24, { element: 'bolt' })], true),
            act('写し取り', 2, [{ do: 'steal' }], true)
          ],
          { start: { reflect: 2, guard: 6 } }
        ),
        foe(
          '第三相・霧',
          'omega-mist',
          120,
          [
            act('霧散', 3, [{ do: 'dispel' }, gain('evade', 2)], true),
            act('霧の爪', 2, [hit(16, { times: 2 })])
          ],
          { start: { evade: 4 }, weak: ['fire'], resist: ['physical'] }
        ),
        foe(
          '第四相・根',
          'omega-root',
          225,
          [
            act('根しばり', 2, [inflict('vulnerable', 3), inflict('poison', 6)]),
            act('吸い上げ', 3, [{ do: 'dispel' }, heal(80)], true)
          ],
          { start: { barrier: 60 }, weak: ['fire', 'holy'] }
        ),
        foe(
          '終相・万象王',
          'omega',
          400,
          [
            act('万象', 3, [{ do: 'dispel' }, inflict('weak', 2)], true),
            act('終焉', 3, [hit(150)])
          ],
          { start: { immunity: 1, thorns: 8 } }
        )
      ]
    }
  })
]
