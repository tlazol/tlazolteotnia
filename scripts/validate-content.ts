import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BlogPostValidationError } from '../src/lib/blog-post'
import { formatContentValidationIssue, validateContent } from '../src/lib/content-validation'
import { markdownFilenames, readPosts } from './read-posts'
import { readResidentDesigns } from './resident-designs'

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contentDirectory = path.join(projectDirectory, 'content/blog')
const imagesDirectory = path.join(projectDirectory, 'public/images')

export async function validateProjectContent() {
  const misplaced = await markdownFilenames(contentDirectory)
  if (misplaced.length > 0) {
    throw new Error(
      misplaced
        .map(
          (name) =>
            `content/blog/${name}: move Japanese articles to ja/ and English editions to en/`
        )
        .join('\n')
    )
  }
  const [posts, translations] = await Promise.all([
    readPosts('ja', projectDirectory),
    readPosts('en', projectDirectory)
  ])
  const publicImagePaths = new Set(
    (await readdir(imagesDirectory, { recursive: true }))
      .filter((filename) => typeof filename === 'string')
      .map((filename) => `/images/${filename.split(path.sep).join('/')}`)
  )
  const issues = validateContent({
    posts,
    translations,
    publicImagePaths
  })

  if (issues.length > 0) {
    throw new Error(issues.map(formatContentValidationIssue).join('\n'))
  }

  await readResidentDesigns(projectDirectory, posts, 'check')
  return { posts, translations }
}

validateProjectContent()
  .then(({ posts, translations }) => {
    console.log(`Validated ${posts.length} blog posts and ${translations.length} translations.`)
  })
  .catch((error: unknown) => {
    if (error instanceof BlogPostValidationError) {
      console.error(error.message)
    } else {
      console.error(error instanceof Error ? error.message : error)
    }

    process.exitCode = 1
  })
