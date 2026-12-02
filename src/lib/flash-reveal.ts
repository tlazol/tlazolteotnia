export type RevealEffect = 'slide' | 'type' | 'float'

// Kinsoku keeps opening brackets with the following word and punctuation with the preceding word.
const trailing =
  /^[、。，．,.!?！？」』）】〕〉》”’ー…‥・:;：；%)\]}〜~ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]+$/
const leading = /^[「『（【〔〈《“‘([{]+$/

export function getRevealEffect(kind: 'heading' | 'text', quote?: boolean): RevealEffect {
  if (kind === 'heading') return 'slide'
  return quote ? 'float' : 'type'
}

let words: Intl.Segmenter | undefined
let graphemes: Intl.Segmenter | undefined

// Use the browser's dictionaries only after hydration. CSS handles wrapping in the SSR text.
function segmentWords(text: string) {
  if (typeof Intl.Segmenter !== 'function') return text.match(/\s+|[\w'-]+|[^\s\w]/gu) ?? []
  words ??= new Intl.Segmenter('ja', { granularity: 'word' })
  return Array.from(words.segment(text), (part) => part.segment)
}

export function splitForReveal(text: string, segment = segmentWords): string[] {
  const units: string[] = []
  let opening = ''
  for (const piece of segment(text)) {
    if (leading.test(piece)) {
      opening += piece
    } else if (!opening && trailing.test(piece) && units.length && units.at(-1)?.trim()) {
      units[units.length - 1] += piece
    } else {
      units.push(opening + piece)
      opening = ''
    }
  }
  if (opening) units.push(opening)
  return units
}

export function revealCharacters(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)
  graphemes ??= new Intl.Segmenter('ja', { granularity: 'grapheme' })
  return Array.from(graphemes.segment(text), (part) => part.segment)
}
