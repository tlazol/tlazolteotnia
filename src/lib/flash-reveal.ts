import { codeClose, codeOpen, strongClose, strongOpen } from '#/lib/flash-reader'

// How a slide's text arrives. Each card kind has its own entrance so the
// reader can tell a title, a chapter heading, and prose apart by motion alone.
export type RevealEffect = 'letter' | 'slide' | 'type' | 'float'

export type RevealUnit =
  | { kind: 'word'; chars: { text: string; strong: boolean }[] }
  | { kind: 'code'; text: string; strong: boolean }
  | { kind: 'gap'; text: string }

// Kinsoku: these never start a line, so they ride with the word before them.
const trailing =
  /^[、。，．,.!?！？」』）】〕〉》”’ー…‥・:;：；%)\]}〜~ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]+$/
// And these never end one, so they wait for the word after them.
const leading = /^[「『（【〔〈《“‘([{]+$/

export function getRevealEffect(kind: 'title' | 'heading' | 'text', quote?: boolean): RevealEffect {
  if (kind === 'title') return 'letter'
  if (kind === 'heading') return 'slide'
  return quote ? 'float' : 'type'
}

// Splits a card's marked text into unbreakable words of characters, so each
// character can animate on its own while lines still break between words.
export function splitForReveal(text: string, segment = segmentWords): RevealUnit[] {
  const units: RevealUnit[] = []
  let strong = false
  let pendingLead = ''
  let rest = text

  const pushWord = (word: string) => {
    const chars = Array.from(pendingLead + word, (char) => ({ text: char, strong }))
    const last = units.at(-1)
    if (!pendingLead && trailing.test(word) && last?.kind === 'word') {
      last.chars.push(...chars)
      return
    }
    units.push({ kind: 'word', chars })
    pendingLead = ''
  }

  const pushPlain = (plain: string) => {
    for (const piece of segment(plain)) {
      if (/^\s+$/.test(piece)) {
        if (pendingLead) pushWord('')
        units.push({ kind: 'gap', text: piece })
      } else if (leading.test(piece)) {
        pendingLead += piece
      } else {
        pushWord(piece)
      }
    }
  }

  while (rest) {
    const next = rest.search(new RegExp(`[${strongOpen}${strongClose}${codeOpen}]`))
    if (next === -1) {
      pushPlain(rest)
      break
    }
    pushPlain(rest.slice(0, next))
    const marker = rest[next]
    rest = rest.slice(next + 1)
    if (marker === codeOpen) {
      const end = rest.indexOf(codeClose)
      const code = end === -1 ? rest : rest.slice(0, end)
      if (pendingLead) pushWord('')
      units.push({ kind: 'code', text: code, strong })
      rest = end === -1 ? '' : rest.slice(end + 1)
    } else {
      if (pendingLead) pushWord('')
      strong = marker === strongOpen
    }
  }
  if (pendingLead) pushWord('')
  return units
}

let segmenter: Intl.Segmenter | null | undefined

// Word boundaries come from the browser, so server and client may differ;
// the caller only splits text after hydration.
function segmentWords(text: string): string[] {
  if (segmenter === undefined) {
    segmenter =
      typeof Intl !== 'undefined' && 'Segmenter' in Intl
        ? new Intl.Segmenter('ja', { granularity: 'word' })
        : null
  }
  if (!segmenter) return text.match(/\s+|[\w'-]+|[^\s\w]/g) ?? []
  return Array.from(segmenter.segment(text), (part) => part.segment)
}

// A steady scatter for the letter effect: the same card always flies the same way.
export function scatter(index: number) {
  const a = Math.sin(index * 12.9898 + 78.233) * 43758.5453
  const b = Math.sin(index * 39.3468 + 11.135) * 24634.6345
  const r1 = a - Math.floor(a)
  const r2 = b - Math.floor(b)
  return {
    dx: Math.round((r1 - 0.5) * 360),
    dy: Math.round(-80 - r2 * 160),
    rot: Math.round((r1 > 0.5 ? 1 : -1) * (200 + r2 * 340))
  }
}
