import { createFileRoute } from '@tanstack/react-router'
import { ArticleTown } from '#/components/article-town'
import { townRouteOptions } from '#/lib/town-routes'

const locale = 'ja'

export const Route = createFileRoute('/_town')({
  ...townRouteOptions(locale),
  component: () => <ArticleTown {...Route.useLoaderData()} locale={locale} />
})
