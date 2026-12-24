import { type ReactNode, useState } from 'react'
import { skillText } from '#/lib/ichiretsu/describe'
import { finalStrike } from '#/lib/ichiretsu/engine'
import { stages } from '#/lib/ichiretsu/stages'
import { type StatusFamily, statuses, statusIds, statusKindNames } from '#/lib/ichiretsu/statuses'
import { getUnit, type Role, roles, units } from '#/lib/ichiretsu/units'
import { StatusIcon } from './icon'
import { FoeSprite, Sprite } from './sprite'

const families: StatusFamily[] = ['攻撃', '守り', '属性', '継続', '行動', '仕掛け']
const meaning = { turn: '残りターン数', use: '残り回数' }
const byFamily = families.map((family) => ({
  name: family,
  entries: statusIds
    .filter((id) => statuses[id].family === family)
    .map((statusId) => ({ statusId, ...statuses[statusId] }))
}))
const byRole = (Object.keys(roles) as Role[]).map((role) => ({
  name: roles[role].name,
  entries: units.filter((unit) => unit.role === role)
}))

const rules = [
  [
    '勝利条件',
    `指定の周回数以内に敵をすべて倒す。最後のターンに毒などが発動した後も敵が残ると、防げない「${finalStrike.name}」で味方が全滅する。途中でも味方のHPが0になれば敗北。`
  ],
  ['面の進め方', '1-1から順に、勝つと次の面に進める。クリアした面には何度でも挑戦できる。'],
  ['編成', '味方を選ぶと技を確認できる。第3章からは「編成」で戦う味方を選べる。'],
  [
    'バフ・デバフ',
    <>
      <StatusIcon id="might" />
      上が丸い緑の枠はバフ（有利な効果）。
      <br />
      <StatusIcon id="vulnerable" />
      下が丸い紫の枠はデバフ（不利な効果）。
      <br />
      味方のバフ・デバフは全員で共有する。
    </>
  ],
  [
    '敵の行動',
    '赤いカードは敵の行動予定。編成中は敵も味方も最後まで生き残ると仮定し、行動の遅れや形態の変化も反映する。'
  ],
  [
    '効果の範囲',
    'カード右上の印は、その技でかけるバフ・デバフ。カードの下には、行動時にその味方や敵にかかっているバフ・デバフが並ぶ。カードを選ぶと、効果が続く範囲が線でわかる。味方の技に影響する敵のデバフは、技の詳細で確認できる。'
  ],
  [
    '流れ',
    '「流れ」を開くと、味方と敵の技が行動する順に縦に並ぶ。技の下には、行動時にかかっているバフ・デバフと、その技に影響する相手側のものが並ぶ。どちらも選ぶと詳細がわかる。'
  ],
  [
    '次の3人',
    '技を使った味方の次から、行動順に3人を数える。攻撃しない味方も含む。敵のカードは数えない。'
  ],
  [
    '並べ替え',
    '味方をドラッグして重ねると位置が入れ替わる。2人の間に移すには、その隙間に置く。左右の矢印キーでも移動できる。'
  ],
  ['戦闘開始', '「戦う」で先頭から1人ずつ行動する。編成と行動順が同じなら結果は毎回同じ。'],
  [
    '1ターンの流れ',
    '味方1人の番が1ターン。敵の行動も同じターンに含む。ターンの最後に毒などが発動し、残りターン数が減る。どちらも初めてかけた次のターンから始まる。'
  ],
  [
    '印の数字',
    '数字は残りターン数、残り回数、毒や障壁などの数のいずれか。同じバフやデバフを重ねると数字が増える。延長できるのは残りターン数があるものだけ。味方のバフでは1ターンを1人分と数える。'
  ],
  [
    'ダメージ',
    '「力」や「鎧くだき」などで威力を増減してから倍率をかけ、小数点以下を切り捨てて最低1とする。最後に装甲、障壁の順でダメージを減らす。'
  ],
  [
    '連続攻撃',
    `剣士の技は${skillText(getUnit('swordsman').ops)}。「次の攻撃」のバフは3回すべてに効き、回避は1回ごとに減る。`
  ],
  [
    '敵の形態変化',
    '敵のバフ・デバフは次の形態に引き継がれず、連続攻撃の残りも当たらない。味方のバフ・デバフは残る。'
  ]
] as const

function Rules() {
  const first = stages[0]
  return (
    <section className="hi-rules" aria-label="遊び方">
      <div className="hi-rules__scene" aria-hidden="true">
        {first.first.map((id) => (
          <Sprite key={id} id={id} />
        ))}
        <FoeSprite art={first.battle.forms[0].art} />
      </div>
      <dl>
        {rules.map(([topic, text]) => (
          <div key={topic}>
            <dt>{topic}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Choice({
  group,
  checked,
  choose,
  children
}: {
  group: string
  checked: boolean
  choose: () => void
  children: ReactNode
}) {
  return (
    <label>
      <input type="radio" name={group} checked={checked} onChange={choose} />
      {children}
    </label>
  )
}

function Index({ groups }: { groups: typeof byFamily | typeof byRole }) {
  const [page, setPage] = useState(0)
  const [slot, setSlot] = useState(0)
  const { name, entries } = groups[page]
  const selected = entries[slot]
  return (
    <>
      <fieldset className="hi-codex__groups">
        <legend>分類</legend>
        {groups.map((group, i) => (
          <Choice
            key={group.name}
            group="category"
            checked={page === i}
            choose={() => {
              setPage(i)
              setSlot(0)
            }}
          >
            {group.name}
          </Choice>
        ))}
      </fieldset>
      <div className="hi-codex__book">
        <fieldset key={name} className={groups === byRole ? 'hi-portraits' : 'hi-marks'}>
          <legend>{name}</legend>
          {entries.map((item, i) => (
            <Choice key={item.name} group="entry" checked={i === slot} choose={() => setSlot(i)}>
              {'id' in item ? <Sprite id={item.id} /> : <StatusIcon id={item.statusId} />}
              <span className="hi-codex__name">{item.name}</span>
            </Choice>
          ))}
        </fieldset>
        <section className="hi-codex__detail" aria-live="polite" aria-atomic="true">
          {'id' in selected ? (
            <>
              <Sprite id={selected.id} />
              <div>
                <h2>{selected.name}</h2>
                {selected.magic && <small>魔法（沈黙で無効）</small>}
                <p>{skillText(selected.ops)}</p>
              </div>
            </>
          ) : (
            <>
              <StatusIcon id={selected.statusId} />
              <div>
                <h2>{selected.name}</h2>
                <small>
                  {statusKindNames[selected.kind]}　数字は
                  {selected.decay === 'stack' ? `${selected.name}の数` : meaning[selected.decay]}
                </small>
                <p>{selected.text}</p>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  )
}

const tabs = {
  rules: '遊び方',
  statuses: 'バフ・デバフ',
  units: '味方の技'
}

export function Codex({ close }: { close: () => void }) {
  const [tab, setTab] = useState<keyof typeof tabs>('rules')
  return (
    <main className="hi-codex">
      <header className="hi-bar">
        <button type="button" className="hi-tool" onClick={close}>
          ‹ タイトル
        </button>
        <h1>遊び方と図鑑</h1>
      </header>
      <div className="hi-codex__body">
        <fieldset className="hi-codex__tabs">
          <legend>表示内容</legend>
          {(Object.keys(tabs) as (keyof typeof tabs)[]).map((key) => (
            <Choice key={key} group="codex" checked={tab === key} choose={() => setTab(key)}>
              {tabs[key]}
            </Choice>
          ))}
        </fieldset>
        {tab === 'rules' ? (
          <Rules />
        ) : (
          <Index key={tab} groups={tab === 'units' ? byRole : byFamily} />
        )}
      </div>
    </main>
  )
}
