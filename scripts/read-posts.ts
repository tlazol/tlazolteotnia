import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseBlogPosts } from '../src/lib/blog-post.ts'
import type { Locale } from '../src/lib/locale'

export async function markdownFilenames(directory: string) {
  return (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort()
}

export async function readPosts(locale: Locale, root: string) {
  const relative = `content/blog/${locale}`
  const directory = join(root, relative)
  const filenames = await markdownFilenames(directory)
  return parseBlogPosts(
    await Promise.all(
      filenames.map(async (filename) => ({
        path: `${relative}/${filename}`,
        source: await readFile(join(directory, filename), 'utf8')
      }))
    )
  )
}
