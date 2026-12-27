import { useEffect, useLayoutEffect, useRef } from 'react'
import { type SavedGame, stageProgress, stageToShow } from '#/lib/buff-de-buff/save'
import { playTap, wakeSound } from '#/lib/buff-de-buff/sound'
import { stages } from '#/lib/buff-de-buff/stages'
import { units } from '#/lib/buff-de-buff/units'
import { copyrightCurrentYear, getCopyrightText } from '#/lib/site'
import { BattleScreen } from './battle'
import { SoundToggle } from './battle-field'
import { Codex } from './codex'
import { Icon } from './icon'
import { Logo } from './logo'
import { Sprite } from './sprite'
import { StageSelect } from './stage-select'
import { TrekScreen } from './trek'
import { type CurtainState, useGameSession } from './use-game-session'

/** A slab of black crosses the screen while the views change behind it. */
function Curtain({ step, back }: CurtainState) {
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
      className="bdb-curtain"
      data-step={step}
      data-back={back || undefined}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (step === 'open') event.currentTarget.hidePopover?.()
      }}
    />
  )
}

export function BuffDeBuffGame() {
  const { view, save, update, home, showStages, play, cross, lastStage, curtain } = useGameSession()

  // Each command answers in one place. Browsers only allow sound after a tap.
  function answer({ target }: React.MouseEvent) {
    const command = target instanceof Element && target.closest('button, a')
    if (!command || !save.sound) return
    wakeSound()
    playTap(
      command.matches('.bdb-back, .bdb-close, [aria-disabled="true"]')
        ? 'back'
        : command.matches('.bdb-go')
          ? 'go'
          : 'pick'
    )
  }

  return (
    <div className="bdb" data-view={view.at} onClickCapture={answer}>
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
          initial={stageToShow(save.best, view.locked ? undefined : lastStage)}
          locked={view.locked}
          close={home}
        />
      ) : view.at === 'codex' ? (
        <Codex close={home} />
      ) : view.at === 'trek' ? (
        <TrekScreen save={save} update={update} leave={home} cross={cross} />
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

function Lobby({ save, update }: SavedGame) {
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
    <main className="bdb-lobby">
      <div className="bdb-scenery" />
      <div className="bdb-embers" aria-hidden="true">
        {embers.map((style) => (
          <i key={style.left} style={style} />
        ))}
      </div>
      <header className="bdb-top">
        <a className="bdb-tool" href="/">
          <Icon name="back" />
          0rga.org
        </a>
        <SoundToggle save={save} update={update} />
      </header>
      <div className="bdb-title">
        <h1>
          <Logo />
        </h1>
        <p>味方の行動順を決める戦闘パズル</p>
      </div>
      <div className="bdb-parade" aria-hidden="true">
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
        <a className="bdb-button bdb-go" href={`#${start.id}`}>
          {cleared ? (
            <>
              {upNext ? '続きから' : '最初の面'}
              <small>
                <b>{start.id}</b> {start.name}
              </small>
            </>
          ) : (
            'はじめる'
          )}
        </a>
        <div className="bdb-commands">
          <a className="bdb-tool" href="#stages">
            <Icon name="flow" /> 面を選ぶ
          </a>
          <a className="bdb-tool" href="#codex">
            <Icon name="record" /> 遊び方と図鑑
          </a>
          <a className="bdb-tool" href="#trek">
            <Icon name="light" /> 出撃<small>（β版）</small>
          </a>
        </div>
      </nav>
      <p className="bdb-copyright">{getCopyrightText(copyrightCurrentYear)}</p>
    </main>
  )
}
