import { createContext, type ReactNode, useContext, useMemo } from 'react'
import { type BlogPostSummary, sortBlogPostsNewestFirst } from '#/lib/blog-post'
import { designResidents, type ResidentDesign } from '#/lib/island-residents'

export type TownCatalog = {
  posts: BlogPostSummary[]
  residents: Map<string, ResidentDesign>
}

const CatalogContext = createContext<TownCatalog | null>(null)

export function TownCatalogProvider({
  posts,
  children
}: {
  posts: BlogPostSummary[]
  children: ReactNode
}) {
  const catalog = useMemo(
    () => ({
      posts: sortBlogPostsNewestFirst(posts),
      residents: designResidents(posts)
    }),
    [posts]
  )
  return <CatalogContext value={catalog}>{children}</CatalogContext>
}

export function useTownCatalog() {
  const catalog = useContext(CatalogContext)
  if (!catalog) throw new Error('The town catalog requires a TownCatalogProvider')
  return catalog
}
