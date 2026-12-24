import { useEffect, useRef, useState } from 'react'
import { type GameView, viewForHash } from '#/lib/ichiretsu/navigation'
import { ichiretsuTitle } from '#/lib/ichiretsu/page'
import { emptySave, readSave, type Save, stageProgress, writeSave } from '#/lib/ichiretsu/save'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import { units } from '#/lib/ichiretsu/units'
import { copyrightCurrentYear, getCopyrightText } from '#/lib/site'
import { BattleScreen } from './battle'
import { Codex } from './codex'
import { Icon } from './icon'
import { Sprite } from './sprite'
import { StageSelect } from './stage-select'

function useGameSession() {
  const [view, setView] = useState<GameView>({ at: 'lobby', chapter: 0 })
  const [save, setSave] = useState(emptySave)
  // A battle can finish or the hash can change before React commits the previous edit.
  const latest = useRef(emptySave)

  function update(change: Partial<Save>) {
    const next = { ...latest.current, ...change }
    latest.current = next
    setSave(next)
    writeSave(next)
  }

  // Hydrate the same lobby as the server before following a shared link.
  useEffect(() => {
    const stored = readSave()
    latest.current = stored
    setSave(stored)
    setView(viewForHash(location.hash, stored))
    function onHashChange() {
      const hash = location.hash
      const current = latest.current
      setView((before) => viewForHash(hash, current, before.chapter))
    }
    addEventListener('hashchange', onHashChange)
    return () => removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (view.at === 'stages' && view.locked) history.replaceState(history.state, '', '#stages')
  }, [view])

  function home() {
    // Removing the hash with pushState does not trigger hashchange.
    history.pushState(null, '', location.pathname)
    setView(({ chapter }) => ({ at: 'lobby', chapter }))
  }

  function showStages() {
    location.hash = 'stages'
  }

  function play(stage: Stage) {
    location.hash = stage.id
  }

  useEffect(() => {
    function back(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('.hi dialog[open]')) return
      if (view.at === 'stage') showStages()
      else if (view.at !== 'lobby') home()
    }
    addEventListener('keydown', back)
    return () => removeEventListener('keydown', back)
  }, [view.at])

  return { view, save, update, home, showStages, play }
}

export function IchiretsuGame() {
  const { view, save, update, home, showStages, play } = useGameSession()

  return (
    <div className="hi" data-view={view.at}>
      {view.at === 'stage' ? (
        <BattleScreen
          key={view.hash}
          stage={view.stage}
          initial={view.order}
          save={save}
          update={update}
          leave={showStages}
          go={play}
        />
      ) : view.at === 'stages' ? (
        <StageSelect
          key={view.locked}
          save={save}
          initialChapter={view.chapter}
          locked={view.locked}
          close={home}
        />
      ) : view.at === 'codex' ? (
        <Codex close={home} />
      ) : (
        <Lobby save={save} />
      )}
    </div>
  )
}

function Lobby({ save }: { save: Save }) {
  const { cleared, upNext } = stageProgress(save.best)
  const menu = useRef<HTMLElement>(null)

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const items = [...(menu.current?.querySelectorAll('a') ?? [])]
      const index =
        document.activeElement instanceof HTMLAnchorElement
          ? items.indexOf(document.activeElement)
          : -1
      if (event.key === 'Enter' && document.activeElement === document.body) items[0].click()
      const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
      if (!step) return
      event.preventDefault()
      items[(Math.max(0, index) + step + items.length) % items.length].focus()
    }
    addEventListener('keydown', navigate)
    return () => removeEventListener('keydown', navigate)
  }, [])

  return (
    <main className="hi-lobby">
      <a className="hi-home" href="/">
        ‹ 0rga.org
      </a>
      <div className="hi-title">
        <h1>
          <span className="sr-only">{ichiretsuTitle}</span>
        </h1>
        <p>味方の行動順を決める戦闘パズル</p>
      </div>
      <nav className="hi-menu" ref={menu} aria-label="メインメニュー">
        <a href={`#${upNext?.id ?? stages[0].id}`}>
          <Icon name="sword" />
          {upNext && cleared ? (
            <>
              続きから <small>{upNext.id}</small>
            </>
          ) : cleared ? (
            '最初の面へ'
          ) : (
            'はじめる'
          )}
        </a>
        <a href="#stages">
          <Icon name="flag" />
          面を選ぶ
        </a>
        <a href="#codex">
          <Icon name="book" />
          遊び方と図鑑
        </a>
      </nav>
      <div className="hi-parade" aria-hidden="true">
        <div>
          {[0, 1].map((copy) => (
            <span key={copy}>
              {units.map((unit) => (
                <Sprite key={unit.id} id={unit.id} />
              ))}
            </span>
          ))}
        </div>
      </div>
      <p className="hi-copyright">{getCopyrightText(copyrightCurrentYear)}</p>
    </main>
  )
}
