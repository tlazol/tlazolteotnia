// Adds the Google Fonts stylesheets named in this script's own URL (see src/lib/fonts.ts).
// A stylesheet inserted by a script does not block the first paint, unlike a <link> in
// the HTML. Runs once per stylesheet even if the script is inserted again.
;(() => {
  const params = new URL(document.currentScript.src).searchParams
  for (const href of params.getAll('href')) {
    if (!href.startsWith('https://fonts.googleapis.com/css2?')) continue
    const loaded = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(
      (link) => link.getAttribute('href') === href
    )
    if (loaded) continue
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    document.head.append(link)
  }
})()
