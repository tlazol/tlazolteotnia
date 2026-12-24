import { createFileRoute } from '@tanstack/react-router'
import gameFonts from 'virtual:ichiretsu-fonts'
import { IchiretsuGame } from '#/components/ichiretsu/game'
import { getIchiretsuHead } from '#/lib/seo'
import gameCss from '../styles/ichiretsu.css?url'

// One cut each. Claiming every weight keeps browsers from smearing it into a bolder one.
const face = (family: string, href: string) =>
  `@font-face{font-family:"${family}";font-weight:100 900;font-display:swap;src:url(${href})}`

export const Route = createFileRoute('/app/ichiretsu')({
  head: () => {
    const head = getIchiretsuHead()
    return {
      ...head,
      links: [
        ...head.links,
        ...Object.values(gameFonts).map((href) => ({
          rel: 'preload',
          as: 'font',
          crossOrigin: 'anonymous' as const,
          href
        })),
        { rel: 'stylesheet', href: gameCss }
      ],
      styles: [
        {
          children:
            face('Ichiretsu Display', gameFonts.display) +
            face('Ichiretsu Number', gameFonts.number)
        }
      ]
    }
  },
  component: IchiretsuGame
})
