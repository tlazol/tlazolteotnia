import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { type BlogPostRecord, parseBlogPosts } from '../src/lib/blog-post'
import { type Locale, locales } from '../src/lib/locale'
import { getBlogPostOgImagePath } from '../src/lib/site'
import { renderOgPng } from './og-image'

export { renderOgPng, renderSvg } from './og-image'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectDirectory = path.resolve(scriptDirectory, '..')
const publicDirectory = path.join(projectDirectory, 'public')

async function main() {
  const arguments_ = process.argv.slice(2)
  const check = arguments_[0] === '--check'
  const requestedSlugs = check ? arguments_.slice(1) : arguments_

  if (requestedSlugs.length > 1 || (check && requestedSlugs.length > 0)) {
    throw new Error('Usage: npm run og -- [slug]\n       npm run og:check')
  }

  if (check) {
    await checkOgImages()
    return
  }

  await generateOgImages({ requestedSlug: requestedSlugs[0] })
}

export async function generateOgImages({
  requestedSlug,
  destinationDirectory = publicDirectory,
  log = true
}: {
  requestedSlug?: string
  destinationDirectory?: string
  log?: boolean
} = {}) {
  const [originals, translations] = await Promise.all([readPosts('ja'), readPosts('en')])
  const selected = selectPosts(originals, requestedSlug)
  const selectedSlugs = new Set(selected.map((post) => post.slug))
  const editions = {
    ja: selected,
    en: translations.filter((post) => !post.draft && selectedSlugs.has(post.slug))
  }
  const generatedPaths: string[] = []

  for (const locale of locales) {
    for (const post of editions[locale]) {
      const imagePath = getBlogPostOgImagePath(post.slug, locale)
      const outputPath = path.join(destinationDirectory, imagePath)
      await mkdir(path.dirname(outputPath), { recursive: true })
      await writeFile(outputPath, await renderOgPng(post))
      generatedPaths.push(imagePath)

      if (log) {
        console.log(`Generated ${path.relative(projectDirectory, outputPath)}`)
      }
    }
  }

  return generatedPaths
}

export async function readPosts(locale: Locale): Promise<BlogPostRecord[]> {
  const contentDirectory = path.join(projectDirectory, 'content/blog', locale)
  const entries = await readdir(contentDirectory, { withFileTypes: true })
  const filenames = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort()

  return parseBlogPosts(
    await Promise.all(
      filenames.map(async (filename) => ({
        path: `content/blog/${locale}/${filename}`,
        source: await readFile(path.join(contentDirectory, filename), 'utf8')
      }))
    )
  )
}

export function selectPosts(posts: BlogPostRecord[], requestedSlug?: string) {
  if (!requestedSlug) {
    return posts.filter(notDraft)
  }

  const post = posts.find((candidate) => candidate.slug === requestedSlug)

  if (!post) {
    throw new Error(`Post not found: ${requestedSlug}`)
  }

  if (post.draft) {
    throw new Error(`Post is a draft: ${requestedSlug}`)
  }

  return [post]
}

function notDraft(post: BlogPostRecord) {
  return !post.draft
}

export async function checkOgImages() {
  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'tlazol-og-'))

  try {
    const generatedPaths = await generateOgImages({
      destinationDirectory: temporaryDirectory,
      log: false
    })
    const trackedPaths = (
      await readdir(path.join(publicDirectory, 'images/og'), { recursive: true })
    )
      .filter((filename) => filename.endsWith('.png'))
      .map((filename) => `/images/og/${filename.split(path.sep).join('/')}`)
    const generatedPathSet = new Set(generatedPaths)
    const errors: string[] = []

    for (const imagePath of generatedPaths) {
      try {
        const [generated, tracked] = await Promise.all([
          readFile(path.join(temporaryDirectory, imagePath)),
          readFile(path.join(publicDirectory, imagePath))
        ])

        if (!generated.equals(tracked)) {
          errors.push(`public${imagePath}: generated image differs`)
        }
      } catch {
        errors.push(`public${imagePath}: image is missing`)
      }
    }

    for (const imagePath of trackedPaths) {
      if (!generatedPathSet.has(imagePath)) {
        errors.push(`public${imagePath}: image is orphaned`)
      }
    }

    if (errors.length > 0) {
      throw new Error(formatOgCheckError(errors))
    }

    console.log(`Verified ${generatedPaths.length} OG images.`)
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true })
  }
}

export function formatOgCheckError(errors: string[]) {
  return `${[...errors].sort().join('\n')}\nRun \`npm run og\` to regenerate OG images.`
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] ?? '')) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
