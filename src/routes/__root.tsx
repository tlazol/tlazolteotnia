import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState
} from '@tanstack/react-router'
import { AppNotFound } from '#/components/error-page'
import { getAnalyticsScripts } from '#/lib/analytics'
import { getTextFontHead, textFontsHref } from '#/lib/fonts'
import { getDocumentLang } from '#/lib/locale'
import { siteName } from '#/lib/site'
import { bodyClassName } from '#/lib/styles'
import appCss from '../app.css?url'
import stickersCss from '../stickers.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' }
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'stylesheet', href: stickersCss },
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'alternate', type: 'application/rss+xml', href: '/rss.xml', title: `${siteName} RSS` },
      {
        rel: 'alternate',
        type: 'application/atom+xml',
        href: '/atom.xml',
        title: `${siteName} Atom`
      },
      ...getTextFontHead().links
    ],
    scripts: [...getTextFontHead().scripts, ...getAnalyticsScripts()]
  }),
  component: Outlet,
  shellComponent: RootDocument,
  notFoundComponent: AppNotFound
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const lang = useRouterState({ select: (state) => getDocumentLang(state.location.pathname) })
  return (
    <html lang={lang}>
      <head>
        <HeadContent />
        <noscript>
          <link rel="stylesheet" href={textFontsHref} />
        </noscript>
      </head>
      <body className={bodyClassName}>
        <div className="app-content">{children}</div>
        <Scripts />
      </body>
    </html>
  )
}
