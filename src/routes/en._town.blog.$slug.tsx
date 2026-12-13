import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArticleContent } from '#/components/article-content'
import { getEnglishPostData } from '#/lib/blog.functions'
import { isValidSlug } from '#/lib/blog-slug'
import { getDisplayFontScripts } from '#/lib/fonts'
import { requireRouteData } from '#/lib/route-helpers'
import { getEnglishPostHead } from '#/lib/seo'

// Rendered inside the English town's post modal by the /en/_town layout.
export const Route = createFileRoute('/en/_town/blog/$slug')({
  loader: async ({ params }) => {
    if (!isValidSlug(params.slug)) throw notFound()
    return requireRouteData(await getEnglishPostData({ data: { slug: params.slug } }))
  },
  head: ({ loaderData }) => ({
    ...getEnglishPostHead(loaderData?.post),
    scripts: getDisplayFontScripts()
  }),
  component: EnglishBlogPost,
  errorComponent: EnglishBlogPostError
})

function EnglishBlogPost() {
  const { post } = Route.useLoaderData()
  return <ArticleContent key={post.slug} post={post} locale="en" />
}

function EnglishBlogPostError() {
  return (
    <p className="post-modal__status" role="alert">
      This post could not be loaded. Please try again later.
    </p>
  )
}
