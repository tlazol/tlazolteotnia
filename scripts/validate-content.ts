import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BlogPostValidationError, parseBlogPosts } from '../src/lib/blog-post'
import { formatContentValidationIssue, validateContent } from '../src/lib/content-validation'

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contentDirectory = path.join(projectDirectory, 'content/blog')
const japaneseDirectory = path.join(contentDirectory, 'ja')
const englishDirectory = path.join(contentDirectory, 'en')
const imagesDirectory = path.join(projectDirectory, 'public/images')
const ogDirectory = path.join(imagesDirectory, 'og')

async function markdownFilenames(directory: string) {
  return (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort()
}

async function readSources(directory: string) {
  const relative = path.relative(projectDirectory, directory).split(path.sep).join('/')
  const filenames = await markdownFilenames(directory)
  return Promise.all(
    filenames.map(async (filename) => ({
      path: `${relative}/${filename}`,
      source: await readFile(path.join(directory, filename), 'utf8')
    }))
  )
}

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
  const posts = parseBlogPosts(await readSources(japaneseDirectory))
  const translations = parseBlogPosts(await readSources(englishDirectory))
  const publicImagePaths = new Set(
    (await readdir(imagesDirectory, { recursive: true }))
      .filter((filename) => typeof filename === 'string')
      .map((filename) => `/images/${filename.split(path.sep).join('/')}`)
  )
  const ogImageSlugs = new Set(
    (await readdir(ogDirectory))
      .filter((filename) => filename.endsWith('.png'))
      .map((filename) => filename.slice(0, -'.png'.length))
  )
  const issues = validateContent({
    posts,
    translations,
    publicImagePaths,
    ogImageSlugs
  })

  if (issues.length > 0) {
    throw new Error(issues.map(formatContentValidationIssue).join('\n'))
  }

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
