import { createFileRoute } from '@tanstack/react-router'
import { PostLoadError, TownPost } from '#/components/town-post'
import { postRouteOptions } from '#/lib/town-routes'

const locale = 'en'

export const Route = createFileRoute('/en/_town/blog/$slug')({
  ...postRouteOptions(locale),
  component: () => <TownPost {...Route.useLoaderData()} locale={locale} />,
  errorComponent: () => <PostLoadError locale={locale} />
})
