// Baked by `npm run buff-de-buff:foes` from the figures in scripts/buff-de-buff-foes. Enemies face
// left, toward the line, and their feet rest near the bottom of the picture.
const files = import.meta.glob<string>('./foes/*.png', {
  eager: true,
  query: '?url&no-inline',
  import: 'default'
})
const urls = new Map(
  Object.entries(files).map(([path, url]) => [path.slice('./foes/'.length, -'.png'.length), url])
)

export const enemyArts = [...urls.keys()]

export function enemyUrl(art: string) {
  const url = urls.get(art)
  if (!url) throw new Error(`No picture of the enemy ${art}`)
  return url
}
