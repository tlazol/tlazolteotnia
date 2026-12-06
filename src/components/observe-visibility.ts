// Artwork scrolled out of view or in a background tab is hidden.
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
