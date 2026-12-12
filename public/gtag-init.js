// Bootstraps Google Analytics 4. The measurement ID and the production host come
// from this script's own URL (see src/lib/analytics.ts). Page views from client
// navigation are sent by GA4's enhanced measurement (browser history events).
// gtag.js itself is added once the page has loaded and the browser is idle; the
// commands queued in dataLayer until then are sent when it arrives.
;(() => {
  const params = new URL(document.currentScript.src).searchParams
  const id = params.get('id')
  if (!id || location.hostname !== params.get('host') || window.gtag) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // biome-ignore lint/complexity/noArguments: gtag.js reads the arguments object.
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', id)

  const addGtag = () => {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
    document.head.append(script)
  }
  const whenIdle = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(addGtag, { timeout: 3000 })
    else setTimeout(addGtag, 0)
  }
  if (document.readyState === 'complete') whenIdle()
  else window.addEventListener('load', whenIdle, { once: true })
})()
