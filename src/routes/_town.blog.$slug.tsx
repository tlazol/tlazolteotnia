import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArticleContent } from '#/components/article-content'
import { useTownCatalog } from '#/components/town-catalog'
import { getPostData } from '#/lib/blog.functions'
import { isValidSlug } from '#/lib/blog-slug'
import { requireRouteData } from '#/lib/route-helpers'
import { getPostHead } from '#/lib/seo'

// Rendered inside the town's post modal by the _town layout.
export const Route = createFileRoute('/_town/blog/$slug')({
  loader: async ({ params }) => {
    // Malformed slugs can never match a post, so treat them as missing too.
    if (!isValidSlug(params.slug)) throw notFound()
    return requireRouteData(await getPostData({ data: { slug: params.slug } }))
  },
  head: ({ loaderData }) => getPostHead(loaderData?.post),
  component: BlogPost,
  errorComponent: BlogPostError
})

function BlogPost() {
  const { post } = Route.useLoaderData()
  const { posts, residents } = useTownCatalog()
  return (
    <ArticleContent key={post.slug} post={post} posts={posts} resident={residents.get(post.slug)} />
  )
}

function BlogPostError() {
  return (
    <p className="post-modal__status" role="alert">
      記事を読み込めませんでした。時間をおいてもう一度お試しください。
    </p>
  )
}
