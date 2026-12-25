import { type Attempt, compareAttempts } from '#/lib/ichiretsu/comparison'
import { getUnit } from '#/lib/ichiretsu/units'
import { Sprite } from './sprite'
import { Sheet } from './windows'

function outcome({ turns, won, left }: Attempt) {
  return won ? `${turns}ターンで勝利` : `${turns}ターンで敗北　敵の残りHP ${left}`
}

function member(id?: string) {
  return id ? (
    <>
      <Sprite id={id} />
      {getUnit(id).name}
    </>
  ) : (
    '－'
  )
}

export function Comparison({
  previous,
  order,
  current,
  restore,
  close
}: {
  previous: Attempt
  order: string[]
  current?: Attempt
  restore: () => void
  close: () => void
}) {
  const size = Math.max(order.length, previous.order.length)
  const same =
    order.length === previous.order.length && order.every((id, i) => id === previous.order[i])
  return (
    <Sheet
      title="前回と比較"
      back={current ? '結果へ' : '戦場へ'}
      close={close}
      className="hi-compare"
    >
      <div className="hi-compare__body">
        <div className="hi-compare__summary">
          <h3>
            前回<small>{outcome(previous)}</small>
          </h3>
          <h3>
            今回<small>{current ? outcome(current) : '編成中'}</small>
          </h3>
          {current && <p>{compareAttempts(previous, current)}</p>}
        </div>
        {same && <p className="hi-compare__same">前回と同じ編成・行動順</p>}
        <ol aria-label="前回と今回の行動順">
          {Array.from({ length: size }, (_, i) => (
            <li key={i} data-changed={order[i] !== previous.order[i] || undefined}>
              <span>{member(previous.order[i])}</span>
              <b>{i + 1}</b>
              <span>{member(order[i])}</span>
            </li>
          ))}
        </ol>
      </div>
      <button type="button" className="hi-button hi-go" onClick={same ? close : restore}>
        {same ? '戻る' : '前回の編成に戻す'}
      </button>
    </Sheet>
  )
}
