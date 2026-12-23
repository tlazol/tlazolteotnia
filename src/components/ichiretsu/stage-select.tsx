import { useEffect, useRef, useState } from 'react'
import type { Save } from '#/lib/ichiretsu/save'
import { chapters, stages } from '#/lib/ichiretsu/stages'
import { kanji } from './parts'
import { FoeSprite } from './sprite'

export function StageSelect({
  save,
  initialChapter,
  close
}: {
  save: Save
  initialChapter: number
  close: () => void
}) {
  const [chapter, setChapter] = useState(initialChapter)
  const tabs = useRef<HTMLFieldSetElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const encounters = stages.filter((stage) => stage.chapter === chapter)
  const cleared = stages.filter((stage) => save.best[stage.id]).length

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
        } else if (event.key === 'ArrowDown') links[0].focus()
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
    <main className="hi-stages">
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
            <small>第{kanji(i + 1)}章</small>
            {item.name}
          </button>
        ))}
      </fieldset>
      <p className="hi-stages__intro" aria-live="polite">
        {chapters[chapter].text}
      </p>
      <ul
        ref={list}
        className="hi-encounters"
        aria-label={chapters[chapter].name}
        data-size={encounters.length}
      >
        {encounters.map((stage) => (
          <li key={stage.id}>
            <a className="hi-encounter" href={`#${stage.id}`}>
              <span className="hi-encounter__art">
                <FoeSprite art={stage.battle.forms[stage.battle.forms.length - 1].art} />
              </span>
              <b>
                <span>{stage.id}</span> {stage.name}
              </b>{' '}
              <small>
                {stage.pool.length > stage.pick
                  ? `${stage.pool.length}人から${stage.pick}人まで`
                  : `${stage.pick}人`}
                {stage.battle.rounds > 1 && `・${stage.battle.rounds}周`}
              </small>
              {save.best[stage.id] ? (
                <span className="hi-encounter__record">
                  <span>自己ベスト </span>
                  {save.best[stage.id]}手
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
