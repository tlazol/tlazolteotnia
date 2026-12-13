import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ArticleContent } from '#/components/article-content'
import { InfoPageLinks } from '#/components/info-page'
import { TranslateMark } from '#/components/translate-mark'
import { getEnglishPostData } from '#/lib/blog.functions'
import { isValidSlug } from '#/lib/blog-slug'
import { getDisplayFontScripts } from '#/lib/fonts'
import { getPostAccent } from '#/lib/post-accent'
import { requireRouteData } from '#/lib/route-helpers'
import { getEnglishPostHead } from '#/lib/seo'
import { siteName } from '#/lib/site'

// English editions live outside the town: the town and its residents are Japanese.
export const Route = createFileRoute('/en/blog/$slug')({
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
  return (
    <main className="english-reader">
      <div className="post-modal__panel" data-post-accent={getPostAccent(post.slug)}>
        <nav className="post-modal__toolbar" aria-label="Site">
          <Link className="english-reader__home" to="/en" activeOptions={{ exact: true }}>
            ← {siteName}
          </Link>
          <Link
            className="english-reader__original"
            to="/blog/$slug"
            params={{ slug: post.slug }}
            hrefLang="ja"
            lang="ja"
            aria-label="この記事を日本語で読む"
            title="この記事を日本語で読む"
          >
            <TranslateMark to="ja" />
          </Link>
        </nav>
        <div className="article-page post-modal__article">
          <ArticleContent key={post.slug} post={post} locale="en" />
        </div>
      </div>
      <InfoPageLinks className="english-reader__links" locale="en" />
    </main>
  )
}

function EnglishBlogPostError() {
  return (
    <p className="post-modal__status" role="alert">
      This post could not be loaded. Please try again later.
    </p>
  )
}
