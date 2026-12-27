import { buffDeBuffPath } from '#/lib/buff-de-buff/page'

/**
 * The game has icons of its own. A child route can only add to the links of the root, so
 * the root picks them by route.
 */
export function getIconLinks(routeId: string | undefined) {
  if (routeId === buffDeBuffPath) {
    return [
      { rel: 'icon', href: '/images/buff-de-buff/favicon.ico', sizes: '16x16 32x32 48x48' },
      { rel: 'apple-touch-icon', href: '/images/buff-de-buff/apple-touch-icon.png' }
    ]
  }
  return [
    { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
  ]
}
