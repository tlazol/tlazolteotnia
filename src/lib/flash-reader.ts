import type { Token, Tokens } from 'marked'
import { getMarkdownVideo } from '#/lib/markdown'

type FlashText = {
  text: string
  inline?: Token[]
  hasCode?: boolean
}

type Illustration = { src: string; alt: string }

export type FlashCard =
  | { kind: 'title'; text: string }
  | ({ kind: 'heading' } & FlashText)
  | ({ kind: 'text'; quote?: boolean } & FlashText)
  | { kind: 'list'; ordered: boolean; start?: number; items: FlashCard[][] }
  | { kind: 'block'; token: Token; label: string; illustration?: Illustration }

export type FlashSpeed = 'slow' | 'normal' | 'fast'

export const flashSpeeds: Record<FlashSpeed, { label: string; scale: number }> = {
  slow: { label: 'ゆっくり', scale: 2 },
  normal: { label: 'ふつう', scale: 1.3 },
  fast: { label: 'はやい', scale: 0.84 }
}

// Match the citation section used by the blog, without swallowing headings like 「参考になった点」.
const referencesHeading = /^(?:参考(?:文献|資料|リンク)?|References)$/i

export function buildFlashCards(title: string, tokens: Token[]): FlashCard[] {
  const cards: FlashCard[] = [{ kind: 'title', text: title }]
  let referencesDepth: number | undefined
  for (const token of tokens) {
    if (token.type === 'heading') {
      const heading = token as Tokens.Heading
      if (referencesDepth !== undefined && heading.depth > referencesDepth) continue
      const content = prepareText(heading.tokens)
      referencesDepth = referencesHeading.test(content.text) ? heading.depth : undefined
      if (!referencesDepth && content.text) cards.push({ kind: 'heading', ...content })
    } else if (!referencesDepth) {
      addBlock(cards, token)
    }
  }
  return cards
}

function addBlock(cards: FlashCard[], token: Token, quote = false) {
  switch (token.type) {
    case 'heading': {
      const content = prepareText((token as Tokens.Heading).tokens)
      if (content.text) cards.push({ kind: 'heading', ...content })
      break
    }
    case 'paragraph':
    case 'text': {
      const paragraph = token as Tokens.Text | Tokens.Paragraph
      const inline = paragraph.tokens ?? [paragraph]
      const media = getMediaCard(token, inline)
      if (media) cards.push(media)
      else {
        const content = prepareText(inline)
        if (content.text) cards.push({ kind: 'text', ...content, ...(quote && { quote }) })
      }
      break
    }
    case 'blockquote':
      for (const child of (token as Tokens.Blockquote).tokens) addBlock(cards, child, true)
      break
    case 'list': {
      const list = token as Tokens.List
      const items = list.items.map((item) => {
        const children: FlashCard[] = []
        for (const child of item.tokens) addBlock(children, child, quote)
        return children
      })
      if (items.some((item) => item.length)) {
        cards.push({
          kind: 'list',
          ordered: list.ordered,
          start: typeof list.start === 'number' ? list.start : undefined,
          items
        })
      }
      break
    }
    case 'code':
      cards.push({
        kind: 'block',
        token,
        label: (token as Tokens.Code).lang?.trim() === 'mermaid' ? '図' : 'コード'
      })
      break
    case 'table':
      cards.push({ kind: 'block', token, label: '表' })
      break
  }
}

function hasImage(token: Token): boolean {
  return token.type === 'image' || ('tokens' in token && !!token.tokens?.some(hasImage))
}

function getMediaCard(
  token: Token,
  inline: Token[]
): Extract<FlashCard, { kind: 'block' }> | undefined {
  if (inline.some(hasImage)) {
    const meaningful = inline.filter((part) => part.type !== 'br' && part.raw.trim())
    const image =
      meaningful.length === 1 && meaningful[0].type === 'image'
        ? (meaningful[0] as Tokens.Image)
        : undefined
    const illustration = image?.href.startsWith('/images/')
      ? { src: image.href, alt: image.text }
      : undefined
    return { kind: 'block', label: '画像', token, illustration }
  }
  if (getMarkdownVideo(inline)) {
    // Tight list items are lexed as text; render a standalone video as a paragraph here too.
    const paragraph: Tokens.Paragraph = {
      type: 'paragraph',
      raw: token.raw,
      text: token.raw,
      tokens: inline
    }
    return { kind: 'block', label: '動画', token: paragraph }
  }
}

// Keep the parsed markup so links and emphasis have the same meaning in both reading modes.
// Plain text also serves chapter labels, visual density and the reading clock.
function prepareText(tokens: Token[]): FlashText {
  let text = ''
  let hasCode = false
  function visit(token: Token): Token[] {
    if (token.type === 'html' || (token.type === 'link' && /^#reference-\d+$/.test(token.href)))
      return []
    if ('tokens' in token && token.tokens) {
      return [{ ...token, tokens: token.tokens.flatMap(visit) }]
    }
    if (token.type === 'codespan') hasCode = true
    text += token.type === 'br' ? '\n' : 'text' in token ? token.text : ''
    return [token]
  }
  const inline = tokens.flatMap(visit)
  return {
    text: text.trim(),
    ...(inline.some((token) => token.type !== 'text' || token.tokens) && { inline }),
    hasCode: hasCode || undefined
  }
}

export function getFlashScenes(cards: FlashCard[]) {
  let chapterIndex = 0
  let shotStart = 0
  let illustration: Illustration | undefined
  return cards.map((card, index) => {
    if (card.kind === 'heading') {
      chapterIndex = index
    }
    if (card.kind === 'heading' || card.kind === 'block' || index - shotStart >= 8) {
      shotStart = index
      illustration = card.kind === 'block' ? card.illustration : undefined
    }
    return {
      chapterIndex,
      illustration: card.kind === 'text' || card.kind === 'list' ? illustration : undefined
    }
  })
}

// A null duration means "wait for the reader". This also applies to lists containing media.
export function getFlashCardDuration(card: FlashCard, speed: FlashSpeed = 'normal'): number | null {
  if (card.kind === 'block') return null
  if (card.kind === 'list') {
    let total = 0
    for (const item of card.items) {
      for (const child of item) {
        const duration = getFlashCardDuration(child, speed)
        if (duration === null) return null
        total += duration
      }
    }
    return total
  }
  const units = Array.from(card.text).reduce(
    (sum, char) => sum + (/^[ -~]$/.test(char) ? 0.6 : 1),
    0
  )
  const orientation = card.kind === 'title' ? 1000 : card.kind === 'heading' ? 700 : 100
  const technical = card.kind !== 'title' && card.hasCode ? 350 : 0
  const sentencePause = /[。！？.!?][」』）】”’"')\]]*$/.test(card.text) ? 130 : 0
  return Math.round(
    (Math.max(520, orientation + units * 48 + technical) + sentencePause) * flashSpeeds[speed].scale
  )
}

export function getFlashTimeline(cards: FlashCard[], speed: FlashSpeed) {
  const durations = cards.map((card) => getFlashCardDuration(card, speed))
  const remainingMs = new Array<number>(cards.length + 1)
  remainingMs[cards.length] = 0
  for (let i = cards.length - 1; i >= 0; i--) {
    // Assume a short look at each manual card when estimating the remaining time.
    remainingMs[i] = remainingMs[i + 1] + (durations[i] ?? 5000)
  }
  return { durations, remainingMs }
}
