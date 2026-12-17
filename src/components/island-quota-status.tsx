import { useId, useState } from 'react'
import { ACTOR_MAX_TOKENS } from '#/lib/island-policy'
import { type ConnectionState, type EditBlock, estimateActor } from '#/lib/island-status'
import type { Locale } from '#/lib/locale'
import { PixelIcon } from './island-icons'

const pad = (value: number) => String(value).padStart(2, '0')
// "0:43" for a countdown, from milliseconds.
function formatCountdown(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`
}
// Wall-clock time in Japan for a UTC timestamp, e.g. "9:00".
function formatJst(time: number) {
  const date = new Date(time + 9 * 60 * 60 * 1000)
  return `${date.getUTCHours()}:${pad(date.getUTCMinutes())}`
}
const numbers = { ja: new Intl.NumberFormat('ja'), en: new Intl.NumberFormat('en') }

type StatusLabel = Exclude<EditBlock, null | 'pending' | 'empty'>
const connectionLabels = {
  connecting: { ja: '接続中', en: 'Connecting' },
  syncing: { ja: '同期中', en: 'Syncing' },
  waiting: { ja: '未接続', en: 'Offline' },
  limited: { ja: '待機中', en: 'Waiting' },
  storage: { ja: '同期エラー', en: 'Sync error' },
  daily: { ja: '本日終了', en: 'Daily limit' },
  busy: { ja: '混雑中', en: 'Busy' }
} satisfies Record<StatusLabel, Record<Locale, string>>

const statusText = {
  ja: {
    quota: (available: number, max: number) => `編集残量 ${available} / ${max}マス`,
    unknownQuota: '編集残量 不明',
    refill: (when: string) => `次の回復まで ${when}`,
    resume: (when: string) => `再開 ${when} JST`,
    online: '接続済み',
    remaining: '島全体の残り',
    island: '島全体'
  },
  en: {
    quota: (available: number, max: number) => `Edits remaining: ${available} of ${max} tiles`,
    unknownQuota: 'Edits remaining unknown',
    refill: (when: string) => `Next tile in ${when}`,
    resume: (when: string) => `Resumes at ${when} JST`,
    online: 'Connected',
    remaining: 'Edits remaining across the island',
    island: 'Island total'
  }
} satisfies Record<Locale, unknown>

export function quotaFontText(locale: Locale) {
  const text = statusText[locale]
  const labels = Object.values(connectionLabels).map((label) => label[locale])
  return ['0123456789 /:,–', text.island, text.resume(''), ...labels].join('')
}

// Quota gauge, refill countdown, connection state and the island-wide count.
export function IslandStatus({
  locale,
  shared,
  block,
  now
}: {
  locale: Locale
  shared: ConnectionState | null
  block: EditBlock
  now: () => number
}) {
  const text = statusText[locale]
  const number = numbers[locale]
  const [details, setDetails] = useState(false)
  const detailsId = useId()
  const monotonic = now()
  const serverNow = monotonic + (shared?.serverOffset ?? 0)
  const actor = shared?.actor ? estimateActor(shared.actor, serverNow) : null
  const max = ACTOR_MAX_TOKENS
  const available = actor?.available ?? 0
  const refillIn = actor?.nextRefillAt ? actor.nextRefillAt - serverNow : null
  const global = shared?.global ?? null
  const online = block === null || block === 'pending' || block === 'empty'
  const label = online ? undefined : connectionLabels[block][locale]
  const retryIn =
    block === 'limited' && shared?.retryAt ? formatCountdown(shared.retryAt - monotonic) : null
  const resumeAt = block === 'daily' && global ? text.resume(formatJst(global.resetsAt)) : null

  return (
    <div className="island-status" data-state={block ?? 'ready'}>
      <div className={`island-quota${available < 1 ? ' is-empty' : ''}`}>
        <meter
          className="sr-only"
          min={0}
          max={max}
          value={actor ? available : 0}
          aria-label={actor ? text.quota(available, max) : text.unknownQuota}
        />
        <span className="island-quota__bar" aria-hidden="true">
          <span style={{ width: `${(available / max) * 100}%` }} />
        </span>
        <span className="island-quota__count" aria-hidden="true">
          {actor ? available : '–'} / {max}
        </span>
      </div>
      {refillIn !== null && actor && available < max && (
        <span
          className="island-refill"
          role="img"
          aria-label={text.refill(formatCountdown(refillIn))}
        >
          <PixelIcon name="clock" size={14} />
          <span aria-hidden="true">{formatCountdown(refillIn)}</span>
        </span>
      )}
      <span
        className={`island-connection${online ? ' is-online' : ''}${block === 'connecting' || block === 'syncing' ? ' is-busy' : ''}`}
        role="img"
        aria-label={label ? [label, retryIn, resumeAt].filter(Boolean).join(' ') : text.online}
      >
        <PixelIcon name={online ? 'signal' : 'offline'} size={14} />
        {label && (
          <span aria-hidden="true">
            {label}
            {retryIn && ` ${retryIn}`}
            {resumeAt && <small>{resumeAt}</small>}
          </span>
        )}
      </span>
      <button
        type="button"
        className="island-global-toggle"
        aria-expanded={details}
        aria-controls={detailsId}
        aria-label={text.remaining}
        title={text.remaining}
        onClick={() => setDetails((open) => !open)}
      >
        <PixelIcon name="island" size={14} />
      </button>
      <span className="sr-only" role="status">
        {label ?? ''}
      </span>
      <span id={detailsId} className="island-global" hidden={!details}>
        {text.island}{' '}
        {global
          ? `${number.format(Math.max(0, global.limit - global.used))} / ${number.format(global.limit)}`
          : '–'}
      </span>
    </div>
  )
}
