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
  { name: '風の草原', text: '全員の行動順を決めて、1周で敵を倒す。' },
  { name: '霧の森', text: '敵の行動に合わせて、強化と弱体を組み合わせる。' },
  { name: '地下迷宮', text: '面ごとに戦う味方を選び、行動順を決める。' },
  { name: '竜の砦', text: '最大15人で、HPの高い敵や複数の敵と戦う。' },
  { name: '星の玉座', text: '1周で5つの姿をすべて倒す。' }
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
    lead: '左から1人ずつ行動する。3手以内に敵を倒す。',
    hint: '強化と弱体は、かけた後の攻撃にだけ効く。',
    pool: 'warrior priest wizard',
    battle: { hp: 30, rounds: 1, forms: [foe('スライム', 'slime', 48)] }
  }),
  stage({
    id: '1-2',
    chapter: 0,
    name: '3倍の攻撃',
    lead: '「ためる」の次が3発の攻撃なら、3発ともダメージが3倍になる。',
    hint: '戦士は威力12、剣士は5×3発で合計15。「ためる」は合計が大きい方に使う。',
    pool: 'warrior swordsman mentor priest',
    battle: { hp: 30, rounds: 1, forms: [foe('ファングボア', 'boar', 112)] }
  }),
  stage({
    id: '1-3',
    chapter: 0,
    name: '敵の番',
    lead: '2人目と4人目の後に小鬼が攻撃する。赤いカードを選ぶと技の効果がわかる。',
    hint: '小鬼の攻撃までに障壁を張る。攻撃力アップが続く3手の間に2人とも攻撃する。',
    pool: 'warrior lancer priest shieldbearer',
    battle: { hp: 24, rounds: 1, forms: [foe('小鬼', 'imp', 45, [act('こん棒', 2, [hit(26)])])] }
  }),
  stage({
    id: '1-4',
    chapter: 0,
    name: '連続攻撃の威力',
    lead: '「力」と「鎧くだき」は、攻撃1発ごとの威力に加わる。',
    hint: '攻撃力アップは「力」と「鎧くだき」を足した後の威力を2倍にする。',
    pool: 'monk warrior strategist armorsmith priest',
    battle: { hp: 30, rounds: 1, forms: [foe('鎧かぶと', 'armor', 130)] }
  }),
  stage({
    id: '1-5',
    chapter: 0,
    name: '毒と猛毒',
    lead: '毒と猛毒は、かけた次の手から毎手ダメージを与える。',
    hint: '毒の強さは毎手1ずつ減るので、早めに倍にする。脆弱で毒のダメージも2倍になる。',
    pool: 'warrior wizard poisoner pharmacist snaker',
    battle: { hp: 30, rounds: 1, forms: [foe('大きのこ', 'mushroom', 130)] }
  }),
  stage({
    id: '1-6',
    chapter: 0,
    name: '門番オーガ',
    lead: '大なぎ払いの威力は40。味方のHPを上回る。',
    hint: '4手目の大なぎ払いに守備アップを合わせる。騎士が攻撃すると「ためる」も消費する。',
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
    name: '眠りと攻撃',
    lead: '眠った敵は行動できない。攻撃が当たると目を覚ます。',
    hint: '眠りでダメージが2倍になるのは最初の1発だけ。1発の威力が高い技を使う。',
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
    name: '雷付与',
    lead: '雷を付与した物理攻撃は、雷属性の攻撃にもなる。',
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
    lead: '幽霊の回避は6回分。「うらみ」を使うたびに2回分増える。',
    hint: '必中なら回避が残っていても当たる。威力の高い攻撃を必中の間に使う。',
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
    name: '金剛の防御',
    lead: '金剛で攻撃のダメージは1発20まで。爆弾に上限はない。',
    hint: '爆弾を仕掛けてから4手後、敵が脆弱なら爆発のダメージが2倍になる。',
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
    lead: '王は守備アップに加え、2手目に攻撃力アップと力を得る。',
    hint: '「王の号令」の直後なら、3種類の強化をまとめて奪える。',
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
    name: '弱体の種類',
    lead: '敵の弱体の種類が多いほど、疫病と忍者が与えるダメージが増える。',
    hint: '同じ弱体を重ねても種類は増えない。複数の弱体が残っている間に忍者で攻撃する。',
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
    name: 'のろい面の呪詛',
    lead: '2手目の呪詛で、味方は脱力・脆弱・鎧くだきを受ける。',
    hint: '呪詛で受けた弱体は敵に移せる。脆弱と鎧くだきで、その後の攻撃のダメージが増える。',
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
    lead: '死の宣告は5手後に敵の残りHPを半分にする。',
    hint: '敵の攻撃を遅らせて、宣告の発動を待つ。威力の高い攻撃は発動後に使う。',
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
    name: '4人の編成',
    lead: '「編成」で味方を交代できる。歯車の衛兵は雷に強い。',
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
    lead: '出血中は攻撃が1発当たるたびに追加ダメージが入る。',
    hint: '出血を重ねてから倍にし、発数の多い技で攻撃する。',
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
    name: '千年樹の回復',
    lead: '千年樹は毎手HPを4、「大樹のめぐみ」でさらに45回復する。',
    hint: 'ゾンビ状態の敵は回復がダメージに変わり、聖属性の攻撃で受けるダメージも2倍になる。',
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
    lead: '味方のHPを消費する技と、HPが減るほど強くなる技がある。',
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
    lead: '蜘蛛を1匹倒すと次の蜘蛛が現れる。味方の強化は残る。',
    hint: '時止めの間は攻撃力アップや狂化の残り手数が減らない。強化を重ねて、続けて攻撃する。',
    pool: 'warrior swordsman duelist lancer monk priest beastmaster clockmaker bard wizard knight',
    pick: 7,
    battle: {
      hp: 40,
      rounds: 1,
      forms: [
        foe('朝の蜘蛛', 'spider', 60, [act('糸', 3, [hit(8)])]),
        foe('昼の蜘蛛', 'spider-noon', 75, [act('毒牙', 3, [hit(10), inflict('poison', 4)])]),
        foe('夜の蜘蛛', 'spider-night', 75, [act('毒牙', 2, [hit(12), inflict('poison', 4)])])
      ]
    }
  }),
  stage({
    id: '3-6',
    chapter: 2,
    name: '属性攻撃の反射',
    lead: '敵は最初から3回分の反射を持ち、「鏡をはる」で2回増やす。',
    hint: '反射は敵の強化の一つ。奪えば、敵の光線を反射できる。',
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
    lead: '列の最後まで進むと、先頭から同じ順で2周目が始まる。',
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
    lead: '石、炎、王の順に首を倒す。弱体は次の首に引き継がれない。',
    hint: '味方の強化は次の首にも使える。連続攻撃は首を倒した時点で終わる。',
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
    name: '山の巨人',
    lead: '6手目に脱力を受け、9手目に威力60の大岩落としが来る。',
    hint: '発動に数手かかる技は前半に使う。後半は攻撃役の直前に強化をまとめる。',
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
    name: '強化の解除',
    lead: '2体とも、2回目の行動で味方の強化をすべて消す。',
    hint: '「夜風」と「夜のとばり」の直後なら、次に強化を消されるまで4手使える。',
    pool: 'warrior swordsman monk ninja duelist gunner berserker spellblade wizard warlock sage spiritist flamesmith oilman pyromancer priest strategist mentor fortuneteller twins bard dancer beastmaster locksmith plaguedoctor toxicologist gasman bomber pharmacist exorcist friar saint illusionist hypnotist contrarian thief',
    pick: 12,
    battle: {
      hp: 60,
      rounds: 1,
      forms: [
        foe(
          '夜の案内人',
          'guide',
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
    name: '歩く城と城主',
    lead: '歩く城は障壁を張り、城のあるじは味方の強化を消す。',
    hint: '「力」は手数が経っても減らない。「勅令」を防げば、1周目に増やした分が2周目も残る。',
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
        foe('城のあるじ', 'castellan', 950, [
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
    lead: '灰の竜を倒すと、HP1100の目ざめた竜が現れる。',
    hint: '種類の違う強化の倍率は掛け合わせる。「ためる」と「会心」なら次の攻撃は3×2で6倍になる。',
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
    name: '万象王',
    lead: '万象王は5つの姿を持つ。変身すると敵の弱体は消え、連続攻撃も終わる。',
    hint: '1つの姿を倒す目安は4手。味方の強化は次の姿に持ち越せる。敵に消されたり奪われたりする前に攻撃する。',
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
