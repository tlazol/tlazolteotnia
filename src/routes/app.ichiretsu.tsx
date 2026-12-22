import { createFileRoute } from '@tanstack/react-router'
import { IchiretsuGame } from '#/components/ichiretsu/game'
import { getIchiretsuHead } from '#/lib/seo'
import gameCss from '../styles/ichiretsu.css?url'

export const Route = createFileRoute('/app/ichiretsu')({
  head: () => {
    const head = getIchiretsuHead()
    return { ...head, links: [...head.links, { rel: 'stylesheet', href: gameCss }] }
  },
  component: IchiretsuGame
})
