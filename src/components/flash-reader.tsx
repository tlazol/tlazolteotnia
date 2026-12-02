import { Link } from '@tanstack/react-router'
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import type { BlogPost, BlogPostSummary } from '#/lib/blog-post'
import { type FlashCard, flashSpeeds, getFlashScenes } from '#/lib/flash-reader'
import type { ResidentDesign } from '#/lib/island-residents'
import { getBlogPostOgImagePath, siteName } from '#/lib/site'
import { ReaderControls } from './flash-reader/reader-controls'
import { readerShortcut, useReaderGestures } from './flash-reader/reader-input'
import { SlideCard } from './flash-reader/slide-card'
import { usePlayback } from './flash-reader/use-playback'
import { VideoEnabled } from './markdown-video'
import { SlideResident } from './slide-resident'

export function FlashReader({
  post,
  cards,
  recommendations,
  resident,
  children
}: {
  post: BlogPost
  cards: FlashCard[]
  recommendations: BlogPostSummary[]
  resident?: ResidentDesign
  children: ReactNode
}) {
  const reader = useRef<HTMLElement>(null)
  const transcript = useRef<HTMLDetailsElement>(null)
  // Preserve the native transcript's embed before hydration, including fragment visits.
  const [readingText, setReadingText] = useState<boolean | null>(null)
  useEffect(() => {
    setReadingText(transcript.current?.open ?? false)
  }, [])
  const playback = usePlayback(cards, transcript)
  const { index, playing, direction, speed, waiting, dispatch } = playback
  const card = cards[index]
  const done = index === cards.length
  const scenes = useMemo(() => getFlashScenes(cards), [cards])
  const scene = scenes[Math.min(index, cards.length - 1)]
  const chapters = useMemo(
    () =>
      cards.flatMap((item, i) => (item.kind === 'heading' ? [{ value: i, title: item.text }] : [])),
    [cards]
  )
  const chapter = cards[scene.chapterIndex]
  const atChapterStart = done || index === scene.chapterIndex
  const gestures = useReaderGestures(index, !waiting && !done, dispatch)
  const pause = () => dispatch({ type: 'pause' })

  return (
    <>
      <section
        ref={reader}
        className="flash-reader"
        aria-label="記事ショート"
        tabIndex={-1}
        onKeyDown={(event) => {
          const action = readerShortcut(event)
          if (!action) return
          event.preventDefault()
          dispatch(action)
        }}
      >
        <div
          className="flash-reader__film"
          data-kind={done ? 'end' : card.kind}
          style={
            { '--tempo': flashSpeeds[speed].scale / flashSpeeds.normal.scale } as CSSProperties
          }
        >
          <div className="flash-reader__top">
            <span className="flash-reader__context">
              {chapters.length > 0 ? (
                <select
                  className="flash-reader__chapters"
                  aria-label="章を選ぶ"
                  value={atChapterStart ? index : ''}
                  onFocus={pause}
                  onChange={(event) =>
                    dispatch({ type: 'seek', index: Number(event.currentTarget.value) })
                  }
                >
                  {!atChapterStart && (
                    <option value="" disabled hidden>
                      {chapter.kind === 'heading' ? chapter.text : '章を選ぶ'}
                    </option>
                  )}
                  <option value={0}>表紙</option>
                  {chapters.map(({ value, title }) => (
                    <option key={value} value={value}>
                      {title}
                    </option>
                  ))}
                  <option value={cards.length}>読了</option>
                </select>
              ) : card?.kind === 'block' ? (
                card.label
              ) : (
                post.tags[0] || siteName
              )}
            </span>
            <span className="flash-reader__folio" aria-hidden="true">
              {Math.min(index + 1, cards.length)} / {cards.length}
            </span>
            <div className="flash-reader__exposure" aria-hidden="true">
              <span ref={playback.exposure} />
            </div>
          </div>
          <div
            className="flash-reader__stage"
            aria-live={playing && !waiting && !done ? 'off' : 'polite'}
            onFocusCapture={pause}
            onScrollCapture={pause}
            {...gestures}
          >
            <div className="flash-reader__caption">
              <div key={index} className="flash-reader__sheet" data-direction={direction}>
                {done ? (
                  <ReaderEnd recommendations={recommendations} />
                ) : (
                  <VideoEnabled value={!readingText}>
                    <SlideCard card={card} post={post} animate={playback.motion} />
                  </VideoEnabled>
                )}
                {!done && scene.illustration && (
                  <img
                    className="flash-reader__illustration"
                    src={scene.illustration.src}
                    alt={scene.illustration.alt}
                    draggable={false}
                  />
                )}
              </div>
            </div>
            {resident && <SlideResident design={resident} />}
          </div>
          <ReaderControls playback={playback} count={cards.length} />
        </div>
      </section>
      {/* A fragment target can make the browser open this disclosure before hydration. */}
      <details
        suppressHydrationWarning
        ref={transcript}
        className="article-transcript"
        onToggle={(event) => {
          const details = event.currentTarget
          if (event.target !== details) return
          setReadingText(details.open)
          if (!details.open) {
            reader.current?.scrollIntoView({ block: 'nearest' })
            reader.current
              ?.querySelector<HTMLButtonElement>('[data-post-initial-focus]')
              ?.focus({ preventScroll: true })
            return
          }
          pause()
          if (!details.querySelector(':target')) {
            details.querySelector('summary')?.scrollIntoView({ block: 'start' })
          }
        }}
      >
        <summary>
          <span className="article-transcript__label">文章で読む</span>
          <span className="article-transcript__collapse">本文を閉じる</span>
        </summary>
        <VideoEnabled value={readingText !== false}>{children}</VideoEnabled>
      </details>
    </>
  )
}

function ReaderEnd({ recommendations }: { recommendations: BlogPostSummary[] }) {
  return (
    <div className="flash-reader__end">
      {recommendations.length ? (
        <nav aria-label="次に読む">
          <h2>次に読む</h2>
          <div className="flash-reader__suggestions">
            {recommendations.map((item) => (
              <Link key={item.slug} to="/blog/$slug" params={{ slug: item.slug }} preload={false}>
                <img src={getBlogPostOgImagePath(item.slug)} alt="" width={1200} height={630} />
                <span>{item.title}</span>
              </Link>
            ))}
          </div>
        </nav>
      ) : (
        <p>おしまい</p>
      )}
    </div>
  )
}
