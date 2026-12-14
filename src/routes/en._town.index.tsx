import { createFileRoute } from '@tanstack/react-router'
import { getHomeHead } from '#/lib/seo'

export const Route = createFileRoute('/en/_town/')({
  head: () => getHomeHead('en'),
  component: () => null
})
