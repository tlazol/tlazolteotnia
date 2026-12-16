import editions from 'virtual:published-posts'
import type { BlogPost, TownPostSummary } from '#/lib/blog-post'
import { getResidentSilhouetteOverrides } from '#/lib/island-resident-design'
import { getRelatedPosts } from '#/lib/related-posts'
import { type Locale, otherLocale } from '#/lib/locale'

const silhouettes = getResidentSilhouetteOverrides(editions.ja)

function indexEdition(posts: BlogPost[]) {
  const summaries = posts.map(({ slug, title, date, description }): TownPostSummary => {
    const summary = { slug, title, date, description }
    const residentSilhouette = silhouettes.get(slug)
    return residentSilhouette === undefined ? summary : { ...summary, residentSilhouette }
  })
  return {
    posts,
    home: { posts: summaries },
    bySlug: new Map(posts.map((post) => [post.slug, post]))
  }
}

const index = { ja: indexEdition(editions.ja), en: indexEdition(editions.en) }

export function loadHomeData(locale: Locale) {
  return index[locale].home
}

export function loadPostData(locale: Locale, slug: string) {
  const post = index[locale].bySlug.get(slug)
  if (!post) return null
  const relatedPosts = getRelatedPosts(post, index[locale].posts).map(({ slug, title }) => ({
    slug,
    title
  }))
  return { post, hasTranslation: index[otherLocale(locale)].bySlug.has(slug), relatedPosts }
}

export function getPublishedPosts(locale: Locale) {
  return index[locale].posts
}
