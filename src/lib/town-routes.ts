import { notFound } from '@tanstack/react-router'
import { getHomeData, getPostData } from '#/lib/blog.functions'
import { isValidSlug } from '#/lib/blog-slug'
import { getDisplayFontScripts } from '#/lib/fonts'
import type { Locale } from '#/lib/locale'
import { requireRouteData } from '#/lib/route-helpers'
import { getPostHead } from '#/lib/seo'

// Posts and catalogs come from the same Markdown build. Reuse them on short
// return visits; the live island connection manages its own state.
const articleStaleTime = 5 * 60_000

export function townRouteOptions(locale: Locale) {
  return {
    staleTime: articleStaleTime,
    loader: () => getHomeData({ data: locale })
  }
}

export function postRouteOptions(locale: Locale) {
  async function loader({ params }: { params: { slug: string } }) {
    if (!isValidSlug(params.slug)) throw notFound()
    return requireRouteData(await getPostData({ data: { locale, slug: params.slug } }))
  }

  return {
    staleTime: articleStaleTime,
    loader,
    head: ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) => ({
      ...getPostHead(locale, loaderData?.post, loaderData?.hasTranslation),
      scripts: getDisplayFontScripts()
    })
  }
}
