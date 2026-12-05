import { siteOrigin } from '#/lib/site'

export const gaMeasurementId = 'G-4MKVZVS0C7'

// gtag.js and its first-party bootstrap (public/gtag-init.js) load in production
// builds only. Both are external scripts so the CSP allows them by host:
// TanStack re-inserts inline head scripts on the client when it cannot read
// back the hidden nonce, which would run the config twice.
export function getAnalyticsScripts() {
  if (!import.meta.env.PROD) return []
  const id = encodeURIComponent(gaMeasurementId)
  const host = encodeURIComponent(new URL(siteOrigin).hostname)
  return [
    { src: `/gtag-init.js?id=${id}&host=${host}` },
    { src: `https://www.googletagmanager.com/gtag/js?id=${id}`, async: true }
  ]
}
