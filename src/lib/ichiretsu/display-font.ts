import { chapters, stages } from './stages.ts'

// The display face is only used for titles, so ask for just those characters.
const titles = [
  '百人一列図鑑勝負手目控え済味方敵はじめるつづきからいざ、戦うもう一度見る',
  '一二三四五六七八九十0123456789-',
  ...chapters.map((chapter) => chapter.name),
  ...stages.map((stage) => stage.name)
].join('')
const href = `https://fonts.googleapis.com/css2?family=Shippori+Mincho+B1:wght@800&text=${encodeURIComponent(
  [...new Set(titles)].sort().join('')
)}&display=swap`

export function loadDisplayFont() {
  if (document.querySelector('link[data-ichiretsu-font]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.dataset.ichiretsuFont = ''
  document.head.appendChild(link)
}
