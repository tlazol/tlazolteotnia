import { siteOrigin } from '#/lib/site'

export const gaMeasurementId = 'G-4MKVZVS0C7'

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
