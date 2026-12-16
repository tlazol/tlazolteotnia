import { createFileRoute } from '@tanstack/react-router'
import { townRouteOptions } from '#/lib/town-routes'
import { getHomeHead } from '#/lib/seo'

export const Route = createFileRoute('/en/_town/')({
  ...townRouteOptions('en'),
  head: () => getHomeHead('en'),
  component: () => null
})
