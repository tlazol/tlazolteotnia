// Resolves once the page has loaded and the browser has a moment to spare, so
// work that can wait does not compete with what the visitor sees first. After
// a client-side navigation the page has long loaded, so this resolves at the
// next idle moment.
let settled: Promise<void> | undefined

export function afterPageSettles() {
  settled ??= new Promise<void>((resolve) => {
    const whenIdle = () => {
      if ('requestIdleCallback' in window)
        window.requestIdleCallback(() => resolve(), { timeout: 2000 })
      else setTimeout(resolve, 0)
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })
  })
  return settled
}
