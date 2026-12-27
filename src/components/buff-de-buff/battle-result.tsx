import { useEffect, useState } from 'react'
import { defeatCause } from '#/lib/buff-de-buff/defeat'
import type { Result } from '#/lib/buff-de-buff/engine'
import { encodeLine, stageProgress } from '#/lib/buff-de-buff/save'
import { type Stage, stages } from '#/lib/buff-de-buff/stages'
import { Health } from './battle-field'
import { Icon } from './icon'
import type { BattleProps } from './use-battle'
import { Modal, Window } from './windows'

export function Victory({
  stage,
  order,
  save,
  go,
  leave,
  close,
  turns,
  record
}: Pick<BattleProps, 'stage' | 'save' | 'go' | 'leave'> & {
  order: string[]
  turns: number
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
      <Modal title="勝利" close={close} className="bdb-result is-won">
        <h2>勝利</h2>
        <div className="bdb-result__score">
          {!following && <p className="bdb-dawn">万象王が倒れ、王国に朝の鐘が鳴り響いた。</p>}
          <p className="bdb-result__turns">
            <b>{turns}</b>ターン
          </p>
          <p className="bdb-result__best" data-record={record || undefined}>
            {record ? '自己ベスト更新' : `自己ベスト ${best}ターン`}
          </p>
        </div>
        <div className="bdb-commands">
          <button type="button" className="bdb-tool" onClick={share} aria-live="polite">
            <Icon name={copied ? 'check' : 'link'} />
            {copied ? 'コピーしました' : 'リンクをコピー'}
          </button>
          <button type="button" className="bdb-tool" onClick={close}>
            <Icon name="reset" /> 並べ直す
          </button>
          {next && (
            <button type="button" className="bdb-tool" onClick={leave}>
              <Icon name="flow" /> 面を選ぶ
            </button>
          )}
        </div>
        {next ? (
          <button type="button" className="bdb-button bdb-go" onClick={() => go(next)}>
            次の面へ
          </button>
        ) : (
          <button type="button" className="bdb-button bdb-go" onClick={leave}>
            面を選ぶ
          </button>
        )}
      </Modal>
      {shareUrl && (
        <Window title="編成のリンク" close={() => setShareUrl('')}>
          <p>この面を解放した人は、リンクから編成と行動順を再現できます。</p>
          <input
            type="text"
            className="bdb-share"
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

/** On a 出撃 only the way on matters: there is no best to beat and no line to share. */
export function TrekVictory({
  result: { turns, hp },
  maxHp,
  close,
  next
}: {
  result: Result
  maxHp: number
  close: () => void
  next: () => void
}) {
  return (
    <Modal title="勝利" close={close} className="bdb-result is-won">
      <h2>勝利</h2>
      <div className="bdb-result__score">
        <p className="bdb-result__turns">
          <b>{turns}</b>ターン
        </p>
        <Health hp={hp} max={maxHp} />
      </div>
      <button type="button" className="bdb-button bdb-go" onClick={next}>
        進む
      </button>
    </Modal>
  )
}

export function Defeat({
  stage,
  result,
  lesson,
  close,
  command,
  press,
  lights,
  openRecord,
  openHint
}: {
  stage: Stage
  result: Result
  lesson?: string
  close: () => void
  command: string
  press: () => void
  lights?: number
  openRecord: () => void
  openHint: () => void
}) {
  const whole = stage.battle.forms.reduce((sum, form) => sum + form.hp, 0)
  const left = Math.round(whole * (1 - result.progress))
  return (
    <Modal title="敗北" close={close} className="bdb-result is-lost">
      <h2>敗北</h2>
      <div className="bdb-result__score">
        <p className="bdb-result__cause">{defeatCause(result)}</p>
        {lesson && <p className="bdb-result__lesson">{lesson}</p>}
        <p className="bdb-result__left">
          敵の残りHP{stage.battle.forms.length > 1 && '（全形態）'}
          <span>
            <b>{left}</b>/{whole}
          </span>
        </p>
        <div className="bdb-hp__track" aria-hidden="true">
          <em style={{ width: `${(100 * left) / whole}%` }} />
        </div>
        {lights !== undefined && (
          <p className="bdb-result__lights">
            <Icon name="light" />
            {lights < 0
              ? '最後の灯が消えた'
              : lights
                ? `灯が1つ消えた。残り${lights}つ`
                : '灯が消えた。次に負けると終わり'}
          </p>
        )}
        {lights !== undefined && lights >= 0 && (
          <p className="bdb-result__lights">
            <Icon name="heart" />
            HPは全回復した
          </p>
        )}
      </div>
      <div className="bdb-commands">
        <button type="button" className="bdb-tool" onClick={openRecord}>
          <Icon name="record" /> 戦闘記録
        </button>
        {stage.hint && (
          <button type="button" className="bdb-tool" onClick={openHint}>
            <Icon name="hint" /> ヒント
          </button>
        )}
      </div>
      <button type="button" className="bdb-button bdb-go" onClick={press}>
        {command}
      </button>
    </Modal>
  )
}
