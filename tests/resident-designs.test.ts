import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import art from 'virtual:loading-art'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import { publishedContent } from '../scripts/published-content'
import {
  assignResidentDesigns,
  readResidentDesigns,
  registryPath
} from '../scripts/resident-designs'
import { getPublishedPosts, loadHomeData } from '../src/lib/blog.server'
import { paintBoat } from '../src/lib/island-loading'
import { getResidentDesign } from '../src/lib/island-resident-design'
import { paintResidentSheet } from '../src/lib/island-residents'
import { locales } from '../src/lib/locale'

describe('permanent resident appearances', () => {
  const original = { slug: 'resident-9', date: '2026-01-01' }
  const newcomer = { slug: 'resident-100', date: '2026-01-01' }

  it('skips designs for fonts and validates each resident once across the client and SSR', async () => {
    const { load } = publishedContent()
    if (typeof load !== 'function') throw new Error('Missing content loader')
    const build = (name: string, id: string) =>
      Reflect.apply(
        load,
        {
          environment: { name, config: { root: process.cwd(), command: 'build' } },
          addWatchFile: vi.fn(),
          emitFile: vi.fn()
        },
        [`\0virtual:${id}`]
      )
    const residents = Object.keys(JSON.parse(await readFile(registryPath, 'utf8')))
    const paint = vi.spyOn(await import('../src/lib/island-residents'), 'paintResidentSheet')
    try {
      await build('client', 'title-fonts')
      expect(paint).not.toHaveBeenCalled()
      await build('client', 'loading-art')
      await Promise.all([build('ssr', 'loading-art'), build('ssr', 'published-posts')])
      // Only registry validation draws the swimming pose. The boat draws the rower on land.
      expect(paint.mock.calls.filter(([, swimming]) => swimming)).toHaveLength(residents.length)
    } finally {
      paint.mockRestore()
    }
  })

  it('rechecks the registry, publication list and mode as inputs change', async () => {
    const root = await mkdtemp(join(tmpdir(), 'island-cache-'))
    try {
      const file = join(root, registryPath)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, '{}')
      const cache = {}
      const preview = await readResidentDesigns(root, [original], 'preview', cache)
      expect(await readResidentDesigns(root, [original], 'preview', cache)).toBe(preview)
      await expect(readResidentDesigns(root, [original], 'check', cache)).rejects.toThrow('missing')
      await readResidentDesigns(root, [original], 'write')
      const saved = await readResidentDesigns(root, [original], 'check', cache)
      expect(saved).toEqual(preview)
      await expect(readResidentDesigns(root, [original, newcomer], 'check', cache)).rejects.toThrow(
        newcomer.slug
      )
      await writeFile(file, '{}')
      await expect(readResidentDesigns(root, [original], 'check', cache)).rejects.toThrow('missing')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('preserves the pre-registry appearances, including the six hand-picked designs', async () => {
    // Fingerprints from the old allocator, independent of key order and future publications.
    const saved = await readResidentDesigns('.', [], 'check')
    const fingerprints = Object.fromEntries(
      [...saved].map(([slug, design]) => [
        slug,
        createHash('sha256')
          .update(JSON.stringify(Object.entries(design).sort()))
          .digest('hex')
          .slice(0, 16)
      ])
    )
    expect(fingerprints).toMatchObject({
      'actions-builder-transactions-migration': '20273a267d669fb3',
      'ai-agents-without-ssot': '6d3f94b865fff9e8',
      'anti-poem-skill': '8bb5eda506e884b2',
      'better-output-structure': 'dd10d7aeccb9ca7d',
      'better-output-ten-tips': '957d8b0758f3da5a',
      'claude-code-from-my-phone': '0d7fd685e7859621',
      'css-centering-five-ways': '4bd373ab3ad436a5',
      'css-currentcolor': 'ad28d7b0cf73523c',
      'cypress-form-whoops-no-test': '38d4fca6b838d88b',
      'designing-a-data-platform-with-codex': '540b9148d8fb21ee',
      'dialogflow-actions-builder-migration': '5c1c9bdb4aa7ce41',
      'dialogflow-actions-builder-simulator-version': '8a2fb4d8c8ee76b6',
      'firebase-contentful-markdown-blog': '58c1f4229c3a0b43',
      'firebase-multiple-project-initialize': '1b46d2c06e76e337',
      'firestore-like-button-data-structure': 'ecd2c2d576c124c2',
      'frontend-engineer-or-javascript-engineer': '4d2f3aace191983b',
      'give-the-ai-precise-instructions': '1051dfb7ca7122f3',
      'glassmorphism-lessons': '389d7f492ce23b6b',
      'glassmorphism-site-lessons': 'bab3d044b2f4c4fb',
      'google-assistant-actions-lessons': '985365d1e6404694',
      'google-assistant-vui-design': '4d0040dbe502b44b',
      'google-tag-manager-overview': '36279237eddc9504',
      'gpt-english-email-tips': 'b2b1107940227870',
      'gpt-sol-luna-coding-workflow': 'f05f4bf0d2c92ccc',
      'gpt4-tetris-prompt': 'ac83b034728d53b6',
      'how-to-reset-colima': '1c063f625e32e060',
      'jev-and-gpt-customer-support': '252cf463f3f0577f',
      'lambdatest-e2e-platform': 'd1c2c3f47d5a5804',
      'langchain-typescript-chatgpt-search': '4359a2b580438739',
      'localization-writing-structure': 'd39c63f8916d56df',
      'max-width-parent-layout': '70d4ae87f1ece697',
      'migration-to-cloudflare': 'd91fc149bba1b9a4',
      'multiple-pwa-service-workers-domain': '0e0a609e157a06a4',
      'nightmarejs-phantomjs-puppeteer-performance': 'f7112c4a8d069f5c',
      'online-english-conversation': '53f00ffeaa633c52',
      'people-who-use-enter-to-send-need-to-think-about-people-who-use-it-to-convert':
        'a58c69bf4faaa40a',
      'perspective-drawing-introduction': '127c90b9027248f3',
      'react-router-renewal': '7e18719316c44de4',
      'react-router-to-tanstack-start': '6bdf08a8cdf614ef',
      'reducing-smartphone-screen-time': '29c5e09026f76b73',
      'resume-writing-notes': 'f13d3a09ab5123f1',
      'retired-programmer': 'bdbe935544c43160',
      'rpg-attack-logic': 'e106eed371712c0d',
      'skills-inventory': '517da0c42d4808af',
      'ssml-speakable-characters': '9ab227a256a75f54',
      'still-dont-know-best-way-to-count-documents-in-documentdb': '918ff4c779c741e7',
      'svelte-express-ssr': 'f48bfd5fe405e431',
      'svelte-multiple-script-tags': '78741d1c02797f51',
      'sveltekit-third-party-script-chatgpt': 'b0fb695cb7cc5a02',
      'sveltekit-third-party-script': 'b20161817fe4954d',
      'sveltekit-vercel-renewal': '9ea3e83a4817a8a6',
      'tired-of-ai-questions': '140160d5804958a3',
      'understanding-harnesses-again': 'fc37eb6a4cb31ef7',
      'vue-lightsout-game': '8a848efa63575784',
      'vui-idle-hack-and-slash-rpg': '340b6ae0d2464ae8',
      'why-not-just-try-yourself': '5b215a5337ba4c98'
    })
  })

  it('avoids identical sprites when a hood hides different hairstyles', () => {
    const first = { slug: 'sveltekit-third-party-script-chatgpt', date: '2020-01-01' }
    const second = { slug: 'post-16228', date: '2026-12-23' }
    const a = getResidentDesign(first)
    const b = getResidentDesign(second)
    expect(a.hair).not.toBe(b.hair)
    expect(() =>
      assignResidentDesigns(
        [],
        new Map([
          [first.slug, a],
          [second.slug, b]
        ])
      )
    ).toThrow('Duplicate resident design')
    const next = assignResidentDesigns([second], new Map([[first.slug, a]]))
    expect(next.get(first.slug)).toEqual(a)
    const replacement = next.get(second.slug)
    if (!replacement) throw new Error('Missing new resident')
    for (const swimming of [false, true]) {
      const sheet = (design: typeof a) => Buffer.from(paintResidentSheet(design, swimming).data)
      expect(sheet(a).equals(sheet(b))).toBe(true)
      expect(sheet(a).equals(sheet(replacement))).toBe(false)
    }
  })

  it.each(['2026-01-01', '2010-01-01'])(
    'keeps the first assignment when a colliding slug is added with date %s',
    (date) => {
      const first = assignResidentDesigns([original])
      const next = assignResidentDesigns([{ ...newcomer, date }, original], first)
      expect(next.get(original.slug)).toEqual(first.get(original.slug))
      expect(next.get(newcomer.slug)).toMatchObject({
        hair: 'ponytail',
        accessory: 'catEars',
        outfit: 'hoodie'
      })
    }
  )

  it('previews without writing, requires registration for publication and reserves withdrawn looks', async () => {
    const root = await mkdtemp(join(tmpdir(), 'island-residents-'))
    try {
      const file = join(root, registryPath)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, '{}\n')
      const preview = await readResidentDesigns(root, [original], 'preview')
      expect(await readFile(file, 'utf8')).toBe('{}\n')
      await expect(readResidentDesigns(root, [original], 'check')).rejects.toThrow(
        'npm run residents'
      )
      expect(
        await readResidentDesigns(root, [original, { ...newcomer, draft: true }], 'write')
      ).toEqual(preview)
      const next = await readResidentDesigns(root, [newcomer], 'write')
      expect(next.get(original.slug)).toEqual(preview.get(original.slug))
      expect(next.get(newcomer.slug)?.hair).toBe('ponytail')
      const snapshot = await readFile(file, 'utf8')
      const restored = [newcomer, { ...original, date: '2027-02-01' }]
      expect(await readResidentDesigns(root, restored, 'write')).toEqual(next)
      expect(await readResidentDesigns(root, restored, 'check')).toEqual(next)
      expect(await readFile(file, 'utf8')).toBe(snapshot)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('rejects malformed and conflicting saved designs', () => {
    const look = getResidentDesign(original)
    const misspelled = { ...look, backPack: true }
    expect(() => assignResidentDesigns([], new Map([['typo', misspelled]]))).toThrow(
      'Invalid resident design'
    )
    expect(() =>
      assignResidentDesigns([], new Map([['bad', { ...look, top: 'missing' }]]))
    ).toThrow('Invalid resident design')
    expect(() =>
      assignResidentDesigns(
        [],
        new Map([
          ['a', look],
          ['b', look]
        ])
      )
    ).toThrow('Duplicate resident design')
    expect(() =>
      assignResidentDesigns(
        [],
        new Map([
          ['a', look],
          ['b', { ...look, top: '#000000' }]
        ])
      )
    ).toThrow('Duplicate resident silhouette')
  })

  it.each(locales)('uses the saved looks in the %s catalog and loading boat', async (locale) => {
    const saved = await readResidentDesigns('.', getPublishedPosts('ja'), 'check')
    const posts = loadHomeData(locale).posts
    for (const post of posts) expect(getResidentDesign(post)).toEqual(saved.get(post.slug))
    const styles = art[locale] as Record<string, string>
    const url = styles['--loading-boat']
    const png = Buffer.from(url.slice('url(data:image/png;base64,'.length, -1), 'base64')
    const pixels = await sharp(png).raw().toBuffer()
    expect(pixels.equals(Buffer.from(paintBoat(getResidentDesign(posts[0])).data))).toBe(true)
  })
})
