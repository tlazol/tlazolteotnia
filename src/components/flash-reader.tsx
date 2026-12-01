import { Link } from '@tanstack/react-router'
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import {
  buildFlashCards,
  codeClose,
  codeOpen,
  estimateFlashReadingMs,
  type FlashCard,
  type FlashSpeed,
  flashSpeeds,
  getFlashCardDuration,
  getVisibleLength,
  strongClose,
  strongOpen
} from '#/lib/flash-reader'
import { getRevealEffect, scatter, splitForReveal } from '#/lib/flash-reveal'
import type { ResidentDesign } from '#/lib/island-residents'
import { authorName, getBlogPostOgImagePath, siteName } from '#/lib/site'
import { MarkdownBody } from './markdown-body'
import { SlideResident } from './slide-resident'

const speedStorageKey = 'flash-reader-speed'
const speedOrder: FlashSpeed[] = ['slow', 'normal', 'fast']
const swipeThreshold = 48

export function FlashReader({
  post,
  recommendations,
  resident,
  children
}: {
  post: BlogPost
  recommendations: BlogPostSummary[]
  resident?: ResidentDesign
  children: ReactNode
}) {
  const cards = useMemo(() => buildFlashCards(post.title, post.body), [post.title, post.body])
  const [speed, setSpeed] = useState<FlashSpeed>('normal')
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  // Which way the last move went, so a slide enters from the side it came from.
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  // Characters are split only in the browser, after the server's plain text has hydrated.
  const [hydrated, setHydrated] = useState(false)
  const details = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    setHydrated(true)
    setSpeed(readStoredSpeed())
    setPlaying(
      !document.hidden &&
        !details.current?.open &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }, [])
  const swipeStart = useRef<{ x: number; y: number; scrolling: boolean } | null>(null)
  const done = index === cards.length
  const card = cards[index]
  const duration = card && getFlashCardDuration(card, speed)
  const waiting = duration === null
  const exposure = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | null>(null)

  // Keep a shot across consecutive captions. Cut at a heading, or after a long passage.
  const shots = useMemo(() => {
    let start = 0
    let chapter = ''
    let illustration: Extract<FlashCard, { kind: 'block' }>['illustration']
    return cards.map((item, i) => {
      if (item.kind === 'heading' || i - start >= 8) {
        start = i
        illustration = undefined
      }
      if (item.kind === 'heading') chapter = item.text
      if (item.kind === 'block') {
        illustration = item.illustration
        start = i
      }
      return {
        chapter,
        illustration: item.kind === 'text' || item.kind === 'list' ? illustration : undefined
      }
    })
  }, [cards])
  const { chapter, illustration } = shots[Math.min(index, cards.length - 1)]
  const still = !done && illustration
  const remainingMs = useMemo(
    () => estimateFlashReadingMs(cards.slice(index), speed),
    [cards, index, speed]
  )
  const current = Math.min(index + 1, cards.length)

  useEffect(() => {
    function pauseWhenHidden() {
      if (document.hidden) setPlaying(false)
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden)
  }, [])

  useEffect(() => {
    if (!duration || !exposure.current) return
    const clock = exposure.current.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration, fill: 'forwards' }
    )
    clock.pause()
    clock.onfinish = () => {
      setDirection('forward')
      setIndex(index + 1)
    }
    animation.current = clock
    return () => {
      clock.onfinish = null
      clock.cancel()
      animation.current = null
    }
  }, [index, duration])

  useEffect(() => {
    if (playing) animation.current?.play()
    else animation.current?.pause()
  }, [playing, index, duration])

  // A manual move (buttons, keys, taps, swipes, the seek bar) hands control to the reader,
  // so auto-advance stops until they press play again. Moving on from a card that waits
  // for the reader is the same as "つづける", so it leaves playback as it was.
  function moveTo(next: number, keepPlaying = false) {
    setDirection(next < index ? 'back' : 'forward')
    setIndex(next)
    if (!keepPlaying) setPlaying(false)
  }

  function step(delta: number) {
    moveTo(Math.max(0, Math.min(cards.length, index + delta)), waiting && delta > 0)
  }

  function togglePlaying() {
    if (done || waiting) {
      setPlaying(true)
      setDirection('forward')
      setIndex(done ? 0 : index + 1)
    } else {
      setPlaying(!playing)
    }
  }

  function beginGesture(x: number, y: number, target: EventTarget) {
    if (target instanceof Element && target.closest('a, button, input, iframe')) {
      swipeStart.current = null
      return
    }
    const sheet = target instanceof Element && target.closest('.flash-reader__sheet')
    swipeStart.current = { x, y, scrolling: !!sheet && sheet.scrollHeight > sheet.clientHeight + 1 }
  }

  // Returns whether the gesture moved the reader, so the caller can suppress the click
  // a touch would synthesize on whatever the new card put under the finger.
  function finishGesture(x: number, y: number, stage: HTMLElement): boolean {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start) return false
    const dx = x - start.x
    const dy = y - start.y
    const vertical = Math.abs(dy) > Math.abs(dx)
    const travel = vertical ? dy : dx
    if (Math.abs(travel) < 10) {
      const { left, width } = stage.getBoundingClientRect()
      step(x < left + width / 2 ? -1 : 1)
      return true
    }
    if (!waiting && !done && Math.abs(travel) > swipeThreshold && !(vertical && start.scrolling)) {
      step(travel < 0 ? 1 : -1)
      return true
    }
    return false
  }

  function changeSpeed() {
    const next = speedOrder[(speedOrder.indexOf(speed) + 1) % speedOrder.length]
    setSpeed(next)
    try {
      window.localStorage.setItem(speedStorageKey, next)
    } catch {
      // Keep this session's choice when storage is unavailable.
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('.flash-card__block') &&
      event.key.startsWith('Arrow')
    )
      return
    if (event.target instanceof HTMLInputElement || event.altKey || event.metaKey || event.ctrlKey)
      return
    if (event.target instanceof HTMLButtonElement && (event.key === ' ' || event.key === 'Enter'))
      return
    if (event.key === ' ' || event.key === 'k') {
      event.preventDefault()
      togglePlaying()
    } else if (event.key === 'ArrowRight' || event.key === 'l') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowLeft' || event.key === 'j') {
      event.preventDefault()
      step(-1)
    }
  }

  const playbackLabel = done ? 'もう一回' : waiting ? 'つづける' : playing ? '一時停止' : '再生'
  const context = card?.kind === 'block' ? card.label : chapter || post.tags[0] || siteName

  return (
    <>
      <section
        className="flash-reader"
        aria-label="記事ショート"
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div
          className="flash-reader__film"
          data-kind={done ? 'end' : card.kind}
          data-hydrated={hydrated || undefined}
          style={
            { '--tempo': flashSpeeds[speed].scale / flashSpeeds.normal.scale } as CSSProperties
          }
        >
          <div className="flash-reader__top">
            <span className="flash-reader__context">{context}</span>
            <span className="flash-reader__folio" aria-hidden="true">
              {current} / {cards.length}
            </span>
            <div className="flash-reader__exposure" aria-hidden="true">
              <span ref={exposure} />
            </div>
          </div>
          <div
            className="flash-reader__stage"
            aria-live={playing && !waiting && !done ? 'off' : 'polite'}
            onTouchStart={(event) => {
              const touch = event.touches[0]
              if (event.touches.length === 1)
                beginGesture(touch.clientX, touch.clientY, event.target)
              else swipeStart.current = null
            }}
            onTouchCancel={() => {
              swipeStart.current = null
            }}
            onTouchEnd={(event) => {
              const touch = event.changedTouches[0]
              if (
                event.touches.length === 0 &&
                finishGesture(touch.clientX, touch.clientY, event.currentTarget) &&
                event.cancelable
              )
                event.preventDefault()
            }}
            onPointerDown={(event) => {
              if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0)
                beginGesture(event.clientX, event.clientY, event.target)
            }}
            onPointerCancel={(event) => {
              if (event.pointerType !== 'touch') swipeStart.current = null
            }}
            onPointerUp={(event) => {
              if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0)
                finishGesture(event.clientX, event.clientY, event.currentTarget)
            }}
          >
            <div className="flash-reader__caption">
              <div key={index} className="flash-reader__sheet" data-direction={direction}>
                {done ? (
                  <div className="flash-reader__end">
                    {recommendations.length ? (
                      <nav aria-label="次に読む">
                        <h2>次に読む</h2>
                        <div className="flash-reader__suggestions">
                          {recommendations.map((item) => (
                            <Link
                              key={item.slug}
                              to="/blog/$slug"
                              params={{ slug: item.slug }}
                              preload={false}
                            >
                              <img
                                src={getBlogPostOgImagePath(item.slug)}
                                alt=""
                                width={1200}
                                height={630}
                              />
                              <span>{item.title}</span>
                            </Link>
                          ))}
                        </div>
                      </nav>
                    ) : (
                      <p>おしまい</p>
                    )}
                  </div>
                ) : (
                  <FlashCardView card={card} animate={hydrated} />
                )}
                {card?.kind === 'title' && (
                  <p className="flash-reader__byline">
                    {authorName} <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
                  </p>
                )}
                {still && (
                  <img
                    className="flash-reader__illustration"
                    src={still.src}
                    alt={still.alt}
                    draggable={false}
                  />
                )}
              </div>
            </div>
            {resident && <SlideResident design={resident} playing={playing && !waiting && !done} />}
          </div>
          <div className="flash-reader__transport">
            <input
              className="flash-reader__seek"
              type="range"
              min={1}
              max={cards.length}
              value={current}
              aria-label="読む位置"
              aria-valuetext={`${cards.length}枚中${current}枚目`}
              style={
                {
                  '--progress': `${((current - 1) / Math.max(cards.length - 1, 1)) * 100}%`
                } as CSSProperties
              }
              onChange={(event) => moveTo(Number(event.currentTarget.value) - 1)}
            />
            <div className="flash-reader__controls">
              <button
                className="flash-reader__speed"
                type="button"
                aria-label={`再生速度：${flashSpeeds[speed].label}`}
                onClick={changeSpeed}
              >
                {flashSpeeds[speed].label}
              </button>
              <button
                className="flash-reader__skip"
                type="button"
                aria-label="前のスライドへ"
                title="前のスライドへ"
                disabled={index === 0}
                onClick={() => step(-1)}
              >
                <span className="flash-reader__glyph flash-reader__glyph--prev" />
              </button>
              <button
                className="flash-reader__play"
                data-action={done ? 'replay' : waiting ? 'continue' : undefined}
                type="button"
                aria-label={playbackLabel}
                title={playbackLabel}
                data-post-initial-focus
                onClick={togglePlaying}
              >
                {done || waiting ? (
                  <>
                    {playbackLabel}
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
                    className={`flash-reader__glyph flash-reader__glyph--${playing && !waiting && !done ? 'pause' : 'play'}`}
                  />
                )}
              </button>
              <button
                className="flash-reader__skip"
                type="button"
                aria-label="次のスライドへ"
                title="次のスライドへ"
                disabled={done}
                onClick={() => step(1)}
              >
                <span className="flash-reader__glyph flash-reader__glyph--next" />
              </button>
              <span className="flash-reader__time">
                {waiting
                  ? '手動送り'
                  : !playing && !done
                    ? '一時停止中'
                    : `残り ${formatRemaining(remainingMs)}`}
              </span>
            </div>
          </div>
        </div>
      </section>
      <details
        ref={details}
        className="article-transcript"
        onToggle={(event) => {
          const transcript = event.currentTarget
          if (event.target !== transcript || !transcript.open) return
          setPlaying(false)
          // A deep link into the article already scrolls to its own destination.
          if (!transcript.querySelector(':target')) {
            transcript.querySelector('summary')?.scrollIntoView({ block: 'start' })
          }
        }}
      >
        <summary>
          <span className="article-transcript__label">文章で読む</span>
          <span className="article-transcript__collapse">本文を閉じる</span>
        </summary>
        {children}
      </details>
    </>
  )
}

function FlashCardView({ card, animate = false }: { card: FlashCard; animate?: boolean }) {
  if (card.kind === 'block') {
    return <FlashBlock card={card} />
  }
  if (card.kind === 'list') {
    const List = card.ordered ? 'ol' : 'ul'
    return (
      <List className="flash-card__list" start={card.start}>
        {card.items.map((item, index) => (
          <li key={index} style={{ '--item': index } as CSSProperties}>
            {item.map((child, childIndex) => (
              <FlashCardView key={childIndex} card={child} />
            ))}
          </li>
        ))}
      </List>
    )
  }
  const length = getVisibleLength(card.text)
  const quote = card.kind === 'text' && card.quote
  const effect = animate ? getRevealEffect(card.kind, quote) : undefined
  // A heading's foil is clipped to its text, which moving letters would escape,
  // so it slides in whole; the other kinds bring each letter in on its own.
  const split = effect && effect !== 'slide'
  return (
    <p
      className={`flash-card flash-card--${card.kind}`}
      data-quote={quote || undefined}
      data-density={length > 38 ? 'long' : length <= 12 ? 'short' : undefined}
      data-reveal={effect}
    >
      {split ? (
        <>
          <span className="sr-only">{renderMarkedText(card.text)}</span>
          <RevealText text={card.text} letter={card.kind === 'title'} />
        </>
      ) : (
        renderMarkedText(card.text)
      )}
    </p>
  )
}

// Every character gets its turn (--i) to arrive; the effect itself is in CSS.
function RevealText({ text, letter }: { text: string; letter: boolean }) {
  const units = useMemo(() => splitForReveal(text), [text])
  const count = countChars(units)
  let turn = 0
  const charProps = () => {
    const i = turn++
    return {
      'data-last': i === count - 1 || undefined,
      style: { '--i': i, ...(letter && toScatter(i)) } as CSSProperties
    }
  }
  return (
    <span aria-hidden="true" className="reveal" style={{ '--count': count } as CSSProperties}>
      {units.map((unit, index) => {
        if (unit.kind === 'gap') return unit.text
        if (unit.kind === 'code') {
          const code = (
            <code className="reveal__unit reveal__char" {...charProps()}>
              {unit.text}
            </code>
          )
          return unit.strong ? <strong key={index}>{code}</strong> : <span key={index}>{code}</span>
        }
        return (
          <span key={index} className="reveal__unit">
            {unit.chars.map((char, charIndex) => {
              const glyph = (
                <span key={charIndex} className="reveal__char" {...charProps()}>
                  {char.text}
                </span>
              )
              return char.strong ? <strong key={charIndex}>{glyph}</strong> : glyph
            })}
          </span>
        )
      })}
    </span>
  )
}

function countChars(units: ReturnType<typeof splitForReveal>) {
  return units.reduce(
    (sum, unit) => sum + (unit.kind === 'word' ? unit.chars.length : unit.kind === 'code' ? 1 : 0),
    0
  )
}

function toScatter(index: number) {
  const { dx, dy, rot } = scatter(index)
  return { '--dx': `${dx}px`, '--dy': `${dy}px`, '--rot': `${rot}deg` }
}

function FlashBlock({ card }: { card: Extract<FlashCard, { kind: 'block' }> }) {
  const block = useRef<HTMLElement>(null)
  const [wide, setWide] = useState(false)
  useLayoutEffect(() => {
    const surface = block.current?.querySelector('pre, .markdown-table')
    if (!surface) return
    const measure = () => setWide(surface.scrollWidth > surface.clientWidth + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    return () => observer.disconnect()
  }, [])
  return (
    <>
      {wide && <p className="flash-card__scroll-hint">左右にスクロール ↔</p>}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: The scrollable code or table needs keyboard focus. */}
      <section ref={block} className="flash-card__block" tabIndex={0} aria-label={card.label}>
        <MarkdownBody body={card.markdown} />
      </section>
    </>
  )
}

function renderMarkedText(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = new RegExp(
    `${strongOpen}([^]*?)${strongClose}|${codeOpen}([^]*?)${codeClose}`,
    'g'
  )
  let last = 0

  for (const match of text.matchAll(pattern)) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    if (match[1] !== undefined) {
      nodes.push(<strong key={match.index}>{renderMarkedText(match[1])}</strong>)
    } else {
      nodes.push(<code key={match.index}>{match[2]}</code>)
    }
    last = match.index + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function readStoredSpeed(): FlashSpeed {
  try {
    const stored = window.localStorage.getItem(speedStorageKey)
    if (stored === 'slow' || stored === 'normal' || stored === 'fast') return stored
  } catch {
    // Fall through to the default.
  }
  return 'normal'
}

function formatRemaining(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
