import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { skillText } from '#/lib/buff-de-buff/describe'
import { finalStrike } from '#/lib/buff-de-buff/engine'
import { ownStatuses } from '#/lib/buff-de-buff/lineup-effects'
import { playTap } from '#/lib/buff-de-buff/sound'
import {
  type StatusId,
  statuses,
  statusFamilies,
  statusIds,
  statusKindNames
} from '#/lib/buff-de-buff/statuses'
import { getUnit, ofRole, type Role, roles, units } from '#/lib/buff-de-buff/units'
import { Icon, StatusIcon } from './icon'
import { UnitDetail } from './parts'
import { FoePortrait, Sprite } from './sprite'

type Cast = { units?: string[]; foes?: string[]; marks?: StatusId[] }

/** Every rule, and who stands in its picture. */
const rules: { topic: string; text: ReactNode; cast: Cast }[] = [
  {
    topic: '勝利条件',
    text: `指定の周回数以内に敵をすべて倒す。最後のターンに毒などが発動した後も敵が残ると、防げない「${finalStrike.name}」で味方が全滅する。途中でも味方のHPが0になれば敗北。`,
    cast: { units: ['warrior', 'priest', 'wizard'], foes: ['slime'] }
  },
  {
    topic: '面の進め方',
    text: '1-1から順に、勝つと次の面に進める。クリアした面には何度でも挑戦できる。',
    cast: { foes: ['imp', 'boar', 'ogre'] }
  },
  {
    topic: '出撃（β版）',
    text: '30段の道を進み、10段ごとに待つボスを倒す。行き先は段ごとに、道がつながっている方から選ぶ。敵はボスも着くまでわからず、地図でマスを選ぶと弱点だけがわかる。勝つたびにLvが1上がって最大HPが増え、最後まで効く形見を1つ選べる。Lvが上がっても、技の威力は変わらない。「休息」と「仲間」では戦わない。休息では最大HPの30%が回復し、仲間では1人が加わる。敵を倒しきれないと「重い一撃」を受け、編成と行動順を変えて次の周へ進む。周に限りはないが、2周ごとに敵の攻撃が1発ずつ増える。「この後の1ターンにつき」と書かれた技は、その周の残りだけを数える。減ったHPは次の戦いに持ち越し、なくなるとそこで終わる。',
    cast: { units: ['shieldbearer', 'priest', 'warrior'], foes: ['wolf'] }
  },
  {
    topic: '編成',
    text: '味方を選ぶと技を確認できる。第3章からは「編成」で戦う味方を選べる。',
    cast: { units: ['warrior', 'wizard', 'poisoner', 'priest', 'knight'] }
  },
  {
    topic: 'バフ・デバフ',
    text: '上向きの緑の枠はバフ（有利な効果）。下向きの紫の枠はデバフ（不利な効果）。味方はHPもバフ・デバフも全員で共有する。',
    cast: { marks: ['might', 'vulnerable'] }
  },
  {
    topic: '敵の行動',
    text: '赤いカードは敵の行動予定。編成中は敵も味方も最後まで生き残ると仮定し、行動の遅れや形態の変化も反映する。',
    cast: { foes: ['armor'] }
  },
  {
    topic: '効果の範囲',
    text: 'カード右上の印は、その技でかけるバフ・デバフ。カードの下の顔は、その時点で行動する側に効果をかけている人。枠の緑はバフ、紫はデバフ。暗い顔の効果は、その行動では使われない。かけた人がいない効果は、印で出る。味方を動かすと、その技が誰の役に立つかを一言で伝える。カードを選ぶと、矢印から線の先まで効果が続く。その効果が実際に働く技には星が付く。種類が合わず1.5倍にとどまる技では、星が小さい。線の上の「+2」は、そこで残りターン数が2増える印。味方の技に影響する敵の状態は、技の詳細で確認できる。',
    cast: { units: ['priest', 'swordsman', 'archer', 'monk'] }
  },
  {
    topic: '流れ',
    text: '「流れ」を開くと、味方と敵の技が行動する順に縦に並ぶ。技の下には、行動時にかかっているバフ・デバフと、その技に影響する相手側のものが並ぶ。連続攻撃では、その効果が最初に働いたときの数を示す。印を選ぶと詳細がわかる。',
    cast: { units: ['lancer'], foes: ['imp'] }
  },
  {
    topic: '次の3人',
    text: '技を使った味方の次から、行動順に3人を数える。攻撃しない味方も含む。敵のカードは数えない。',
    cast: { units: ['priest', 'samurai', 'knight', 'wizard'] }
  },
  {
    topic: '並べ替え',
    text: '味方をドラッグして重ねると位置が入れ替わる。2人の間に移すには、その隙間に置く。左右の矢印キーでも移動できる。',
    cast: { units: ['mentor', 'swordsman'] }
  },
  {
    topic: '戦闘開始',
    text: '「戦う」で先頭から1人ずつ行動する。編成と行動順が同じなら結果は毎回同じ。',
    cast: { units: ['hero'], foes: ['ogre'] }
  },
  {
    topic: '1ターンの流れ',
    text: '味方1人の番が1ターン。続く敵の行動も同じターンに含む。「守備アップ」はかけた直後の物理攻撃にも効く。初めてかけた次のターンから、ターンの終わりに「城壁」や毒などが発動し、残りターン数が減る。',
    cast: { marks: ['guard', 'rampart', 'poison'] }
  },
  {
    topic: '印の数字',
    text: '数字は残りターン数、残り回数、毒や障壁などの数のいずれか。「戦神の恩寵」の「残り3人分」は、その味方の番を含めて残り3ターン。同じバフやデバフを重ねると数字が増える。技で延長できるのは残りターン数だけで、毒や出血の数は増えない。毒は毎ターン、出血は攻撃を受けるたびに1減る。力や鎧くだきなど「永続」のものは、ターンが進んでも使っても減らず、解除されるまで続く。',
    cast: { marks: ['might', 'barrier', 'haste'] }
  },
  {
    topic: 'ダメージ',
    text: '「力」や「鎧くだき」などで威力を増減してから倍率をかけ、小数点以下を切り捨てて最低1とする。最後に装甲、障壁の順でダメージを減らす。戦闘後のカードの数字は直接攻撃の合計。毒や反撃などを含む内訳は、カードか「流れ」を開くとわかる。',
    cast: { units: ['berserker'], foes: ['armor'] }
  },
  {
    topic: '連続攻撃',
    text: `剣士の技は${skillText(getUnit('swordsman').ops)}。「ためる」や「会心」は3回すべてに効き、回避は1回ごとに減る。`,
    cast: { units: ['swordsman'], foes: ['wasp'] }
  },
  {
    topic: '攻撃の種類',
    text: '攻撃は物理、魔法、精神の3種類。炎や氷などの違いは見た目だけで、ダメージには関係しない。「戦神の恩寵」は物理、「古の叡智」と「水ぬれ」は魔法、「魂の呼び声」と「動揺」は精神のダメージを2倍にし、ほかの種類のダメージも1.5倍にする。2種類以上を兼ねる攻撃には、それぞれのバフとデバフがすべて効く。',
    cast: { units: ['warrior', 'pyromancer', 'bishop'], marks: ['might', 'arcana', 'psyche'] }
  },
  {
    topic: '呪文',
    text: '名前に「（呪文）」と付く技は、沈黙していると使えない。魔法攻撃の技のほか、回復やバフの技にも呪文がある。精神攻撃だけの技は、沈黙していても使える。',
    cast: { units: ['librarian', 'cryomancer'], marks: ['silence'] }
  },
  {
    topic: '弱点',
    text: '戦場に「弱点 魔法」のように出る。その種類の攻撃はダメージが2倍になる。兼ねている種類がどちらも弱点でも、4倍にはならない。形態ごとに違い、弱点のない敵もいる。弱点のない敵には、弱点の種類で攻撃する技は物理攻撃になり、弱点に合わせるデバフは付かない。',
    cast: { units: ['engraver', 'tuner'], foes: ['dragon'] }
  },
  {
    topic: '前の味方と同じ種類',
    text: '攻撃しない味方は飛ばして、その前の攻撃の種類を引き継ぐ。炎術士、僧侶、魔弓士の順なら、魔弓士の攻撃は魔法攻撃。前の攻撃が2種類を兼ねていれば、両方を引き継ぐ。外れた攻撃も数え、敵の形態や周が変わっても残る。まだ誰も攻撃していなければ物理攻撃になる。「共鳴」と「七変化」は、1つの技の中の攻撃どうしも比べる。',
    cast: { units: ['pyromancer', 'priest', 'spellarcher', 'runeblade'] }
  },
  {
    topic: '敵の形態変化',
    text: '敵のバフ・デバフは、永続のものも次の形態に引き継がれず、連続攻撃の残りも当たらない。味方のバフ・デバフは残る。',
    cast: { foes: ['dragon', 'dragon-awake'] }
  }
]

type Entry = { key: string; label: ReactNode; page: (open: (unit: string) => void) => ReactNode }
type Group = { name: string; color?: string; entries: Entry[] }

const roleIds = Object.keys(roles) as Role[]

const books: { id: string; name: string; groups: Group[] }[] = [
  {
    id: 'rules',
    name: '遊び方',
    groups: [
      {
        name: '遊び方',
        entries: rules.map((rule) => ({
          key: rule.topic,
          label: rule.topic,
          page: () => <RulePage {...rule} />
        }))
      }
    ]
  },
  {
    id: 'statuses',
    name: 'バフ・デバフ',
    groups: statusFamilies.map((family) => ({
      name: family,
      entries: statusIds
        .filter((id) => statuses[id].family === family)
        .map((id) => ({
          key: id,
          label: (
            <>
              <StatusIcon id={id} />
              {statuses[id].name}
            </>
          ),
          page: (open) => <StatusPage id={id} open={open} />
        }))
    }))
  },
  {
    id: 'units',
    name: '味方の技',
    groups: roleIds.map((role) => ({
      name: roles[role].name,
      color: roles[role].color,
      entries: ofRole(role).map((unit) => ({
        key: unit.id,
        label: (
          <>
            <Sprite id={unit.id} />
            {unit.name}
          </>
        ),
        page: () => <UnitDetail unit={unit} />
      }))
    }))
  }
]

function RulePage({ topic, text, cast }: (typeof rules)[number]) {
  return (
    <section className="bdb-detail">
      <div className="bdb-detail__head">
        <div className="bdb-detail__art is-still" aria-hidden="true">
          {cast.units?.map((id) => (
            <Sprite key={id} id={id} />
          ))}
          {cast.marks?.map((id) => (
            <StatusIcon key={id} id={id} />
          ))}
          {cast.foes?.map((art) => (
            <FoePortrait key={art} art={art} />
          ))}
        </div>
        <h3>{topic}</h3>
      </div>
      <p className="bdb-detail__skill">{text}</p>
    </section>
  )
}

const meaning = { turn: '残りターン数', use: '残り回数' }

function StatusPage({ id, open }: { id: StatusId; open: (unit: string) => void }) {
  const { name, kind, decay, text } = statuses[id]
  const users = units.filter((unit) => ownStatuses(unit.ops).includes(id))
  return (
    <section
      className="bdb-detail"
      data-kind={kind}
      style={{ '--length': name.length } as React.CSSProperties}
    >
      <div className="bdb-detail__head">
        <div className="bdb-detail__art">
          <StatusIcon id={id} />
        </div>
        <div>
          <h3>{name}</h3>
          <span className="bdb-role">
            {statusKindNames[kind]}　数字は{decay === 'stack' ? `${name}の数` : meaning[decay]}
          </span>
        </div>
      </div>
      <p className="bdb-detail__skill">{text}</p>
      {users.length > 0 && (
        <div className="bdb-users">
          <h4>使う味方</h4>
          <ul>
            {users.map((unit) => (
              <li key={unit.id}>
                <button type="button" onClick={() => open(unit.id)}>
                  <Sprite id={unit.id} />
                  {unit.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

export function Codex({ close }: { close: () => void }) {
  const [at, setAt] = useState({ book: 0, group: 0, entry: 0 })
  const list = useRef<HTMLUListElement>(null)
  const wantsFocus = useRef(false)
  const { id, groups } = books[at.book]
  const group = groups[at.group]
  const entry = group.entries[at.entry]

  useLayoutEffect(() => {
    const item = list.current?.children[at.entry]?.querySelector('button')
    if (wantsFocus.current) item?.focus({ preventScroll: true })
    wantsFocus.current = false
    item?.scrollIntoView({ block: 'nearest' })
  }, [at])

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || !list.current) return
      const items = [...list.current.children] as HTMLElement[]
      const columns = items.filter((item) => item.offsetTop === items[0].offsetTop).length
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[
        event.key
      ]
      if (!step) return
      event.preventDefault()
      if (!items[at.entry + step]) return
      wantsFocus.current = true
      playTap('pick')
      setAt({ ...at, entry: at.entry + step })
    }
    addEventListener('keydown', navigate)
    return () => removeEventListener('keydown', navigate)
  }, [at])

  function openUnit(unit: string) {
    const { role } = getUnit(unit)
    setAt({
      book: books.findIndex((book) => book.id === 'units'),
      group: roleIds.indexOf(role),
      entry: ofRole(role).findIndex((item) => item.id === unit)
    })
  }

  return (
    <main
      className="bdb-codex"
      data-book={id}
      style={group.color ? ({ '--role': group.color } as React.CSSProperties) : undefined}
    >
      <div className="bdb-scenery" />
      <header className="bdb-top">
        <button type="button" className="bdb-tool bdb-back" onClick={close}>
          <Icon name="back" />
          タイトル
        </button>
        <h1 className="sr-only">遊び方と図鑑</h1>
      </header>
      <fieldset className="bdb-nav">
        <legend>表示内容</legend>
        {books.map((book, i) => (
          <button
            type="button"
            key={book.id}
            aria-pressed={at.book === i}
            onClick={() => at.book !== i && setAt({ book: i, group: 0, entry: 0 })}
          >
            {book.name}
          </button>
        ))}
      </fieldset>
      {groups.length > 1 && (
        <fieldset className="bdb-tabs">
          <legend>分類</legend>
          {groups.map(({ name, color }, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={at.group === i}
              style={color ? ({ '--role': color } as React.CSSProperties) : undefined}
              onClick={() => setAt({ ...at, group: i, entry: 0 })}
            >
              {name}
            </button>
          ))}
        </fieldset>
      )}
      <ul className="bdb-codex__list" ref={list} key={group.name} aria-label={group.name}>
        {group.entries.map(({ key, label }, i) => (
          <li key={key}>
            <button
              type="button"
              aria-pressed={at.entry === i}
              onClick={() => setAt({ ...at, entry: i })}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
      <div className="bdb-codex__page" aria-live="polite" aria-atomic="true">
        <div key={entry.key}>{entry.page(openUnit)}</div>
      </div>
    </main>
  )
}
