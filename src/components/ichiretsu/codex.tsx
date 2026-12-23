import { type ReactNode, useState } from 'react'
import { skillText } from '#/lib/ichiretsu/describe'
import { stages } from '#/lib/ichiretsu/stages'
import { type StatusFamily, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { type Role, roles, units } from '#/lib/ichiretsu/units'
import { RoleTag } from './parts'
import { FoeSprite, Sprite } from './sprite'

const families: StatusFamily[] = ['攻撃', '守り', '属性', '継続', '行動', '仕掛け']
const meaning = { turn: '残り手数', use: '残り回数', stack: '強さ' }
const byFamily = families.map((family) => ({
  name: family,
  entries: statusIds.map((id) => statuses[id]).filter((status) => status.family === family)
}))
const byRole = (Object.keys(roles) as Role[]).map((role) => ({
  name: roles[role].name,
  entries: units.filter((unit) => unit.role === role)
}))

const rules = [
  '1手ごとに「味方が動く → 敵の番なら敵が動く → 毒などがはたらき、手数が1へる」と進む。',
  '状態の数字は3種類だけ。残り手数、残り回数、強さ。同じ状態を重ねると数字を足す。',
  'かけたばかりの状態は、その手では減らず、はたらきもしない。',
  'ダメージは「威力＋力＋鎧くだき」に倍率を順にかけ、最後に障壁を引く。端数は切り捨て。',
  '「次の攻撃」にかかる強化は、技1つぶんの全発数に効く。回避や障壁は1発ごとに減る。',
  '敵が次の姿になると、敵の状態は消え、攻撃の残りの発も届かない。味方の状態は残る。',
  '運の要素はない。同じ列なら、結果はいつも同じ。'
]

function Rules() {
  const first = stages[0]
  return (
    <section className="hi-rules" aria-label="きまり">
      <div className="hi-rules__scene" aria-hidden="true">
        {first.first.map((id) => (
          <Sprite key={id} id={id} />
        ))}
        <FoeSprite art={first.battle.forms[0].art} />
      </div>
      <ol>
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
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
                <RoleTag unit={selected} />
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
                  {selected.kind === 'buff' ? '強化' : '弱体'}・数字は{meaning[selected.decay]}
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
  rules: 'きまり',
  statuses: `状態 ${statusIds.length}`,
  units: `味方 ${units.length}`
}

export function Codex({ close }: { close: () => void }) {
  const [tab, setTab] = useState<keyof typeof tabs>('rules')
  return (
    <main className="hi-codex">
      <header className="hi-bar">
        <button type="button" className="hi-tool" onClick={close}>
          ‹ 戻る
        </button>
        <h1>図鑑ときまり</h1>
      </header>
      <div className="hi-codex__body">
        <fieldset className="hi-codex__tabs">
          <legend>図鑑の中身</legend>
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
