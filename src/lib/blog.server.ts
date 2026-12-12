import {
  type BlogPostRecord,
  parseBlogPosts,
  sortBlogPostsNewestFirst,
  toPublicBlogPost
} from '#/lib/blog-post'

const blogSources = import.meta.glob<string>('/content/blog/*.md', {
  eager: true,
  import: 'default',
  query: '?raw'
})

// English editions of Japanese posts. Each file shares its slug with the original.
const englishBlogSources = import.meta.glob<string>('/content/blog/en/*.md', {
  eager: true,
  import: 'default',
  query: '?raw'
})

function parseSources(sources: Record<string, string>) {
  return parseBlogPosts(
    Object.entries(sources).map(([path, source]) => ({ path: path.slice(1), source }))
  )
}

function publish(records: BlogPostRecord[]) {
  return sortBlogPostsNewestFirst(records.filter((post) => !post.draft)).map(toPublicBlogPost)
}

function indexPosts() {
  const posts = publish(parseSources(blogSources))
  const bySlug = new Map(posts.map((post) => [post.slug, post]))
  // Content validation rejects translations without a published original; this keeps a
  // stray file from ever serving an English page that points nowhere.
  const englishPosts = publish(parseSources(englishBlogSources)).filter((post) =>
    bySlug.has(post.slug)
  )
  return {
    posts,
    bySlug,
    summaries: posts.map(({ body: _body, ...summary }) => summary),
    englishPosts,
    englishBySlug: new Map(englishPosts.map((post) => [post.slug, post]))
  }
}

let index: ReturnType<typeof indexPosts>
function getIndex() {
  index ??= indexPosts()
  return index
}

export function loadHomeData() {
  return { posts: getIndex().summaries }
}

// The English town holds only translated posts, but residents keep the look they have in
// the Japanese town, so their designs are still worked out from every post.
export function loadEnglishHomeData() {
  const { summaries, englishPosts } = getIndex()
  return {
    posts: englishPosts.map(({ body: _body, ...summary }) => summary),
    designPosts: summaries
  }
}

export function loadPostData(slug: string) {
  const { bySlug, englishBySlug } = getIndex()
  const post = bySlug.get(slug)
  return post ? { post, hasEnglish: englishBySlug.has(slug) } : null
}

export function loadEnglishPostData(slug: string) {
  const post = getIndex().englishBySlug.get(slug)
  return post ? { post } : null
}

export function getBlogFeedPosts() {
  return getIndex().posts
}

export function getEnglishBlogPosts() {
  return getIndex().englishPosts
}
