import bestTurnsFound from './best-turns.json' with { type: 'json' }
import type { Battle, EnemyAct, EnemyForm, Op } from './engine.ts'
import { gain, heal, hit, inflict, units } from './units.ts'

export type Stage = {
  id: string
  chapter: number
  name: string
  /** What the stage is about, said before the battle without giving the answer away. */
  lead: string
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
  { name: '順番', text: '全員が出る。並べる順番だけを考える' },
  { name: '状態', text: '敵にもクセがある。状態どうしのかみ合わせを読む' },
  { name: '選抜', text: '控えから選んで組む。いらない人を見抜く' },
  { name: '軍勢', text: '大人数。いくつかの作戦をひとつの列に編む' },
  { name: '決戦', text: '100人から20人。答えはひとつではない' }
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
    name: 'はじめての列',
    lead: '左から順に1人ずつ動く。3人で1回ずつ、それだけで倒しきろう。',
    hint: '強化も弱体も、かけたあとの攻撃にしか効かない。',
    pool: 'warrior priest wizard',
    battle: { hp: 30, rounds: 1, forms: [foe('スライム', 'slime', 48)] }
  }),
  stage({
    id: '1-2',
    chapter: 0,
    name: '3倍の使いどころ',
    lead: '「次の攻撃」は、技ひとつぶん。何発の技でも、まるごと3倍になる。',
    hint: '戦士は12。剣士は5×3で15。ためるは、大きいほうに。',
    pool: 'warrior swordsman mentor priest',
    battle: { hp: 30, rounds: 1, forms: [foe('大スライム', 'slime', 112)] }
  }),
  stage({
    id: '1-3',
    chapter: 0,
    name: '敵の番',
    lead: '敵も数手ごとに動く。列のあいだの印が、敵の番。',
    hint: '障壁は、なぐられる前に。強化が切れる前に、攻撃も終える。',
    pool: 'warrior lancer priest shieldbearer',
    battle: { hp: 24, rounds: 1, forms: [foe('小鬼', 'imp', 45, [act('こん棒', 2, [hit(26)])])] }
  }),
  stage({
    id: '1-4',
    chapter: 0,
    name: '一発ごとに',
    lead: '「力」と「鎧くだき」は1発ごとに足される。発数が多いほど得をする。',
    hint: '足し算を先に、かけ算をあとに。',
    pool: 'monk warrior strategist armorsmith priest',
    battle: { hp: 30, rounds: 1, forms: [foe('鎧かぶと', 'armor', 130)] }
  }),
  stage({
    id: '1-5',
    chapter: 0,
    name: '毒は待つほど',
    lead: '毒は毎手はたらく。攻撃とは逆に、早いほど得をする。',
    hint: '毒が大きいうちに倍にする。脆弱は毒にも効く。',
    pool: 'warrior wizard poisoner pharmacist snaker',
    battle: { hp: 30, rounds: 1, forms: [foe('大きのこ', 'mushroom', 130)] }
  }),
  stage({
    id: '1-6',
    chapter: 0,
    name: '門番',
    lead: 'ここまでのおさらい。守り、足し算、かけ算を1列に。',
    hint: '敵の一撃は4手目。そこまでに何を済ませておくか。',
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
    id: '2-1',
    chapter: 1,
    name: '寝た子を起こすな',
    lead: '眠った敵は動かない。ただし、なぐれば起きる。',
    hint: '眠りの2倍は1発目だけ。1発が重い技で起こす。',
    pool: 'monk hypnotist priest crusher wizard mentor',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('人食い狼', 'wolf', 420, [act('かみつき', 2, [hit(20)])])]
    }
  }),
  stage({
    id: '2-2',
    chapter: 1,
    name: '雷の通り道',
    lead: '武器に雷がつけば、物理でもあり雷でもある。',
    hint: '両方の条件にあてはまる攻撃は、両方の倍率をもらえる。',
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
    name: '当たらない',
    lead: '回避は1発ごとに1つ減る。はがすか、無視するか。',
    hint: '重い一撃は、よけられなくなってから。',
    pool: 'berserker juggler mentor priest falconer archer',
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
    name: '金剛の体',
    lead: '1発で20までしか通らない。毒や爆弾は攻撃ではない。',
    hint: '脆弱は爆弾にも効く。爆発する手に重ねる。',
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
    name: '奪う',
    lead: '敵の強化は、消すことも、奪うこともできる。',
    hint: '奪うなら、敵がいちばん強くなった直後。',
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
    name: '病のるつぼ',
    lead: '弱体の「種類」が力になる技がある。',
    hint: '種類をふやす人を先に、数える人をあとに。',
    pool: 'ninja plaguedoctor witch beekeeper pyromancer torturer twins',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('沼の主', 'toad', 150, [act('のみこみ', 3, [hit(18)])])]
    }
  }),
  stage({
    id: '2-7',
    chapter: 1,
    name: 'あべこべ',
    lead: '敵は弱体をばらまいてくる。それは、だれのもの？',
    hint: '受けた弱体は、移せば武器になる。',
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
    lead: '宣告は残りHPを半分にする。HPが多いうちほど得。',
    hint: '宣告がとどくまで時間をかせぎ、残りを一気に。',
    pool: 'reaper warrior mentor priest gravitist strategist twins shieldbearer',
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('首なし騎士', 'dullahan', 360, [act('首狩り', 3, [hit(40)])])]
    }
  }),
  stage({
    id: '3-1',
    chapter: 2,
    name: '四つの席',
    lead: 'ここからは控えがいる。8人から4人。全部の作戦は入らない。',
    hint: '足し算とかけ算、どちらかに寄せる。',
    pool: 'warrior monk stormcaller priest sage strategist mentor wizard',
    pick: 4,
    battle: {
      hp: 30,
      rounds: 1,
      forms: [
        foe('からくり兵', 'scarecrow', 150, [act('回転のこぎり', 3, [hit(20)])], {
          resist: ['bolt']
        })
      ]
    }
  }),
  stage({
    id: '3-2',
    chapter: 2,
    name: '傷口',
    lead: '出血は、攻撃が当たるたびにひらく。',
    hint: '出血をふやして、発数で一気に使い切る。',
    pool: 'warrior swordsman juggler executioner hunter beekeeper pharmacist twins armorsmith',
    pick: 5,
    battle: {
      hp: 30,
      rounds: 1,
      forms: [foe('岩とかげ', 'lizard', 150, [act('しっぽ', 3, [hit(12), gain('guard', 2)])])]
    }
  }),
  stage({
    id: '3-3',
    chapter: 2,
    name: '治る敵',
    lead: 'この敵は自分で治る。その力を、逆手にとれるか。',
    hint: 'ゾンビにすれば、回復はダメージになる。聖も2倍。',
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
    name: '傷ほど強く',
    lead: 'HPは、残すためではなく使うためにある。',
    hint: '半分を切ってからが本番。倒れる一撃だけは食いしばる。',
    pool: 'gladiator berserker warlock gravekeeper phoenix avenger priest mentor healer twins',
    pick: 6,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe('闘技場の主', 'ogre', 400, [
          act('連続パンチ', 2, [hit(9, { times: 2 })]),
          act('渾身', 2, [hit(45)])
        ])
      ]
    }
  }),
  stage({
    id: '3-5',
    chapter: 2,
    name: '止まった時計',
    lead: '蜘蛛は3匹。強化は3手で切れるが、時間が止まれば減らない。',
    hint: '先に重ねて、止めて、そのあいだに3回攻める。',
    pool: 'warrior swordsman duelist lancer monk priest beastmaster clockmaker bard wizard knight',
    pick: 7,
    battle: {
      hp: 40,
      rounds: 1,
      forms: [
        foe('朝の蜘蛛', 'spider', 60, [act('糸', 3, [hit(8)])]),
        foe('昼の蜘蛛', 'spider', 75, [act('毒牙', 3, [hit(10), inflict('poison', 4)])]),
        foe('夜の蜘蛛', 'spider', 75, [act('毒牙', 2, [hit(12), inflict('poison', 4)])])
      ]
    }
  }),
  stage({
    id: '3-6',
    chapter: 2,
    name: '鏡の館',
    lead: '属性つき攻撃は、はね返される。鏡は何枚ある？',
    hint: '鏡は割るだけでなく、持ち主を変えられる。',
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
    name: '二周目',
    lead: '同じ列を2回くり返す。最後の人の次は、最初の人。',
    hint: '列は輪になっている。終わりにかけた強化は、2周目の頭に効く。',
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
    lead: '首は1本ずつ、ちがう体で襲ってくる。弱体は次の首に残らない。',
    hint: '味方の強化は首が替わっても残る。大技の余りは次に届かない。',
    pool: 'swordsman monk priest strategist wizard mentor cryomancer pyromancer sage twins knight bard warrior bomber',
    pick: 8,
    battle: {
      hp: 45,
      rounds: 1,
      forms: [
        foe('石の首', 'hydra-stone', 35, [act('頭突き', 3, [hit(16)])], { start: { cap: 99 } }),
        foe('炎の首', 'hydra-fire', 60, [act('炎の息', 2, [hit(18, { element: 'fire' })], true)], {
          weak: ['ice'],
          resist: ['fire']
        }),
        foe('王の首', 'hydra-king', 100, [act('丸のみ', 2, [hit(26)])])
      ]
    }
  }),
  stage({
    id: '4-1',
    chapter: 3,
    name: '十人の列',
    lead: '24人から10人。役割のちがう作戦を2つ、つなげる。',
    hint: '前半は時間のかかる仕込み、後半は短い強化と大技。',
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
    name: '夜の行列',
    lead: '36人から12人。敵は弱体をまき、強化をはぎとる。',
    hint: '強化をはがされる手を数えて、その直後から組み立てる。',
    pool: 'warrior swordsman monk ninja duelist gunner berserker spellblade wizard warlock sage spiritist flamesmith oilman pyromancer priest strategist mentor fortuneteller twins bard dancer beastmaster locksmith plaguedoctor toxicologist gasman bomber pharmacist exorcist friar saint illusionist hypnotist contrarian thief',
    pick: 12,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe(
          '夜の案内人',
          'ghost',
          150,
          [
            act('まやかし', 2, [gain('evade', 3)], true),
            act('夜風', 2, [hit(14, { element: 'dark' }), { do: 'dispel' }], true)
          ],
          { start: { evade: 4 } }
        ),
        foe(
          '夜の女王',
          'lich',
          620,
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
    name: '巡礼',
    lead: '40人から10人、2周。輪になった列を回しつづける。',
    hint: 'ためて増える力は2周目に化ける。1周目は生きのびる。',
    pool: 'warrior swordsman monk dragoon duelist juggler shieldbreaker avenger lancer axeman wizard stormcaller hydromancer sage electrician thundersmith priest bannerman strategist drummer mentor twins bard clockmaker cook poisoner snaker pharmacist chronoburner gardener torturer knight shieldbearer friar thornknight dollmaker phoenix healer petrifier gravitist',
    pick: 10,
    battle: {
      hp: 60,
      rounds: 2,
      forms: [
        foe(
          '歩く城',
          'castle',
          320,
          [
            act('砲撃', 3, [hit(18)]),
            act('城門をとじる', 3, [gain('barrier', 80)]),
            act('一斉砲撃', 3, [hit(14, { times: 2 })])
          ],
          { start: { guard: 6, barrier: 40 } }
        ),
        foe('城のあるじ', 'king', 950, [
          act('王の剣', 3, [hit(30)]),
          act('勅令', 3, [{ do: 'dispel' }, inflict('fear', 2)], true)
        ])
      ]
    }
  }),
  stage({
    id: '4-4',
    chapter: 3,
    name: '前夜',
    lead: '62人から15人。竜は倒れても、もう一度立ち上がる。一度目に全部を使い切らないこと。',
    hint: '倍率は、種類のちがうものを重ねるほどふくらむ。',
    pool: 'warrior swordsman monk berserker samurai ninja pirate lancer assassin gladiator dragoon duelist juggler spellblade executioner gunner hunter wizard pyromancer cryomancer stormcaller hydromancer oilman sage paladin warlock necromancer summoner spiritist elementalist flamesmith thundersmith vampire poisoner pharmacist bomber chronoburner plaguedoctor torturer reaper priest bard dancer strategist mentor fortuneteller twins drummer beastmaster clockmaker hero knight shieldbearer healer friar phoenix hypnotist contrarian petrifier exorcist changeling thief',
    pick: 15,
    battle: {
      hp: 70,
      rounds: 1,
      forms: [
        foe(
          '灰の竜',
          'dragon',
          340,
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
          1100,
          [
            act('咆哮', 2, [gain('might', 4), inflict('fear', 1)]),
            act('終の息', 3, [hit(45, { element: 'fire' })], true)
          ],
          { weak: ['ice'], resist: ['fire'], start: { guard: 5 } }
        )
      ]
    }
  }),
  stage({
    id: '5-1',
    chapter: 4,
    name: '百人の順番',
    lead: '100人から20人。万象王は五つの相をもつ。ひとつの必殺技では、ひとつの相しか越えられない。',
    hint: '相がひとつ替わるたび、敵の弱体も攻撃の残りも消える。味方の強化は残るが、敵がはがしに来る。4人で1相が目安。',
    pool: units.map((unit) => unit.id).join(' '),
    pick: 20,
    first:
      'warrior swordsman monk berserker samurai ninja archer lancer axeman pirate wizard pyromancer cryomancer stormcaller sage priest bard mentor knight healer',
    battle: {
      hp: 80,
      rounds: 1,
      forms: [
        foe(
          '第一相・殻',
          'omega-shell',
          65,
          [
            act('殻の雨', 3, [hit(12, { times: 2 })]),
            act('脱皮', 2, [{ do: 'dispel' }, gain('thorns', 3)])
          ],
          { start: { cap: 99, thorns: 2, evade: 2 } }
        ),
        foe(
          '第二相・鏡',
          'omega-mirror',
          110,
          [
            act('万の光', 2, [hit(24, { element: 'bolt' })], true),
            act('写し取り', 2, [{ do: 'steal' }], true)
          ],
          { start: { reflect: 2, guard: 6 } }
        ),
        foe(
          '第三相・霧',
          'omega-mist',
          145,
          [
            act('霧散', 2, [{ do: 'dispel' }, gain('evade', 2)], true),
            act('霧の爪', 2, [hit(16, { times: 2 })])
          ],
          { start: { evade: 4 }, weak: ['fire'], resist: ['physical'] }
        ),
        foe(
          '第四相・根',
          'omega-root',
          290,
          [
            act('根しばり', 2, [inflict('vulnerable', 3), inflict('poison', 6)]),
            act('吸い上げ', 2, [{ do: 'dispel' }, heal(80)], true)
          ],
          { start: { barrier: 60 }, weak: ['fire', 'holy'] }
        ),
        foe(
          '終相・万象王',
          'omega',
          540,
          [
            act('万象', 2, [{ do: 'dispel' }, inflict('weak', 2)], true),
            act('終焉', 3, [hit(150)])
          ],
          { start: { immunity: 1, thorns: 8 } }
        )
      ]
    }
  })
]
