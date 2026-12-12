import { type BlogPost, getBlogPostModifiedDate } from '#/lib/blog-post'
import { type InfoLocale, type InfoPage, infoPageLabels, infoPagePaths } from '#/lib/info-pages'
import {
  artStationUrl,
  authorName,
  englishSiteDescription,
  getBlogPostOgImageUrl,
  getBlogPostUrl,
  getEnglishBlogPostUrl,
  siteDescription,
  siteName,
  siteOgImageUrl,
  siteOrigin,
  xHandle,
  xUrl
} from '#/lib/site'

const homeUrl = `${siteOrigin}/`
const englishHomeUrl = `${siteOrigin}/en`
const personId = `${homeUrl}#person`
const websiteId = `${homeUrl}#website`
const homeTitle = `${siteName} | ${new URL(siteOrigin).host}`
const homeImageAlt = {
  ja: `${siteName} — 記事の住人がいる島`,
  en: `${siteName} — an island of blog posts`
}

const person = {
  '@type': 'Person',
  '@id': personId,
  name: authorName,
  url: homeUrl,
  sameAs: [xUrl, artStationUrl]
}

type PostLocale = 'ja' | 'en'

const ogLocales: Record<PostLocale, string> = { ja: 'ja_JP', en: 'en_US' }

function getSharedMeta(locale: PostLocale = 'ja') {
  return [
    { property: 'og:site_name', content: siteName },
    { property: 'og:locale', content: ogLocales[locale] },
    { name: 'twitter:site', content: xHandle },
    { name: 'twitter:creator', content: xHandle }
  ]
}

function getImageMeta(url: string, alt: string) {
  return [
    { property: 'og:image', content: url },
    { property: 'og:image:type', content: 'image/png' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: alt },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:image', content: url },
    { name: 'twitter:image:alt', content: alt }
  ]
}

export function getHomeHead() {
  return buildHomeHead('ja')
}

/** Head for /en, the English town that holds the posts with English editions. */
export function getEnglishHomeHead() {
  return buildHomeHead('en')
}

// Both towns are canonical for themselves and name each other, like the two editions of a post.
function buildHomeHead(locale: PostLocale) {
  const url = locale === 'en' ? englishHomeUrl : homeUrl
  const description = locale === 'en' ? englishSiteDescription : siteDescription
  return {
    meta: [
      { title: homeTitle },
      { name: 'description', content: description },
      { property: 'og:title', content: homeTitle },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
      ...getImageMeta(siteOgImageUrl, homeImageAlt[locale]),
      { name: 'twitter:title', content: homeTitle },
      { name: 'twitter:description', content: description },
      ...getSharedMeta(locale),
      { property: 'og:locale:alternate', content: ogLocales[locale === 'en' ? 'ja' : 'en'] },
      {
        'script:ld+json': {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': locale === 'en' ? `${englishHomeUrl}#website` : websiteId,
              url,
              name: siteName,
              description,
              inLanguage: locale,
              author: { '@id': personId }
            },
            person
          ]
        }
      }
    ],
    links: [
      { rel: 'canonical', href: url },
      { rel: 'alternate', hrefLang: 'ja', href: homeUrl },
      { rel: 'alternate', hrefLang: 'en', href: englishHomeUrl },
      { rel: 'alternate', hrefLang: 'x-default', href: homeUrl }
    ]
  }
}

export function getPostHead(post?: BlogPost, options: { hasEnglish?: boolean } = {}) {
  if (!post) return getMissingPostHead()
  return buildPostHead(post, 'ja', options.hasEnglish ?? false)
}

/** Head for the English edition at /en/blog/$slug; the Japanese original always exists. */
export function getEnglishPostHead(post?: BlogPost) {
  if (!post) return getMissingPostHead()
  return buildPostHead(post, 'en', true)
}

function getMissingPostHead() {
  return {
    meta: [{ title: 'Post not found' }, { name: 'robots', content: 'noindex' }]
  }
}

function buildPostHead(post: BlogPost, locale: PostLocale, translated: boolean) {
  const title = `${post.title} | ${siteName}`
  const japaneseUrl = getBlogPostUrl(post.slug)
  const englishUrl = getEnglishBlogPostUrl(post.slug)
  const postUrl = locale === 'en' ? englishUrl : japaneseUrl
  // Both editions share the original's card for now.
  const imageUrl = getBlogPostOgImageUrl(post.slug)
  const modified = getBlogPostModifiedDate(post)
  // Each edition is canonical for itself and names the other, so search engines show
  // readers the language they search in instead of folding one edition into the other.
  const alternates = translated
    ? [
        { rel: 'alternate', hrefLang: 'ja', href: japaneseUrl },
        { rel: 'alternate', hrefLang: 'en', href: englishUrl },
        { rel: 'alternate', hrefLang: 'x-default', href: japaneseUrl }
      ]
    : []

  return {
    meta: [
      { title },
      { name: 'description', content: post.description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: post.description },
      { property: 'og:type', content: 'article' },
      { property: 'og:url', content: postUrl },
      ...getImageMeta(imageUrl, title),
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: post.description },
      ...getSharedMeta(locale),
      ...(translated
        ? [{ property: 'og:locale:alternate', content: ogLocales[locale === 'en' ? 'ja' : 'en'] }]
        : []),
      { property: 'article:published_time', content: post.date },
      { property: 'article:modified_time', content: modified },
      { property: 'article:author', content: homeUrl },
      // TanStack keeps one meta per property, so tags go to JSON-LD keywords rather than
      // repeated article:tag entries.
      {
        'script:ld+json': {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          '@id': `${postUrl}#article`,
          mainEntityOfPage: postUrl,
          url: postUrl,
          headline: post.title,
          description: post.description,
          image: imageUrl,
          datePublished: post.date,
          dateModified: modified,
          inLanguage: locale,
          keywords: post.tags,
          ...(locale === 'en'
            ? {
                translationOfWork: { '@type': 'BlogPosting', '@id': `${japaneseUrl}#article` }
              }
            : {}),
          author: person,
          publisher: { '@id': personId },
          isPartOf: { '@id': websiteId }
        }
      }
    ],
    links: [{ rel: 'canonical', href: postUrl }, ...alternates]
  }
}

export function getPrivacyHead() {
  return getInfoPageHead('privacy', 'ja')
}

const infoPageDescriptions: Record<InfoPage, Record<InfoLocale, string>> = {
  about: {
    ja: `${siteName} と書いている ${authorName} について、広告、免責事項、お問い合わせ先`,
    en: `About ${siteName} and its author ${authorName}, plus advertising, disclaimer and contact details`
  },
  privacy: {
    ja: `${siteName} で扱う情報（アクセス解析、広告、Cookie、外部サービス）と、その使い道`,
    en: `What information ${siteName} handles (analytics, advertising, cookies and third-party services) and how it is used`
  }
}

/** Head for the about page and the privacy policy; each edition names the other. */
export function getInfoPageHead(page: InfoPage, locale: InfoLocale) {
  const title = `${infoPageLabels[page][locale]} | ${siteName}`
  const description = infoPageDescriptions[page][locale]
  const url = `${siteOrigin}${infoPagePaths[page][locale]}`
  const japaneseUrl = `${siteOrigin}${infoPagePaths[page].ja}`
  const englishUrl = `${siteOrigin}${infoPagePaths[page].en}`
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
      ...getSharedMeta(locale)
    ],
    links: [
      { rel: 'canonical', href: url },
      { rel: 'alternate', hrefLang: 'ja', href: japaneseUrl },
      { rel: 'alternate', hrefLang: 'en', href: englishUrl },
      { rel: 'alternate', hrefLang: 'x-default', href: japaneseUrl }
    ]
  }
}
