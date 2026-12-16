import { lazyRouteComponent, notFound } from '@tanstack/react-router'
import { getHomeData, getPostData } from '#/lib/blog.functions'
import { isValidSlug } from '#/lib/blog-slug'
import { getDisplayFontScripts } from '#/lib/fonts'
import type { Locale } from '#/lib/locale'
import { requireRouteData } from '#/lib/route-helpers'
import { getPostHead } from '#/lib/seo'

// Prerendered loader timestamps date from the build. Keep that edition until
// its route leaves the cache; the island's live state has its own connection.
const articleCache = { staleTime: Infinity, gcTime: 5 * 60_000 }

export const Island = lazyRouteComponent(() => import('#/components/article-town'), 'ArticleTown')

export function townRouteOptions(locale: Locale) {
  return {
    ...articleCache,
    loader: async () => {
      const [catalog] = await Promise.all([getHomeData({ data: locale }), Island.preload?.()])
      return catalog
    }
  }
}

export function postRouteOptions(locale: Locale) {
  async function loader({ params }: { params: { slug: string } }) {
    if (!isValidSlug(params.slug)) throw notFound()
    return requireRouteData(await getPostData({ data: { locale, slug: params.slug } }))
  }

  return {
    ...articleCache,
    loader,
    head: ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) => ({
      ...getPostHead(locale, loaderData?.post, loaderData?.hasTranslation),
      scripts: getDisplayFontScripts()
    })
  }
}
