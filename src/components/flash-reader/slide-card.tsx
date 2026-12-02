import { type CSSProperties, memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { BlogPostSummary } from '#/lib/blog-post'
import type { FlashCard } from '#/lib/flash-reader'
import { getRevealEffect, revealCharacters, splitForReveal } from '#/lib/flash-reveal'
import { authorName } from '#/lib/site'
import { ArticleSticker } from '../article-sticker'
import { MarkdownBlocks, renderMarkdownInline } from '../markdown-body'

export const SlideCard = memo(function SlideCard({
  card,
  post,
  animate = false
}: {
  card: FlashCard
  post: BlogPostSummary
  animate?: boolean
}) {
  if (card.kind === 'title') {
    return (
      <>
        <ArticleSticker post={post} />
        <p className="flash-reader__byline">
          {authorName} <time dateTime={post.date}>{post.date.replaceAll('-', '.')}</time>
        </p>
      </>
    )
  }
  if (card.kind === 'block') return <FlashBlock card={card} />
  if (card.kind === 'list') {
    const List = card.ordered ? 'ol' : 'ul'
    return (
      <List className="flash-card__list" start={card.start}>
        {card.items.map((item, index) => (
          <li key={index} style={{ '--item': index } as CSSProperties}>
            {item.map((child, childIndex) => (
              <SlideCard key={childIndex} card={child} post={post} />
            ))}
          </li>
        ))}
      </List>
    )
  }
  return <TextCard card={card} animate={animate} />
})

type Prose = Extract<FlashCard, { kind: 'text' | 'heading' }>

function TextCard({ card, animate }: { card: Prose; animate: boolean }) {
  const quote = card.kind === 'text' && card.quote
  const effect = animate ? getRevealEffect(card.kind, quote) : undefined
  const content = useMemo(() => {
    if (effect === 'type' || effect === 'float') return revealText(card)
    return card.inline ? renderMarkdownInline(card.inline) : card.text
  }, [card, effect])
  const length = Array.from(card.text).length
  const Tag = card.kind === 'heading' ? 'h2' : 'p'
  return (
    <Tag
      className={`flash-card flash-card--${card.kind}`}
      data-quote={quote || undefined}
      data-density={length > 38 ? 'long' : length <= 12 ? 'short' : undefined}
      data-reveal={effect}
    >
      {content}
    </Tag>
  )
}

function revealText(card: Prose) {
  let turn = 0
  function glyph(value: string) {
    const index = turn++
    return (
      <span key={index} className="reveal__char" style={{ '--i': index } as CSSProperties}>
        {value}
      </span>
    )
  }
  // Decorate only a leaf's visual text. The surrounding link or emphasis is rendered
  // once, with its original accessible name and focus behavior.
  function decorateText(value: string, code = false) {
    const visible = code
      ? glyph(value)
      : splitForReveal(value).map((word, index) =>
          word.trim() ? (
            <span key={index} className="reveal__unit">
              {revealCharacters(word).map(glyph)}
            </span>
          ) : (
            word
          )
        )
    return (
      <>
        <span className="sr-only">{value}</span>
        <span aria-hidden="true">{visible}</span>
      </>
    )
  }
  const content = card.inline
    ? renderMarkdownInline(card.inline, { decorateText })
    : decorateText(card.text)
  return (
    <span className="reveal" style={{ '--count': Math.max(1, turn) } as CSSProperties}>
      {content}
    </span>
  )
}

function FlashBlock({ card }: { card: Extract<FlashCard, { kind: 'block' }> }) {
  const block = useRef<HTMLElement>(null)
  const [wide, setWide] = useState(false)
  useLayoutEffect(() => {
    const surface = block.current?.querySelector<HTMLElement>('pre, .markdown-table')
    if (!surface) return
    function measure(element: HTMLElement) {
      const overflowing = element.scrollWidth > element.clientWidth + 1
      setWide(overflowing)
      if (overflowing) {
        element.tabIndex = 0
        element.setAttribute('role', 'region')
        element.setAttribute('aria-label', `${card.label}（左右にスクロール）`)
      } else {
        element.removeAttribute('tabindex')
        element.removeAttribute('role')
        element.removeAttribute('aria-label')
      }
    }
    measure(surface)
    const observer = new ResizeObserver(() => measure(surface))
    observer.observe(surface)
    return () => observer.disconnect()
  }, [card])
  return (
    <section ref={block} className="flash-card__block" aria-label={card.label}>
      {wide && <p className="flash-card__scroll-hint">左右にスクロール ↔</p>}
      <MarkdownBlocks tokens={[card.token]} omitAnchors />
    </section>
  )
}
