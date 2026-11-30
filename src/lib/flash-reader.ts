import { marked, type Token, type Tokens } from 'marked'
import { getYouTubeEmbedUrl } from '#/lib/markdown'

// Private-use markers preserve bold and inline code within a text card.
export const strongOpen = ''
export const strongClose = ''
export const codeOpen = ''
export const codeClose = ''
const markerPattern = /[-]/g

export type FlashCard =
  | { kind: 'title'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string; quote?: boolean }
  | { kind: 'list'; ordered: boolean; start?: number; items: FlashCard[][] }
  | { kind: 'block'; markdown: string; label: string; illustration?: { src: string; alt: string } }

export type FlashSpeed = 'slow' | 'normal' | 'fast'

export const flashSpeeds: Record<FlashSpeed, { label: string; scale: number }> = {
  slow: { label: 'ゆっくり', scale: 1 },
  normal: { label: 'ふつう', scale: 0.65 },
  fast: { label: 'はやい', scale: 0.42 }
}

// Blocks wait for the reader, so the estimate assumes a short look at each one.
const blockEstimateMs = 5000
// Everything from the references heading on is citations, not prose.
const referencesHeading = /^参考/

type Context = { quote?: boolean }

export function buildFlashCards(title: string, body: string): FlashCard[] {
  const cards: FlashCard[] = [{ kind: 'title', text: title }]
  addBlocks(cards, marked.lexer(body), {})
  return cards
}

// Returns null for cards that wait for the reader instead of advancing on a timer.
export function getFlashCardDuration(card: FlashCard, speed: FlashSpeed = 'normal'): number | null {
  const scale = flashSpeeds[speed].scale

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
  // Japanese glyphs and strings of Latin characters occupy different reading widths.
  const visible = card.text.replace(markerPattern, '')
  const units = Array.from(visible).reduce((sum, char) => sum + (/^[ -~]$/.test(char) ? 0.6 : 1), 0)
  const orientation = card.kind === 'title' ? 1000 : card.kind === 'heading' ? 700 : 100
  const technical = card.text.includes(codeOpen) ? 350 : 0
  const sentencePause = /[。！？.!?][」』）】”’"')\]]*$/.test(visible) ? 130 : 0
  return Math.round((Math.max(520, orientation + units * 48 + technical) + sentencePause) * scale)
}

export function estimateFlashReadingMs(cards: FlashCard[], speed: FlashSpeed = 'normal') {
  return cards.reduce(
    (total, card) => total + (getFlashCardDuration(card, speed) ?? blockEstimateMs),
    0
  )
}

export function formatFlashDuration(ms: number) {
  const seconds = Math.max(1, Math.round(ms / 1000))
  const tens = Math.ceil(seconds / 10) * 10
  if (tens < 60) return `${tens}秒`
  return `${Math.max(1, Math.round(seconds / 60))}分`
}

export function getVisibleLength(text: string) {
  return text.replace(markerPattern, '').length
}

// Returns false once the references heading is reached, which ends the whole run.
function addBlocks(cards: FlashCard[], tokens: Token[], context: Context): boolean {
  for (const token of tokens) {
    if (!addBlock(cards, token, context)) return false
  }
  return true
}

function addBlock(cards: FlashCard[], token: Token, context: Context): boolean {
  switch (token.type) {
    case 'heading': {
      const text = toPlainText((token as Tokens.Heading).tokens)
        .replace(markerPattern, '')
        .trim()
      if (referencesHeading.test(text)) return false
      if (text) cards.push({ kind: 'heading', text })
      return true
    }
    case 'paragraph': {
      const paragraph = token as Tokens.Paragraph
      const block = getMediaCard(paragraph)
      if (block) {
        cards.push(block)
        return true
      }
      addText(cards, toPlainText(paragraph.tokens), context)
      return true
    }
    case 'text': {
      const text = token as Tokens.Text
      addText(cards, text.tokens ? toPlainText(text.tokens) : text.text, context)
      return true
    }
    case 'blockquote':
      return addBlocks(cards, (token as Tokens.Blockquote).tokens, { ...context, quote: true })
    case 'list': {
      const list = token as Tokens.List
      const items: FlashCard[][] = []
      const complete = list.items.every((item) => {
        const children: FlashCard[] = []
        const more = addBlocks(children, item.tokens, context)
        if (children.length) items.push(children)
        return more
      })
      if (items.length) {
        cards.push({
          kind: 'list',
          ordered: list.ordered,
          start: typeof list.start === 'number' ? list.start : undefined,
          items
        })
      }
      return complete
    }
    case 'code': {
      const code = token as Tokens.Code
      const label = code.lang?.trim() === 'mermaid' ? '図' : 'コード'
      cards.push({ kind: 'block', markdown: code.raw, label })
      return true
    }
    case 'table':
      cards.push({ kind: 'block', markdown: token.raw, label: '表' })
      return true
    default:
      // space, hr, def and raw HTML carry nothing worth flashing.
      return true
  }
}

function getMediaCard(
  paragraph: Tokens.Paragraph
): Extract<FlashCard, { kind: 'block' }> | undefined {
  const meaningful = paragraph.tokens.filter(
    (token) => !(token.type === 'text' && !token.raw.trim()) && token.type !== 'br'
  )
  const images = meaningful.filter((token): token is Tokens.Image => token.type === 'image')
  if (images.length) {
    const image = images.length === 1 && meaningful.length === 1 ? images[0] : undefined
    const illustration = image?.href.startsWith('/images/')
      ? { src: image.href, alt: image.text }
      : undefined
    return { kind: 'block', label: '画像', markdown: paragraph.raw, illustration }
  }

  const link = paragraph.tokens.length === 1 ? paragraph.tokens[0] : undefined
  if (link?.type === 'link' && link.text === link.href && getYouTubeEmbedUrl(link.href)) {
    return { kind: 'block', label: '動画', markdown: paragraph.raw }
  }
  return undefined
}

function addText(cards: FlashCard[], text: string, context: Context) {
  const paragraph = text.trim()
  if (paragraph.replace(markerPattern, '').trim()) {
    cards.push({ kind: 'text', text: paragraph, ...context })
  }
}

function toPlainText(tokens: Token[]): string {
  return tokens.map(toPlainTextToken).join('')
}

function toPlainTextToken(token: Token): string {
  switch (token.type) {
    case 'text': {
      const text = token as Tokens.Text
      return text.tokens ? toPlainText(text.tokens) : text.text
    }
    case 'escape':
      return (token as Tokens.Escape).text
    case 'strong':
      return `${strongOpen}${toPlainText((token as Tokens.Strong).tokens)}${strongClose}`
    case 'em':
    case 'del':
      return toPlainText((token as Tokens.Em).tokens)
    case 'codespan':
      return `${codeOpen}${(token as Tokens.Codespan).text}${codeClose}`
    case 'br':
      return '\n'
    case 'link': {
      const link = token as Tokens.Link
      // In-page anchors are citation marks like [1]; they mean nothing without the list.
      return link.href.startsWith('#') ? '' : toPlainText(link.tokens)
    }
    case 'image':
    case 'html':
      return ''
    default: {
      const unknown = token as { text?: unknown }
      return typeof unknown.text === 'string' ? unknown.text : ''
    }
  }
}
