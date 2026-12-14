import { createFileRoute } from '@tanstack/react-router'
import { ArticleTown } from '#/components/article-town'
import { townRouteOptions } from '#/lib/town-routes'

const locale = 'en'

export const Route = createFileRoute('/en/_town')({
  ...townRouteOptions(locale),
  component: () => <ArticleTown {...Route.useLoaderData()} locale={locale} />
})
