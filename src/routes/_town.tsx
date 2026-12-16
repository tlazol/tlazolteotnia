import { createFileRoute } from '@tanstack/react-router'
import { TownLayout } from '#/components/town-layout'

const locale = 'ja'

export const Route = createFileRoute('/_town')({
  component: () => <TownLayout locale={locale} />
})
