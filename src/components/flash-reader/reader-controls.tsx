import type { CSSProperties } from 'react'
import { flashSpeeds } from '#/lib/flash-reader'
import type { SlidePlayback } from './use-playback'

export function ReaderControls({ playback, count }: { playback: SlidePlayback; count: number }) {
  const { index, playing, speed, waiting, remainingMs, dispatch } = playback
  const done = index === count
  const label = done ? 'もう一回' : waiting ? 'つづける' : playing ? '一時停止' : '再生'
  const seconds = Math.ceil(remainingMs / 1000)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <div className="flash-reader__transport">
      <input
        className="flash-reader__seek"
        type="range"
        min={1}
        max={count + 1}
        value={index + 1}
        aria-label="読む位置"
        aria-valuetext={done ? '読了' : `${count}枚中${index + 1}枚目`}
        style={{ '--progress': `${(index / count) * 100}%` } as CSSProperties}
        onChange={(event) =>
          dispatch({ type: 'seek', index: event.currentTarget.valueAsNumber - 1 })
        }
      />
      <div className="flash-reader__controls">
        <button
          className="flash-reader__speed"
          type="button"
          aria-label={`再生速度：${flashSpeeds[speed].label}`}
          onClick={playback.changeSpeed}
        >
          {flashSpeeds[speed].label}
        </button>
        <button
          className="flash-reader__skip"
          type="button"
          aria-label="前のスライドへ"
          title="前のスライドへ (←)"
          aria-disabled={index === 0}
          onClick={() => dispatch({ type: 'step', delta: -1 })}
        >
          <span aria-hidden="true" className="flash-reader__glyph flash-reader__glyph--prev" />
        </button>
        <button
          className="flash-reader__play"
          data-action={done ? 'replay' : waiting ? 'continue' : undefined}
          type="button"
          aria-label={label}
          title={label}
          data-post-initial-focus
          onClick={() => dispatch({ type: 'toggle' })}
        >
          {done || waiting ? (
            <>
              {label}
              {waiting && (
                <span
                  aria-hidden="true"
                  className="flash-reader__glyph flash-reader__glyph--next"
                />
              )}
            </>
          ) : (
            <span
              aria-hidden="true"
              className={`flash-reader__glyph flash-reader__glyph--${playing ? 'pause' : 'play'}`}
            />
          )}
        </button>
        <button
          className="flash-reader__skip"
          type="button"
          aria-label="次のスライドへ"
          title="次のスライドへ (→)"
          aria-disabled={done}
          onClick={() => dispatch({ type: 'step', delta: 1 })}
        >
          <span aria-hidden="true" className="flash-reader__glyph flash-reader__glyph--next" />
        </button>
        <span className="flash-reader__time">
          {done ? '読了' : waiting ? '手動送り' : playing ? `残り ${time}` : '一時停止中'}
        </span>
      </div>
    </div>
  )
}
