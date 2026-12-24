import { useEffect, useState } from 'react'
import type { Result } from '#/lib/ichiretsu/engine'
import type { FoeTurn } from '#/lib/ichiretsu/lineup'
import { encodeLine, stageProgress } from '#/lib/ichiretsu/save'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import type { BattleProps } from './use-battle'
import { Window } from './windows'

export function Victory({
  stage,
  order,
  save,
  go,
  leave,
  turns,
  record
}: Pick<BattleProps, 'stage' | 'save' | 'go' | 'leave'> & {
  order: string[]
  turns: number
  record: boolean
}) {
  const [shareUrl, setShareUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const index = stages.findIndex((item) => item.id === stage.id)
  const following = index >= 0 ? stages[index + 1] : undefined
  const next = following && stageProgress(save.best).canPlay(following) ? following : null
  const best = save.best[stage.id]
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2600)
    return () => clearTimeout(timer)
  }, [copied])
  async function share() {
    const url = `${location.origin}${location.pathname}#${encodeLine(stage.id, order)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
      setShareUrl(url)
    }
  }

  return (
    <>
      <Window title="勝利">
        {!following && <p className="hi-dawn">万象王が倒れ、王国に朝の鐘が鳴り響いた。</p>}
        <dl className="hi-result">
          <div>
            <dt>今回</dt>
            <dd>{turns}ターン</dd>
          </div>
          <div>
            <dt>{record ? '自己ベスト更新' : '自己ベスト'}</dt>
            <dd>{best}ターン</dd>
          </div>
        </dl>
        <div className="hi-result__actions">
          {next && (
            <button type="button" className="hi-button" onClick={() => go(next)}>
              次の面へ
            </button>
          )}
          <button
            type="button"
            className={next ? 'hi-button is-quiet' : 'hi-button'}
            onClick={leave}
          >
            面を選ぶ
          </button>
          <button type="button" className="hi-button is-quiet" onClick={share} aria-live="polite">
            {copied ? 'コピーしました' : 'リンクをコピー'}
          </button>
        </div>
      </Window>
      {shareUrl && (
        <Window title="編成のリンク" close={() => setShareUrl('')}>
          <p>この面を解放した人は、リンクから編成と行動順を再現できます。</p>
          <input
            type="text"
            className="hi-share"
            aria-label="編成のリンク"
            readOnly
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
          />
        </Window>
      )}
    </>
  )
}

export function Defeat({
  stage,
  result,
  finalMove,
  close,
  openRecord
}: {
  stage: Stage
  result: Result
  finalMove?: FoeTurn
  close: () => void
  openRecord: () => void
}) {
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)
  return (
    <Window title="敗北" close={close}>
      <div className="hi-defeat">
        <p>
          {finalMove
            ? `${finalMove.form.name}の「${finalMove.act.name}」で味方が全滅した。`
            : `${result.turns}ターン目に味方のHPが0になった。`}
        </p>
        <p>
          敵の残りHP{stage.battle.forms.length > 1 && '（全形態）'}{' '}
          <span>
            <b>{Math.round(whole * (1 - result.progress))}</b> / {whole}
          </span>
        </p>
      </div>
      <div className="hi-result__actions">
        <button type="button" className="hi-button" onClick={close}>
          並べ替える
        </button>
        <button type="button" className="hi-button is-quiet" onClick={openRecord}>
          戦闘記録
        </button>
      </div>
    </Window>
  )
}
