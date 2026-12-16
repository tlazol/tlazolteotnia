import { createFileRoute } from '@tanstack/react-router'
import { TownLayout } from '#/components/town-layout'

const locale = 'en'

export const Route = createFileRoute('/en/_town')({
  component: () => <TownLayout locale={locale} />
})
