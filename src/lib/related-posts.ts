import { type BlogPostSummary, sortBlogPostsNewestFirst } from './blog-post'

export function getRelatedPosts(post: BlogPostSummary, posts: BlogPostSummary[]) {
  const tags = new Set(post.tags)
  return sortBlogPostsNewestFirst(
    posts.filter(
      (candidate) => candidate.slug !== post.slug && candidate.tags.some((tag) => tags.has(tag))
    )
  ).slice(0, 5)
}

// The end card always offers up to two titles. The transcript lists only tag matches.
export function getArticleRecommendations(post: BlogPostSummary, posts: BlogPostSummary[]) {
  const relatedPosts = getRelatedPosts(post, posts)
  const nextPosts = relatedPosts.slice(0, 2)
  if (nextPosts.length < 2) {
    const excluded = new Set([post.slug, ...nextPosts.map((item) => item.slug)])
    for (const item of posts) {
      if (excluded.has(item.slug)) continue
      nextPosts.push(item)
      excluded.add(item.slug)
      if (nextPosts.length === 2) break
    }
  }
  return { relatedPosts, nextPosts }
}
