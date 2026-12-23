import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ichiretsuTitle } from '#/lib/ichiretsu/page'
import {
  decodeLine,
  emptySave,
  readSave,
  type Save,
  stageProgress,
  writeSave
} from '#/lib/ichiretsu/save'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import { units } from '#/lib/ichiretsu/units'
import { BattleScreen } from './battle'
import { Codex } from './codex'
import { Icon } from './icon'
import { Sprite } from './sprite'
import { StageSelect } from './stage-select'

type View =
  | { at: 'lobby' }
  | { at: 'stages'; chapter: number; locked?: string }
  | { at: 'codex' }
  | { at: 'stage'; stage: Stage; order: string[] }

export function IchiretsuGame() {
  const [view, setView] = useState<View>({ at: 'lobby' })
  const [save, setSave] = useState<Save>(emptySave)
  const latestSave = useEffectEvent(() => save)

  // The address keeps the stage, so the back button and shared links work.
  useEffect(() => {
    const stored = readSave()
    setSave(stored)
    let chapter = stageProgress(stored.best).upNext?.chapter ?? 0
    const follow = (current: Save) => {
      if (location.hash === '#stages') return setView({ at: 'stages', chapter })
      if (location.hash === '#codex') return setView({ at: 'codex' })
      const link = decodeLine(location.hash)
      const stage = link && stages.find((item) => item.id === link.stage)
      if (!stage) return setView({ at: 'lobby' })
      const { upNext, canPlay } = stageProgress(current.best)
      if (!canPlay(stage)) {
        chapter = upNext?.chapter ?? 0
        return setView({ at: 'stages', chapter, locked: stage.id })
      }
      chapter = stage.chapter
      setView({ at: 'stage', stage, order: startingOrder(stage, link.order, current.orders) })
    }
    follow(stored)
    const onHashChange = () => follow(latestSave())
    addEventListener('hashchange', onHashChange)
    return () => removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (view.at === 'stages' && view.locked) history.replaceState(history.state, '', '#stages')
  }, [view])

  function update(change: Partial<Save>) {
    setSave((before) => {
      const next = { ...before, ...change }
      writeSave(next)
      return next
    })
  }
  const open = (hash: string) => {
    if (hash) location.hash = hash
    else {
      history.pushState(null, '', location.pathname)
      setView({ at: 'lobby' })
    }
  }

  useEffect(() => {
    function back(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('.hi dialog[open]')) return
      if (view.at === 'stage') open('stages')
      else if (view.at !== 'lobby') open('')
    }
    addEventListener('keydown', back)
    return () => removeEventListener('keydown', back)
  }, [view])

  return (
    <div className="hi" data-view={view.at}>
      {view.at === 'stage' ? (
        <BattleScreen
          key={view.stage.id + view.order.join()}
          stage={view.stage}
          initial={view.order}
          save={save}
          update={update}
          leave={() => open('stages')}
          go={(stage) => open(stage.id)}
        />
      ) : view.at === 'stages' ? (
        <StageSelect
          key={view.locked}
          save={save}
          initialChapter={view.chapter}
          locked={view.locked}
          close={() => open('')}
        />
      ) : view.at === 'codex' ? (
        <Codex close={() => open('')} />
      ) : (
        <Lobby save={save} />
      )}
    </div>
  )
}

/** A shared line wins over the saved one; anything that no longer fits is dropped. */
function startingOrder(stage: Stage, shared: string[], saved: Save['orders']) {
  for (const wanted of [shared, saved[stage.id]]) {
    if (!Array.isArray(wanted)) continue
    const fit = [...new Set(wanted)].filter((id) => stage.pool.includes(id)).slice(0, stage.pick)
    const whole = stage.pool.length > stage.pick ? fit.length > 0 : fit.length === stage.pick
    if (whole) return fit
  }
  return stage.first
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
      <p className="hi-progress">
        クリア <b>{cleared}</b> / {stages.length} 面
      </p>
    </main>
  )
}
