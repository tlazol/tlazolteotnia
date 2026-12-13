import { createFileRoute } from '@tanstack/react-router'
import { getEnglishHomeHead } from '#/lib/seo'

export const Route = createFileRoute('/en/_town/')({
  head: getEnglishHomeHead,
  // The town itself is rendered by the /en/_town layout.
  component: () => null
})
