import { useEffect, useRef, useState } from 'react'
import { type Save, stageProgress } from '#/lib/ichiretsu/save'
import { chapters, type Stage, stages } from '#/lib/ichiretsu/stages'
import { Icon } from './icon'
import { FoeSprite } from './sprite'

export function StageSelect({
  save,
  initialChapter,
  locked,
  close
}: {
  save: Save
  initialChapter: number
  locked?: string
  close: () => void
}) {
  const [chapter, setChapter] = useState(initialChapter)
  const tabs = useRef<HTMLFieldSetElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const encounters = stages.filter((stage) => stage.chapter === chapter)
  const { cleared, upNext, canPlay } = stageProgress(save.best)

  useEffect(() => {
    const grid = list.current
    if (!grid) return
    grid.scrollTop = 0
    grid.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' })
  }, [chapter])

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (!event.key.startsWith('Arrow') || event.altKey || event.ctrlKey || event.metaKey) return
      if (!tabs.current || !list.current) return
      const buttons = tabs.current.querySelectorAll('button')
      const links = Array.from(list.current.querySelectorAll('a'))
      const focus = document.activeElement
      const at = focus instanceof HTMLAnchorElement ? links.indexOf(focus) : -1
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      event.preventDefault()
      if (at < 0) {
        if (step) {
          const next = (chapter + step + chapters.length) % chapters.length
          setChapter(next)
          buttons[next].focus()
        } else if (event.key === 'ArrowDown') links[0]?.focus()
        else buttons[chapter].focus()
        return
      }
      const columns = getComputedStyle(list.current).gridTemplateColumns.split(' ').length
      const next = at + (step || (event.key === 'ArrowUp' ? -columns : columns))
      if (next < 0) buttons[chapter].focus()
      else links[next]?.focus()
    }
    addEventListener('keydown', navigate)
    return () => removeEventListener('keydown', navigate)
  }, [chapter])

  return (
    <main className="hi-stages" data-chapter={chapter + 1}>
      <header className="hi-bar">
        <button type="button" className="hi-tool" onClick={close}>
          ‹ タイトル
        </button>
        <h1>面を選ぶ</h1>
        <div className="hi-bar__tools">
          <p className="hi-stages__score">
            クリア <b>{cleared}</b> / {stages.length} 面
          </p>
        </div>
      </header>
      <fieldset className="hi-chapters" ref={tabs}>
        <legend>章を選ぶ</legend>
        {chapters.map((item, i) => (
          <button
            type="button"
            key={item.name}
            aria-pressed={chapter === i}
            onClick={() => setChapter(i)}
          >
            <small>第{i + 1}章</small>
            {item.name}
          </button>
        ))}
      </fieldset>
      <p className="hi-stages__intro" aria-live="polite">
        {locked && upNext && chapter === initialChapter
          ? `${locked} は未解放です。まずは ${upNext.id} をクリアしよう。`
          : chapters[chapter].text}
      </p>
      <ul
        ref={list}
        className="hi-encounters"
        aria-label={chapters[chapter].name}
        data-size={encounters.length}
      >
        {encounters.map((stage) => (
          <li key={stage.id}>
            <Encounter stage={stage} best={save.best[stage.id]} playable={canPlay(stage)} />
          </li>
        ))}
      </ul>
    </main>
  )
}

function Encounter({ stage, best, playable }: { stage: Stage; best?: number; playable: boolean }) {
  const title = (
    <>
      <span className="hi-encounter__art">
        <FoeSprite art={stage.battle.forms[stage.battle.forms.length - 1].art} />
      </span>
      <b>
        <span>{stage.id}</span> {stage.name}
      </b>
    </>
  )
  if (!playable) {
    const previous = stages[stages.indexOf(stage) - 1]
    return (
      <span className="hi-encounter is-locked">
        {title}
        <small>
          <Icon name="lock" />
          {previous.id}まで
          <wbr />
          クリアで解放
        </small>
      </span>
    )
  }
  return (
    <a className="hi-encounter" href={`#${stage.id}`} aria-current={best ? undefined : 'step'}>
      {title}
      <small>
        {stage.pool.length > stage.pick
          ? `${stage.pool.length}人から${stage.pick}人まで`
          : `${stage.pick}人`}
        {stage.battle.rounds > 1 && `・${stage.battle.rounds}周`}
      </small>
      {best ? (
        <span className="hi-encounter__record">
          <span>自己ベスト </span>
          {best}ターン
        </span>
      ) : null}
    </a>
  )
}
