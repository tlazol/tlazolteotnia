import { createServerFn } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { loadHomeData, loadPostData } from '#/lib/blog.server'
import { isValidSlug } from '#/lib/blog-slug'
import { type Locale, locales } from '#/lib/locale'

function validateLocale(locale: Locale) {
  if (!locales.includes(locale)) throw new Error('Invalid locale')
  return locale
}

export const getHomeData = createServerFn({ method: 'GET' })
  .validator(validateLocale)
  .handler(({ data }) => {
    setResponseHeader('Cache-Control', 'private, no-store')
    return loadHomeData(data)
  })

export const getPostData = createServerFn({ method: 'GET' })
  .validator((input: { locale: Locale; slug: string }) => {
    if (typeof input?.slug !== 'string' || !isValidSlug(input.slug)) throw new Error('Invalid slug')
    return { locale: validateLocale(input.locale), slug: input.slug }
  })
  .handler(({ data }) => {
    setResponseHeader('Cache-Control', 'private, no-store')
    return loadPostData(data.locale, data.slug)
  })
