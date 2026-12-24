import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { type GameView, viewForHash } from '#/lib/ichiretsu/navigation'
import {
  emptySave,
  readSave,
  type Save,
  stageProgress,
  stageToShow,
  writeSave
} from '#/lib/ichiretsu/save'
import { playTap, wakeSound } from '#/lib/ichiretsu/sound'
import { type Stage, stages } from '#/lib/ichiretsu/stages'
import { units } from '#/lib/ichiretsu/units'
import { copyrightCurrentYear, getCopyrightText } from '#/lib/site'
import { BattleScreen } from './battle'
import { SoundToggle } from './battle-field'
import { Codex } from './codex'
import { Icon } from './icon'
import { Logo } from './logo'
import { Sprite } from './sprite'
import { StageSelect } from './stage-select'

/** How long the curtain takes to cover the last view. The CSS follows the same clock. */
const COVER = 190
const depths = { lobby: 0, stages: 1, codex: 1, stage: 2 }

type Curtain = { step: 'shut' | 'open'; back: boolean }

function useGameSession() {
  const [view, setView] = useState<GameView>({ at: 'lobby', chapter: 0 })
  const shown = useRef(view)
  const [curtain, setCurtain] = useState<Curtain | null>(null)
  const change = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [save, setSave] = useState(emptySave)
  // A battle can finish or the hash can change before React commits the previous edit.
  const latest = useRef(emptySave)

  function update(change: Partial<Save>) {
    const next = { ...latest.current, ...change }
    latest.current = next
    setSave(next)
    writeSave(next)
  }

  function swap(next: GameView) {
    shown.current = next
    setView(next)
  }

  /** Change views behind the curtain. A newer request replaces one still waiting. */
  function show(next: GameView) {
    clearTimeout(change.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return swap(next)
    const back = depths[next.at] < depths[shown.current.at]
    playTap('cross')
    setCurtain({ step: 'shut', back })
    change.current = setTimeout(() => {
      swap(next)
      setCurtain({ step: 'open', back })
    }, COVER)
  }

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

  const lastStage = useRef<string>(undefined)
  useEffect(() => {
    if (view.at === 'stage') lastStage.current = view.stage.id
    if (view.at === 'stages' && view.locked) history.replaceState(history.state, '', '#stages')
  }, [view])

  function home() {
    // Removing the hash with pushState does not trigger hashchange.
    history.pushState(null, '', location.pathname)
    show({ at: 'lobby', chapter: shown.current.chapter })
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

  return { view, save, update, home, showStages, play, lastStage, curtain }
}

/** A slab of black crosses the screen while the views change behind it. */
function Curtain({ step, back }: Curtain) {
  const ref = useRef<HTMLDivElement>(null)
  // As a popover it also covers the dialogs, which sit above everything else.
  useLayoutEffect(() => {
    const curtain = ref.current
    if (curtain?.showPopover && !curtain.matches(':popover-open')) curtain.showPopover()
  }, [step])
  return (
    <div
      ref={ref}
      popover="manual"
      className="hi-curtain"
      data-step={step}
      data-back={back || undefined}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (step === 'open') event.currentTarget.hidePopover?.()
      }}
    />
  )
}

export function IchiretsuGame() {
  const { view, save, update, home, showStages, play, lastStage, curtain } = useGameSession()

  // Each command answers in one place. Browsers only allow sound after a tap.
  function answer({ target }: React.MouseEvent) {
    const command = target instanceof Element && target.closest('button, a')
    if (!command || !save.sound) return
    wakeSound()
    playTap(
      command.matches('.hi-go') ? 'go' : command.matches('.hi-back, .hi-close') ? 'back' : 'pick'
    )
  }

  return (
    <div className="hi" data-view={view.at} onClickCapture={answer}>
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
          initial={stageToShow(save.best, view.locked ? undefined : lastStage.current)}
          locked={view.locked}
          close={home}
        />
      ) : view.at === 'codex' ? (
        <Codex close={home} />
      ) : (
        <Lobby save={save} update={update} />
      )}
      {curtain && <Curtain {...curtain} />}
    </div>
  )
}

// Fixed numbers, so that the server and the browser draw the same embers.
const embers = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 61.8 + 7) % 100}%`,
  width: 3 + (i % 3) * 2,
  animationDelay: `${-((i * 3.7) % 11)}s`,
  animationDuration: `${7 + ((i * 2.9) % 6)}s`
}))

function Lobby({ save, update }: { save: Save; update: (change: Partial<Save>) => void }) {
  const { cleared, upNext } = stageProgress(save.best)
  const start = upNext ?? stages[0]
  const menu = useRef<HTMLElement>(null)

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const items = [...(menu.current?.querySelectorAll('a') ?? [])]
      const index =
        document.activeElement instanceof HTMLAnchorElement
          ? items.indexOf(document.activeElement)
          : -1
      if (event.key === 'Enter' && !event.repeat && document.activeElement === document.body)
        items[0].click()
      // The menu climbs from the main command in the corner.
      const step = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0
      if (!step) return
      event.preventDefault()
      playTap('pick')
      items[(Math.max(0, index) + step + items.length) % items.length].focus()
    }
    addEventListener('keydown', navigate)
    return () => removeEventListener('keydown', navigate)
  }, [])

  return (
    <main className="hi-lobby">
      <div className="hi-scenery" />
      <div className="hi-embers" aria-hidden="true">
        {embers.map((style) => (
          <i key={style.left} style={style} />
        ))}
      </div>
      <header className="hi-top">
        <a className="hi-tool" href="/">
          <Icon name="back" />
          0rga.org
        </a>
        <SoundToggle save={save} update={update} />
      </header>
      <div className="hi-title">
        <h1>
          <Logo />
        </h1>
        <p>味方の行動順を決める戦闘パズル</p>
      </div>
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
      <nav ref={menu} aria-label="メインメニュー">
        <a className="hi-button hi-go" href={`#${start.id}`}>
          {cleared && upNext ? (
            <>
              続きから
              <small>
                <b>{start.id}</b> {start.name}
              </small>
            </>
          ) : cleared ? (
            '最初の面へ'
          ) : (
            'はじめる'
          )}
        </a>
        <div className="hi-commands">
          <a className="hi-tool" href="#stages">
            <Icon name="flow" /> 面を選ぶ
          </a>
          <a className="hi-tool" href="#codex">
            <Icon name="record" /> 遊び方と図鑑
          </a>
        </div>
      </nav>
      <p className="hi-copyright">{getCopyrightText(copyrightCurrentYear)}</p>
    </main>
  )
}
