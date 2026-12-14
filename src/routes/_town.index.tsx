import { createFileRoute } from '@tanstack/react-router'
import { getHomeHead } from '#/lib/seo'

export const Route = createFileRoute('/_town/')({
  head: () => getHomeHead('ja'),
  component: () => null
})
