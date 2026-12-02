// A folded transcript, a slide scrolled out of view, and a background tab all hide its artwork.
export function observeVisibility(element: Element, notify: (visible: boolean) => void) {
  let intersecting = false
  const update = () => notify(intersecting && !document.hidden)
  const observer = new IntersectionObserver(([entry]) => {
    intersecting = entry.isIntersecting
    update()
  })
  observer.observe(element)
  document.addEventListener('visibilitychange', update)
  return () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', update)
  }
}
