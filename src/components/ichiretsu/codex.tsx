import { type ReactNode, useState } from 'react'
import { skillText } from '#/lib/ichiretsu/describe'
import { stages } from '#/lib/ichiretsu/stages'
import { type StatusFamily, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { type Role, roles, units } from '#/lib/ichiretsu/units'
import { FoeSprite, Sprite } from './sprite'

const families: StatusFamily[] = ['攻撃', '守り', '属性', '継続', '行動', '仕掛け']
const meaning = { turn: '残りターン数', use: '残り回数', stack: '強さ' }
const byFamily = families.map((family) => ({
  name: family,
  entries: statusIds.map((id) => statuses[id]).filter((status) => status.family === family)
}))
const byRole = (Object.keys(roles) as Role[]).map((role) => ({
  name: roles[role].name,
  entries: units.filter((unit) => unit.role === role)
}))

const rules = [
  ['勝利条件', '味方のHPが0になる前に、指定の周回数以内で敵をすべて倒す。'],
  ['編成', '味方を選ぶと技を確認できる。第3章からは「編成」で味方を交代できる。'],
  [
    '敵の行動',
    '赤いカードは敵の行動予定。遅延や変身も反映される。編成中は、敵も味方も最後まで生き残った場合の予想を表示する。'
  ],
  [
    '効果の範囲',
    '黄色の印は強化、紫の印は弱体。右上の印はその技でかける状態。味方のカードの下には味方の状態、敵のカードの下には敵の弱体が並ぶ。カードを選ぶと、効果が続く範囲に線が引かれる。'
  ],
  [
    '次の3人',
    '技を使った味方の次から、行動順に3人を数える。攻撃しない味方も含む。敵のカードは数えない。'
  ],
  [
    '並べ替え',
    '味方をドラッグして重ねると位置が入れ替わる。2人の間に移すには、その隙間に置く。左右の矢印キーでも移動できる。'
  ],
  ['戦闘開始', '「戦う」で先頭から1人ずつ行動する。同じ並びなら結果は毎回同じ。'],
  [
    '1ターンの流れ',
    '味方1人の番が1ターン。敵の行動も同じターンに含む。最後に毒などが発動し、状態の残りターンが減る。'
  ],
  [
    '状態の数字',
    '残りターン数、残り回数、強さのいずれか。同じ状態を重ねると数字が増える。毒のダメージや残りターンの減少は、初めてかけた次のターンから始まる。'
  ],
  [
    'ダメージ',
    '威力に「力」と「鎧くだき」を足してから倍率をかけ、小数点以下を切り捨てる。最後に障壁で防いだ分を引く。'
  ],
  [
    '連続攻撃',
    '「物理 5×3発」は威力5の物理攻撃が3発。「次の攻撃」の強化は3発すべてに効き、回避は1発ごとに減る。'
  ],
  ['敵の変身', '敵の状態は次の姿に引き継がれず、連続攻撃の残りも当たらない。味方の状態は残る。']
]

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
        <fieldset className={groups === byRole ? 'hi-portraits' : 'hi-marks'}>
          <legend>{name}</legend>
          {entries.map((item, i) => (
            <Choice key={item.name} group="entry" checked={i === slot} choose={() => setSlot(i)}>
              {'id' in item ? (
                <Sprite id={item.id} />
              ) : (
                <span className={`hi-chip is-${item.kind}`} aria-hidden="true">
                  <span>{item.mark}</span>
                </span>
              )}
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
              <span className={`hi-chip is-${selected.kind}`} aria-hidden="true">
                <span>{selected.mark}</span>
              </span>
              <div>
                <h2>{selected.name}</h2>
                <small>
                  {selected.kind === 'buff' ? '強化' : '弱体'}　数字は{meaning[selected.decay]}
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
  statuses: '状態の効果',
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
