import {
  type BlogPost,
  parseBlogPosts,
  sortBlogPostsNewestFirst,
  type TownPostSummary,
  toPublicBlogPost
} from '#/lib/blog-post'
import { getResidentSilhouetteOverrides } from '#/lib/island-resident-design'
import { type Locale, otherLocale } from '#/lib/locale'

const japaneseSources = import.meta.glob<string>('/content/blog/ja/*.md', {
  eager: true,
  import: 'default',
  query: '?raw'
})
const englishSources = import.meta.glob<string>('/content/blog/en/*.md', {
  eager: true,
  import: 'default',
  query: '?raw'
})

function indexEdition(sources: Record<string, string>, originals?: ReadonlyMap<string, unknown>) {
  const records = parseBlogPosts(
    Object.entries(sources).map(([path, source]) => ({ path: path.slice(1), source }))
  )
  const posts = sortBlogPostsNewestFirst(
    records.filter((post) => !post.draft && (!originals || originals.has(post.slug)))
  ).map(toPublicBlogPost)
  return {
    posts,
    bySlug: new Map(posts.map((post) => [post.slug, post]))
  }
}

function indexPosts() {
  const ja = indexEdition(japaneseSources)
  const en = indexEdition(englishSources, ja.bySlug)
  const silhouettes = getResidentSilhouetteOverrides(ja.posts)
  function homeData(posts: BlogPost[]) {
    return {
      posts: posts.map(({ body: _body, ...summary }): TownPostSummary => {
        const residentSilhouette = silhouettes.get(summary.slug)
        return residentSilhouette === undefined ? summary : { ...summary, residentSilhouette }
      })
    }
  }
  return {
    ja: { ...ja, home: homeData(ja.posts) },
    en: { ...en, home: homeData(en.posts) }
  }
}

let index: ReturnType<typeof indexPosts>
function getIndex() {
  index ??= indexPosts()
  return index
}

export function loadHomeData(locale: Locale) {
  return getIndex()[locale].home
}

export function loadPostData(locale: Locale, slug: string) {
  const index = getIndex()
  const post = index[locale].bySlug.get(slug)
  return post ? { post, hasTranslation: index[otherLocale(locale)].bySlug.has(slug) } : null
}

export function getPublishedPosts(locale: Locale) {
  return getIndex()[locale].posts
}
