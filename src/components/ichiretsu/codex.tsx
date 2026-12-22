import { useState } from 'react'
import { skillText } from '#/lib/ichiretsu/describe'
import { type StatusFamily, statuses, statusIds } from '#/lib/ichiretsu/statuses'
import { units } from '#/lib/ichiretsu/units'
import { RoleTag } from './parts'
import { Sprite } from './sprite'

const families: StatusFamily[] = ['攻撃', '守り', '属性', '継続', '行動', '仕掛け']
const units3 = { turn: '残り手数', use: '残り回数', stack: '強さ' }

const rules = [
  '1手ごとに「味方が動く → 敵の番なら敵が動く → 毒などがはたらき、手数が1へる」と進む。',
  '状態の数字は3種類だけ。残り手数、残り回数、強さ。同じ状態を重ねると数字を足す。',
  'かけたばかりの状態は、その手では減らず、はたらきもしない。',
  'ダメージは「威力＋力＋鎧くだき」に倍率を順にかけ、最後に障壁を引く。端数は切り捨て。',
  '「次の攻撃」にかかる強化は、技1つぶんの全発数に効く。回避や障壁は1発ごとに減る。',
  '敵が次の姿になると、敵の状態は消え、攻撃の残りの発も届かない。味方の状態は残る。',
  '運の要素はない。同じ列なら、結果はいつも同じ。'
]

export function Codex({ close }: { close: () => void }) {
  const [tab, setTab] = useState<'rules' | 'statuses' | 'units'>('rules')
  return (
    <div className="hi-codex">
      <header className="hi-bar">
        <button type="button" className="hi-link" onClick={close}>
          ← 一覧
        </button>
        <h1>図鑑</h1>
        <div className="hi-bar__tools" />
      </header>
      <div className="hi-tabs" role="tablist" aria-label="図鑑の中身">
        {(
          [
            ['rules', 'きまり'],
            ['statuses', `状態 ${statusIds.length}`],
            ['units', `味方 ${units.length}`]
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="hi-codex__body" role="tabpanel">
        {tab === 'rules' ? (
          <ol className="hi-rules">
            {rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        ) : null}
        {tab === 'statuses'
          ? families.map((family) => (
              <section key={family}>
                <h2>{family}</h2>
                <dl className="hi-glossary is-wide">
                  {statusIds
                    .filter((id) => statuses[id].family === family)
                    .map((id) => (
                      <div key={id}>
                        <dt>
                          <span className={`hi-chip is-${statuses[id].kind}`} aria-hidden="true">
                            <span>{statuses[id].mark}</span>
                          </span>
                          {statuses[id].name}
                          <small>{units3[statuses[id].decay]}</small>
                        </dt>
                        <dd>{statuses[id].text}</dd>
                      </div>
                    ))}
                </dl>
              </section>
            ))
          : null}
        {tab === 'units' ? (
          <ul className="hi-people">
            {units.map((unit) => (
              <li key={unit.id}>
                <Sprite id={unit.id} />
                <div>
                  <b>{unit.name}</b> <RoleTag unit={unit} />
                  <p>{skillText(unit.ops)}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
