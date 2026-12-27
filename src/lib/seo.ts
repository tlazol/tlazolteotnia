import type { MetaDescriptor } from '@tanstack/react-router'
import type { MetaHTMLAttributes } from 'react'
import type { BlogPost } from '#/lib/blog-post'
import { buffDeBuffPath, buffDeBuffTitle } from '#/lib/buff-de-buff/page'
import { type InfoPage, infoPageLabels, infoPagePaths } from '#/lib/info-pages'
import { type Locale, localeRoutes, locales, otherLocale } from '#/lib/locale'
import { getBlogPostModifiedDate } from '#/lib/post-dates'
import {
  artStationUrl,
  authorName,
  getAbsoluteUrl,
  getBlogPostOgImageUrl,
  getBlogPostUrl,
  siteDescriptions,
  siteName,
  siteOgImageUrl,
  siteOrigin,
  xHandle,
  xUrl
} from '#/lib/site'

const homeUrls = {
  ja: getAbsoluteUrl(localeRoutes.ja.home),
  en: getAbsoluteUrl(localeRoutes.en.home)
}
const personId = `${homeUrls.ja}#person`
const homeTitle = `${siteName} | ${new URL(siteOrigin).host}`
const homeImageAlt = {
  ja: `${siteName} — 記事の住人がいる島`,
  en: `${siteName} — an island of blog posts`
}
const buffDeBuffImageAlt = `${buffDeBuffTitle} — 黒い太陽を背にした竜と、順番に並んで挑む7人の味方`
const ogLocales = { ja: 'ja_JP', en: 'en_US' }

const person = {
  '@type': 'Person',
  '@id': personId,
  name: authorName,
  url: homeUrls.ja,
  sameAs: [xUrl, artStationUrl]
}

type JsonLdMeta = Extract<MetaDescriptor, { 'script:ld+json': unknown }>

// TanStack’s HeadContent serializes this descriptor, while its React adapter types head.meta as HTML attributes.
function jsonLd(
  data: JsonLdMeta['script:ld+json']
): JsonLdMeta & MetaHTMLAttributes<HTMLMetaElement> {
  return { 'script:ld+json': data }
}

function getPageHead({
  locale,
  urls,
  title,
  description,
  type = 'website',
  hasTranslation = true
}: {
  locale: Locale
  urls: Record<Locale, string>
  title: string
  description: string
  type?: 'website' | 'article'
  hasTranslation?: boolean
}) {
  const alternates = hasTranslation
    ? [
        ...locales.map((hrefLang) => ({ rel: 'alternate', hrefLang, href: urls[hrefLang] })),
        { rel: 'alternate', hrefLang: 'x-default', href: urls.ja }
      ]
    : []
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: type },
      { property: 'og:url', content: urls[locale] },
      { property: 'og:site_name', content: siteName },
      { property: 'og:locale', content: ogLocales[locale] },
      ...(hasTranslation
        ? [{ property: 'og:locale:alternate', content: ogLocales[otherLocale(locale)] }]
        : []),
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:site', content: xHandle },
      { name: 'twitter:creator', content: xHandle }
    ],
    links: [{ rel: 'canonical', href: urls[locale] }, ...alternates]
  }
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

export function getHomeHead(locale: Locale) {
  const url = homeUrls[locale]
  const description = siteDescriptions[locale]
  const head = getPageHead({ locale, urls: homeUrls, title: homeTitle, description })
  return {
    ...head,
    meta: [
      ...head.meta,
      ...getImageMeta(siteOgImageUrl, homeImageAlt[locale]),
      jsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': `${url}#website`,
            url,
            name: siteName,
            description,
            inLanguage: locale,
            author: { '@id': personId }
          },
          person
        ]
      })
    ]
  }
}

export function getPostHead(locale: Locale, post?: BlogPost, hasTranslation = locale === 'en') {
  if (!post) {
    // Missing posts render the root 404. This head is used when the article loader fails.
    const title = locale === 'en' ? 'Post could not be loaded' : '記事を読み込めませんでした'
    return { meta: [{ title: `${title} | ${siteName}` }, { name: 'robots', content: 'noindex' }] }
  }
  const urls = { ja: getBlogPostUrl(post.slug, 'ja'), en: getBlogPostUrl(post.slug, 'en') }
  const postUrl = urls[locale]
  const title = `${post.title} | ${siteName}`
  const head = getPageHead({
    locale,
    urls,
    title,
    description: post.description,
    type: 'article',
    hasTranslation
  })
  const imageUrl = getBlogPostOgImageUrl(post.slug, locale)
  const modified = getBlogPostModifiedDate(post)

  return {
    ...head,
    meta: [
      ...head.meta,
      ...getImageMeta(imageUrl, title),
      { property: 'article:published_time', content: post.date },
      { property: 'article:modified_time', content: modified },
      { property: 'article:author', content: homeUrls.ja },
      // TanStack keeps one meta per property. JSON-LD keywords preserve every tag.
      jsonLd({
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
          ? { translationOfWork: { '@type': 'BlogPosting', '@id': `${urls.ja}#article` } }
          : {}),
        author: person,
        publisher: { '@id': personId },
        isPartOf: { '@id': `${homeUrls[locale]}#website` }
      })
    ]
  }
}

const infoPageDescriptions: Record<InfoPage, Record<Locale, string>> = {
  about: {
    ja: `${siteName} と書いている ${authorName} について、広告、免責事項、お問い合わせ先`,
    en: `About ${siteName} and its author ${authorName}, plus advertising, disclaimer and contact details`
  },
  privacy: {
    ja: `${siteName} で扱う情報（アクセス解析、広告、Cookie、外部サービス）と、その使い道`,
    en: `What information ${siteName} handles (analytics, advertising, cookies and third-party services) and how it is used`
  }
}

export function getInfoPageHead(page: InfoPage, locale: Locale) {
  const paths = infoPagePaths[page]
  return getPageHead({
    locale,
    urls: { ja: getAbsoluteUrl(paths.ja), en: getAbsoluteUrl(paths.en) },
    title: `${infoPageLabels[page][locale]} | ${siteName}`,
    description: infoPageDescriptions[page][locale]
  })
}

export function getBuffDeBuffHead() {
  const url = getAbsoluteUrl(buffDeBuffPath)
  const title = `${buffDeBuffTitle} | ${siteName}`
  const description =
    '黒い太陽が昇る王国で、味方の行動順を決めて魔物を倒す、全50面の戦闘パズル。味方は先頭から1人ずつ技を使うので、バフとデバフをかける順番が勝敗を分けます。ブラウザで無料で遊べます。'
  const head = getPageHead({
    locale: 'ja',
    urls: { ja: url, en: url },
    title,
    description,
    hasTranslation: false
  })
  return {
    ...head,
    meta: [
      ...head.meta,
      ...getImageMeta(getAbsoluteUrl('/images/og-buff-de-buff.png'), buffDeBuffImageAlt)
    ]
  }
}
