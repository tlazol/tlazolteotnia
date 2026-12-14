import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { getGlobalStartContext } from '@tanstack/react-start'
import { AppError } from './components/error-page'
import type { RequestContext } from './lib/cloudflare-context'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    defaultErrorComponent: AppError,
    // Hydration scripts capture the nonce before the stream handler runs.
    ssr: { nonce: getGlobalStartContext()?.nonce },
    scrollRestoration: true,
    // Articles scroll inside the modal, so reset that panel on new navigation too.
    scrollToTopSelectors: ['.post-modal__panel'],
    defaultPreload: 'intent'
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
    server: { requestContext: RequestContext }
  }
}
