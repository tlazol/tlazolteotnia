import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState
} from '@tanstack/react-router'
import titleFonts from 'virtual:title-fonts'
import { AppNotFound } from '#/components/error-page'
import { getAnalyticsScripts } from '#/lib/analytics'
import { getTextFontHead, initialTextFontsHref } from '#/lib/fonts'
import { getDocumentLang } from '#/lib/locale'
import { siteName } from '#/lib/site'
import { bodyClassName } from '#/lib/styles'
import appCss from '../app.css?url'
import stickersCss from '../stickers.css?url'

export const Route = createRootRoute({
  head: ({ matches }) => {
    const fonts = getTextFontHead(matches.at(-1)?.routeId)
    return {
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
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          href: '/rss.xml',
          title: `${siteName} RSS`
        },
        {
          rel: 'alternate',
          type: 'application/atom+xml',
          href: '/atom.xml',
          title: `${siteName} Atom`
        },
        ...fonts.links
      ],
      scripts: [...fonts.scripts, ...getAnalyticsScripts()]
    }
  },
  component: Outlet,
  shellComponent: RootDocument,
  notFoundComponent: AppNotFound
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const { lang, fontsHref } = useRouterState({
    select: (state) => ({
      lang: getDocumentLang(state.location.pathname),
      fontsHref: initialTextFontsHref(state.matches.at(-1)?.routeId)
    })
  })
  return (
    <html lang={lang}>
      <head>
        <HeadContent />
        <style>{`@font-face{font-family:"WDXL Lubrifont JP N";font-display:swap;src:url(${titleFonts[lang]}) format("woff2")}`}</style>
        <noscript>
          <link rel="stylesheet" href={fontsHref} />
        </noscript>
      </head>
      <body className={bodyClassName}>
        <div className="app-content">{children}</div>
        <Scripts />
      </body>
    </html>
  )
}
