import { createFileRoute } from '@tanstack/react-router'
import gameFonts from 'virtual:buff-de-buff-fonts'
import { BuffDeBuffGame } from '#/components/buff-de-buff/game'
import { getBuffDeBuffHead } from '#/lib/seo'
import gameCss from '../styles/buff-de-buff.css?url'

// One cut each. Claiming every weight keeps browsers from smearing it into a bolder one.
const face = (family: string, href: string) =>
  `@font-face{font-family:"${family}";font-weight:100 900;font-display:swap;src:url(${href})}`

export const Route = createFileRoute('/app/buff-de-buff')({
  head: () => {
    const head = getBuffDeBuffHead()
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
            face('Buff de Buff Display', gameFonts.display) +
            face('Buff de Buff Number', gameFonts.number)
        }
      ]
    }
  },
  component: BuffDeBuffGame
})
