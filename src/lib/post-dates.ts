import type { BlogPostSummary } from './blog-post'

/** The date a post last changed in a way readers would notice. */
export function getBlogPostModifiedDate(post: { date: string; updated?: string }) {
  return post.updated ?? post.date
}

export function getLatestPostModifiedDate(posts: readonly BlogPostSummary[]) {
  let latest: string | undefined
  for (const post of posts) {
    const modified = getBlogPostModifiedDate(post)
    if (latest === undefined || modified > latest) latest = modified
  }
  return latest
}

export function sortBlogPostsNewestFirst<Post extends { date: string }>(posts: Post[]) {
  return [...posts].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}
