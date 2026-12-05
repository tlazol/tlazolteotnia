// Bootstraps Google Analytics 4. The measurement ID and the production host come
// from this script's own URL (see src/lib/analytics.ts). Page views from client
// navigation are sent by GA4's enhanced measurement (browser history events).
;(() => {
  const params = new URL(document.currentScript.src).searchParams
  const id = params.get('id')
  if (!id || location.hostname !== params.get('host')) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // biome-ignore lint/complexity/noArguments: gtag.js reads the arguments object.
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', id)
})()
