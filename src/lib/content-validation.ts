import { marked, type Tokens } from 'marked'
import type { BlogPostRecord } from '#/lib/blog-post'
import { isLegacyBlogIndex } from '#/lib/legacy-redirect'
import { getBlogPostPath, getDocumentLang, type Locale, locales } from '#/lib/locale'
import { getBlogPostOgImagePath, getBlogPostUrl, siteOrigin } from '#/lib/site'

export type ContentValidationIssue = {
  path: string
  reference: string
  message: string
}

export type ContentValidationInput = {
  posts: BlogPostRecord[]
  /** English editions from content/blog/en; each must share a slug with a published post. */
  translations?: BlogPostRecord[]
  publicImagePaths: Set<string>
}

const allowedProtocols = new Set(['http:', 'https:', 'mailto:', 'tel:'])

// Kana, kanji and full-width forms: an English edition shows its tags as written, so a tag
// copied over from the Japanese original would show up untranslated.
const japaneseText = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/

export function validateContent({
  posts,
  translations = [],
  publicImagePaths
}: ContentValidationInput): ContentValidationIssue[] {
  const issues: ContentValidationIssue[] = []
  const editions = {
    ja: new Map(posts.map((post) => [post.slug, post])),
    en: new Map(translations.map((post) => [post.slug, post]))
  }

  for (const translation of translations) {
    const original = editions.ja.get(translation.slug)
    if (original?.draft) {
      issues.push({
        path: translation.sourcePath,
        reference: translation.slug,
        message: 'translation of a draft post'
      })
    } else if (!original) {
      issues.push({
        path: translation.sourcePath,
        reference: translation.slug,
        message: 'translation has no published original'
      })
    }

    for (const tag of translation.tags) {
      if (japaneseText.test(tag)) {
        issues.push({
          path: translation.sourcePath,
          reference: tag,
          message: 'English edition tags must be in English'
        })
      }
    }
  }

  const ogPosts = new Map<string, BlogPostRecord>()
  for (const locale of locales) {
    for (const post of editions[locale].values()) {
      if (locale === 'ja' || editions.ja.get(post.slug)?.draft === false) {
        const imagePath = getBlogPostOgImagePath(post.slug, locale)
        ogPosts.set(imagePath, post)
        if (!post.draft && !publicImagePaths.has(imagePath)) {
          issues.push(invalidReference(post, imagePath, 'OG image is missing'))
        }
      }
      const baseUrl = getBlogPostUrl(post.slug, locale)
      marked.walkTokens(marked.lexer(post.body), (token) => {
        if (token.type !== 'link' && token.type !== 'image') return
        const message = checkReference(
          token as Tokens.Link | Tokens.Image,
          baseUrl,
          editions,
          publicImagePaths
        )
        if (message) issues.push(invalidReference(post, token.href, message))
      })
    }
  }

  for (const imagePath of publicImagePaths) {
    if (!imagePath.startsWith('/images/og/') || !imagePath.endsWith('.png')) continue
    const post = ogPosts.get(imagePath)
    if (!post || post.draft) {
      issues.push({
        path: `public${imagePath}`,
        reference: imagePath,
        message: post ? 'draft posts must not have OG images' : 'OG image has no published post'
      })
    }
  }

  return deduplicateAndSortIssues(issues)
}

export function formatContentValidationIssue(issue: ContentValidationIssue) {
  return `${issue.path}: ${issue.reference}: ${issue.message}`
}

type Editions = Record<Locale, ReadonlyMap<string, BlogPostRecord>>

function checkReference(
  token: Tokens.Link | Tokens.Image,
  baseUrl: string,
  editions: Editions,
  publicImagePaths: Set<string>
) {
  const url = URL.parse(token.href, baseUrl)
  if (!url) return `invalid ${token.type} URL`
  if (!allowedProtocols.has(url.protocol))
    return `${token.type} protocol is not allowed: ${url.protocol}`
  if (url.origin !== siteOrigin) return
  if (token.type === 'image') {
    if (url.pathname.startsWith('/images/') && !publicImagePaths.has(url.pathname)) {
      return 'local image does not exist'
    }
    return
  }
  // Fragment and query references stay in this document, including during drafting.
  if (token.href.startsWith('#') || token.href.startsWith('?')) return
  return checkPostLink(url, editions)
}

function checkPostLink(url: URL, editions: Editions) {
  let pathname: string
  try {
    // Decode static segments as the router does, preserving encoded slashes.
    pathname = decodeURI(url.pathname)
  } catch {
    return 'invalid link URL'
  }
  const locale = getDocumentLang(pathname)
  const prefix = getBlogPostPath('', locale)
  const path = pathname.toLowerCase()
  // /blog and /blog/ are legacy redirects to the Japanese home page.
  if (isLegacyBlogIndex(pathname)) return
  if (path !== prefix.slice(0, -1) && !path.startsWith(prefix)) return

  // The static route matches without case sensitivity. Published slugs match exactly.
  const slug = pathname.slice(prefix.length).replace(/\/$/, '')
  const target = editions[locale].get(slug)
  if (!target) return 'linked public post does not exist'
  if (target.draft) return 'link points to a draft post'
}

function invalidReference(post: BlogPostRecord, reference: string, message: string) {
  return { path: post.sourcePath, reference, message }
}

function deduplicateAndSortIssues(issues: ContentValidationIssue[]) {
  const uniqueIssues = new Map<string, ContentValidationIssue>()

  for (const issue of issues) {
    uniqueIssues.set(`${issue.path}\0${issue.reference}\0${issue.message}`, issue)
  }

  return [...uniqueIssues.values()].sort(
    (a, b) =>
      a.path.localeCompare(b.path) ||
      a.reference.localeCompare(b.reference) ||
      a.message.localeCompare(b.message)
  )
}
