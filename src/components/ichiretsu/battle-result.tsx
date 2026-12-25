import { useEffect, useState } from 'react'
import { defeatCause } from '#/lib/ichiretsu/defeat'
import type { Result } from '#/lib/ichiretsu/engine'
import { encodeLine, stageProgress } from '#/lib/ichiretsu/save'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import { Icon } from './icon'
import type { BattleProps } from './use-battle'
import { Modal, Window } from './windows'

function CompareButton({ compare }: { compare?: () => void }) {
  if (!compare) return null
  return (
    <button type="button" className="hi-tool" onClick={compare}>
      <Icon name="compare" /> 前回と比較
    </button>
  )
}

export function Victory({
  stage,
  order,
  save,
  go,
  leave,
  close,
  compare,
  turns,
  record
}: Pick<BattleProps, 'stage' | 'save' | 'go' | 'leave'> & {
  order: string[]
  turns: number
  compare?: () => void
  record: boolean
  close: () => void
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
      <Modal title="勝利" close={close} className="hi-result is-won">
        <h2>勝利</h2>
        <div className="hi-result__score">
          {!following && <p className="hi-dawn">万象王が倒れ、王国に朝の鐘が鳴り響いた。</p>}
          <p className="hi-result__turns">
            <b>{turns}</b>ターン
          </p>
          <p className="hi-result__best" data-record={record || undefined}>
            {record ? '自己ベスト更新' : `自己ベスト ${best}ターン`}
          </p>
        </div>
        <div className="hi-commands">
          <CompareButton compare={compare} />
          <button type="button" className="hi-tool" onClick={share} aria-live="polite">
            <Icon name={copied ? 'check' : 'link'} />
            {copied ? 'コピーしました' : 'リンクをコピー'}
          </button>
          <button type="button" className="hi-tool" onClick={close}>
            <Icon name="reset" /> 並べ直す
          </button>
          {next && (
            <button type="button" className="hi-tool" onClick={leave}>
              <Icon name="flow" /> 面を選ぶ
            </button>
          )}
        </div>
        {next ? (
          <button type="button" className="hi-button hi-go" onClick={() => go(next)}>
            次の面へ
          </button>
        ) : (
          <button type="button" className="hi-button hi-go" onClick={leave}>
            面を選ぶ
          </button>
        )}
      </Modal>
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
  left,
  compare,
  close,
  openRecord,
  openHint
}: {
  stage: Stage
  result: Result
  left: number
  compare?: () => void
  close: () => void
  openRecord: () => void
  openHint: () => void
}) {
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)
  return (
    <Modal title="敗北" close={close} className="hi-result is-lost">
      <h2>敗北</h2>
      <div className="hi-result__score">
        <p className="hi-result__cause">{defeatCause(result)}</p>
        <p className="hi-result__left">
          敵の残りHP{stage.battle.forms.length > 1 && '（全形態）'}
          <span>
            <b>{left}</b>/{whole}
          </span>
        </p>
        <div className="hi-hp__track" aria-hidden="true">
          <em style={{ width: `${(100 * left) / whole}%` }} />
        </div>
      </div>
      <div className="hi-commands">
        <CompareButton compare={compare} />
        <button type="button" className="hi-tool" onClick={openRecord}>
          <Icon name="record" /> 戦闘記録
        </button>
        <button type="button" className="hi-tool" onClick={openHint}>
          <Icon name="hint" /> ヒント
        </button>
      </div>
      <button type="button" className="hi-button hi-go" onClick={close}>
        並べ直す
      </button>
    </Modal>
  )
}
