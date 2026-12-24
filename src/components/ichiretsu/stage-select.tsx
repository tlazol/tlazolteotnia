import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { type Nature, natureNames } from '#/lib/ichiretsu/engine'
import { type Save, stageProgress } from '#/lib/ichiretsu/save'
import { playTap } from '#/lib/ichiretsu/sound'
import { chapters, type Stage, stages } from '#/lib/ichiretsu/stages'
import { Icon } from './icon'
import { FoeFace, FoePortrait } from './sprite'

/** The last form is the one that gives a stage its face. */
const faceOf = ({ battle }: Stage) => battle.forms[battle.forms.length - 1]

const listNatures = (natures: Nature[] = []) =>
  natures.map((nature) => natureNames[nature]).join('・')

export function StageSelect({
  save,
  initial,
  locked,
  close
}: {
  save: Save
  initial: Stage
  locked?: string
  close: () => void
}) {
  const [{ stage, from }, setShown] = useState({ stage: initial, from: 'right' })
  const strip = useRef<HTMLOListElement>(null)
  const swipe = useRef<number | null>(null)
  const { cleared, upNext, canPlay } = stageProgress(save.best)
  const playable = canPlay(stage)
  const encounters = stages.filter(({ chapter }) => chapter === stage.chapter)

  function show(next: Stage | undefined, focus = false) {
    if (!next || next === stage) return
    setShown({ stage: next, from: stages.indexOf(next) < stages.indexOf(stage) ? 'left' : 'right' })
    if (focus) wantsFocus.current = true
  }

  const wantsFocus = useRef(false)
  useLayoutEffect(() => {
    const tile = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (wantsFocus.current) tile?.focus({ preventScroll: true })
    wantsFocus.current = false
    tile?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [stage])

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Enter' && document.activeElement === document.body) {
        if (playable && !event.repeat) location.hash = stage.id
        return
      }
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      const turn = { ArrowUp: -1, ArrowDown: 1 }[event.key]
      if (!step && !turn) return
      event.preventDefault()
      playTap('pick')
      if (step) show(stages[stages.indexOf(stage) + step], true)
      else if (turn) show(openingOf(stage.chapter + turn), true)
    }
    addEventListener('keydown', navigate)
    return () => removeEventListener('keydown', navigate)
  })

  /** Where a chapter opens: on the stage to beat, or on its first one. */
  function openingOf(chapter: number) {
    return upNext?.chapter === chapter ? upNext : stages.find((item) => item.chapter === chapter)
  }

  function endSwipe(event: ReactPointerEvent) {
    const start = swipe.current
    swipe.current = null
    if (start === null) return
    const moved = event.clientX - start
    if (Math.abs(moved) < 44) return
    playTap('pick')
    show(stages[stages.indexOf(stage) + (moved < 0 ? 1 : -1)])
  }

  return (
    <main className="hi-select" data-chapter={stage.chapter + 1}>
      <div className="hi-scenery" />
      <div
        className="hi-select__art"
        aria-hidden="true"
        onPointerDown={(event) => {
          swipe.current = event.clientX
        }}
        onPointerUp={endSwipe}
        onPointerCancel={() => {
          swipe.current = null
        }}
      >
        <div className="hi-sun" />
        <div className="hi-select__slab" />
        <div
          className="hi-select__foe"
          key={`foe-${stage.id}`}
          data-from={from}
          data-locked={!playable || undefined}
        >
          <FoePortrait art={faceOf(stage).art} />
        </div>
      </div>

      <header className="hi-top">
        <button type="button" className="hi-tool hi-back" onClick={close}>
          <Icon name="back" />
          タイトル
        </button>
        <h1 className="sr-only">面を選ぶ</h1>
        <p className="hi-select__score">
          クリア <b>{cleared}</b>/{stages.length}
        </p>
      </header>
      <fieldset className="hi-nav">
        <legend>章を選ぶ</legend>
        {chapters.map((chapter, i) => (
          <button
            type="button"
            key={chapter.name}
            aria-pressed={stage.chapter === i}
            onClick={() => stage.chapter !== i && show(openingOf(i))}
          >
            {chapter.name}
          </button>
        ))}
      </fieldset>

      <Brief key={stage.id} stage={stage} best={save.best[stage.id]} />
      {locked && upNext && stage === initial && (
        <p className="hi-select__notice" role="status">
          {locked} は未解放です。まずは {upNext.id} をクリアしよう。
        </p>
      )}

      <ol ref={strip} className="hi-strip" aria-label={chapters[stage.chapter].name}>
        {encounters.map((item) => {
          const open = canPlay(item)
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item === stage}
                aria-label={`${item.id} ${item.name}${open ? '' : '　未解放'}`}
                data-state={!open ? 'locked' : save.best[item.id] ? undefined : 'next'}
                onClick={() => {
                  if (item !== stage) show(item)
                  else if (open) location.hash = item.id
                }}
              >
                <FoeFace art={faceOf(item).art} />
                <span className="hi-strip__number">{item.id.split('-')[1]}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {playable ? (
        <a className="hi-button hi-go" href={`#${stage.id}`}>
          挑む
        </a>
      ) : (
        <p className="hi-go is-locked">
          <Icon name="lock" />
          {stages[stages.indexOf(stage) - 1].id}のクリアで解放
        </p>
      )}
    </main>
  )
}

function Brief({ stage, best }: { stage: Stage; best?: number }) {
  const { battle } = stage
  const chapter = chapters[stage.chapter]
  const foes = battle.forms.map((form) => form.name).join('、')
  // Later forms can turn a weakness around, so only a single form tells its own here.
  const only = battle.forms.length === 1 ? battle.forms[0] : undefined
  const weak = listNatures(only?.weak)
  const resist = listNatures(only?.resist)
  return (
    <section className="hi-brief" aria-live="polite">
      <p className="hi-brief__id">{stage.id}</p>
      <h2 style={{ '--length': stage.name.length } as React.CSSProperties}>{stage.name}</h2>
      {stage.id.endsWith('-1') ? (
        <p className="hi-brief__opening">{chapter.opening}</p>
      ) : (
        foes !== stage.name && <p className="hi-brief__foes">{foes}</p>
      )}
      <dl>
        <div>
          <dt>編成</dt>
          <dd>
            {stage.pool.length > stage.pick && (
              <>
                <b>{stage.pool.length}</b>人から
              </>
            )}
            <b>{stage.pick}</b>人
          </dd>
        </div>
        {battle.rounds > 1 && (
          <div>
            <dt>行動順</dt>
            <dd>
              <b>{battle.rounds}</b>周
            </dd>
          </div>
        )}
        {battle.forms.length > 1 && (
          <div>
            <dt>敵</dt>
            <dd>
              <b>{battle.forms.length}</b>形態
            </dd>
          </div>
        )}
        {weak && (
          <div>
            <dt>弱点</dt>
            <dd>{weak}</dd>
          </div>
        )}
        {resist && (
          <div>
            <dt>耐性</dt>
            <dd>{resist}</dd>
          </div>
        )}
        {best ? (
          <div>
            <dt>自己ベスト</dt>
            <dd>
              <b>{best}</b>ターン
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  )
}
