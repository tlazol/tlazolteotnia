import { createFileRoute } from '@tanstack/react-router'
import { townRouteOptions } from '#/lib/town-routes'
import { getHomeHead } from '#/lib/seo'

export const Route = createFileRoute('/_town/')({
  ...townRouteOptions('ja'),
  head: () => getHomeHead('ja'),
  component: () => null
})
