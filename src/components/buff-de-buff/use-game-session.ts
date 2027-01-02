import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { type GameView, viewForHash } from '#/lib/buff-de-buff/navigation'
import {
  applySaveChange,
  emptySave,
  readSave,
  type SavedGame,
  writeSave
} from '#/lib/buff-de-buff/save'
import { playTap } from '#/lib/buff-de-buff/sound'
import type { Stage } from '#/lib/buff-de-buff/stages'

function showStages() {
  location.hash = 'stages'
}

function play(stage: Stage) {
  location.hash = stage.id
}

/** How long the curtain takes to cover the last view. The CSS follows the same clock. */
const COVER = 190
const depths = { lobby: 0, stages: 1, codex: 1, trek: 1, stage: 2 }

export type CurtainState = { step: 'shut' | 'open'; back: boolean }

export function useGameSession() {
  const [view, setView] = useState<GameView>({ at: 'lobby', chapter: 0 })
  const [lastStage, setLastStage] = useState<string>()
  const shown = useRef(view)
  const [curtain, setCurtain] = useState<CurtainState | null>(null)
  const change = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [save, setSave] = useState(emptySave)
  // A battle can finish or the hash can change before React commits the previous edit.
  const latest = useRef(emptySave)

  const update = useCallback<SavedGame['update']>((change) => {
    const next = applySaveChange(latest.current, change)
    if (next === latest.current) return
    latest.current = next
    setSave(next)
    writeSave(next)
  }, [])

  function swap(next: GameView) {
    shown.current = next
    if (next.at === 'stage') setLastStage(next.stage.id)
    setView(next)
  }

  /** Change the screen behind the curtain, which can wait for something on the old one to end. A
   * newer request replaces one still waiting. */
  function cross(swapScreen: () => void, { back = false, wait = 0 } = {}) {
    clearTimeout(change.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurtain(null)
      return swapScreen()
    }
    function shut() {
      playTap('cross')
      setCurtain({ step: 'shut', back })
      change.current = setTimeout(() => {
        swapScreen()
        setCurtain({ step: 'open', back })
      }, COVER)
    }
    if (wait) change.current = setTimeout(shut, wait)
    else shut()
  }
  const show = (next: GameView) =>
    cross(() => swap(next), { back: depths[next.at] < depths[shown.current.at] })

  // Hydrate the same lobby as the server before following a shared link.
  const follow = useEffectEvent(() =>
    show(viewForHash(location.hash, latest.current, shown.current.chapter))
  )
  useEffect(() => {
    const stored = readSave()
    latest.current = stored
    setSave(stored)
    swap(viewForHash(location.hash, stored))
    const onHashChange = () => follow()
    addEventListener('hashchange', onHashChange)
    return () => {
      removeEventListener('hashchange', onHashChange)
      clearTimeout(change.current)
    }
  }, [])

  useEffect(() => {
    if (view.at === 'stages' && view.locked) history.replaceState(history.state, '', '#stages')
  }, [view])

  function home() {
    // Removing the hash with pushState does not trigger hashchange.
    history.pushState(null, '', location.pathname)
    show({ at: 'lobby', chapter: shown.current.chapter })
  }

  // Dialogs and focused controls handle their own keys. Each screen only has to
  // identify its main command, including when it changes from Fight to Skip.
  const navigate = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' && event.key !== 'Enter') return
    if (document.querySelector('.bdb dialog[open]')) return
    if (event.key === 'Escape') {
      if (view.at === 'stage') showStages()
      else if (view.at !== 'lobby') home()
      return
    }
    if (event.repeat || document.activeElement !== document.body) return
    if (view.at !== 'stage' && (event.altKey || event.ctrlKey || event.metaKey)) return
    const command = document.querySelector<HTMLElement>('.bdb :is(button, a).bdb-go')
    // Stage selection has always followed the link silently on Enter.
    if (view.at === 'stages' && command instanceof HTMLAnchorElement) location.hash = command.hash
    else command?.click()
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => navigate(event)
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [])

  return { view, save, update, home, showStages, play, cross, lastStage, curtain }
}
