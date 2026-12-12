import { createFileRoute } from '@tanstack/react-router'
import { ArticleTown } from '#/components/article-town'
import { TownCatalogProvider } from '#/components/town-catalog'
import { getEnglishHomeData } from '#/lib/blog.functions'
import { getEnglishHomeHead } from '#/lib/seo'

// The same shared island as the Japanese home page, holding only the posts with English editions.
export const Route = createFileRoute('/en/')({
  loader: () => getEnglishHomeData(),
  head: getEnglishHomeHead,
  component: EnglishTown
})

function EnglishTown() {
  const { posts, designPosts } = Route.useLoaderData()
  return (
    <TownCatalogProvider posts={posts} designPosts={designPosts}>
      <ArticleTown locale="en" />
    </TownCatalogProvider>
  )
}
