import { createFileRoute } from '@tanstack/react-router'
import { ArticleTown } from '#/components/article-town'
import { TownCatalogProvider } from '#/components/town-catalog'
import { getEnglishHomeData } from '#/lib/blog.functions'

// The English town: the same shared island as the Japanese home page, holding only the posts
// with English editions. Like the Japanese town, it stays mounted while posts open over it.
export const Route = createFileRoute('/en/_town')({
  loader: () => getEnglishHomeData(),
  component: EnglishTownLayout
})

function EnglishTownLayout() {
  const { posts, designPosts } = Route.useLoaderData()
  return (
    <TownCatalogProvider posts={posts} designPosts={designPosts}>
      <ArticleTown locale="en" />
    </TownCatalogProvider>
  )
}
