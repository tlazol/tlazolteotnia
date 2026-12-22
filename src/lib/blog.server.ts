import editions, { residentOverrides } from 'virtual:published-posts'
import type { BlogPost, TownPostSummary } from '#/lib/blog-post'
import { getRelatedPosts } from '#/lib/related-posts'
import { type Locale, otherLocale } from '#/lib/locale'

function indexEdition(posts: BlogPost[]) {
  const summaries = posts.map(({ slug, title, date, description }): TownPostSummary => {
    const summary = { slug, title, date, description }
    const residentDesign = residentOverrides.get(slug)
    return residentDesign === undefined ? summary : { ...summary, residentDesign }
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
