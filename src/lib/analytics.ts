import { siteOrigin } from '#/lib/site'

export const gaMeasurementId = 'G-4MKVZVS0C7'

declare global {
  interface Window {
    gtag?: (command: 'event', name: string, params: Record<string, string | boolean>) => void
  }
}

// The first-party bootstrap (public/gtag-init.js) loads in production builds only.
// It is an external script so the CSP allows it by host: TanStack re-inserts
// inline head scripts on the client when it cannot read back the hidden nonce,
// which would run the config twice. It is deferred so it never holds up the first
// paint, and it adds gtag.js itself only once the page has loaded, so Google's
// script does not compete with the page for the network or the main thread.
export function getAnalyticsScripts() {
  if (!import.meta.env.PROD) return []
  const id = encodeURIComponent(gaMeasurementId)
  const host = encodeURIComponent(new URL(siteOrigin).hostname)
  return [{ src: `/gtag-init.js?id=${id}&host=${host}`, defer: true }]
}

/** The bootstrap defines gtag on the production host only. A page opened straight
 * on a stage can get here before it has run, so wait for the page to load. */
export function sendEvent(name: string, params: Record<string, string | boolean>) {
  const send = () => window.gtag?.('event', name, params)
  if (window.gtag || document.readyState === 'complete') send()
  else addEventListener('load', send, { once: true })
}
