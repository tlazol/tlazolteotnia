import type { BlogPostSummary } from './blog-post'
import { sortBlogPostsNewestFirst } from './post-dates'

export function getRelatedPosts(post: BlogPostSummary, posts: BlogPostSummary[]) {
  const tags = new Set(post.tags)
  return sortBlogPostsNewestFirst(
    posts.filter(
      (candidate) => candidate.slug !== post.slug && candidate.tags.some((tag) => tags.has(tag))
    )
  ).slice(0, 5)
}
