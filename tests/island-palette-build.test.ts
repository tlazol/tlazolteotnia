import sharp from 'sharp'
import { expect, it } from 'vitest'
import { buildThumbnails } from '../scripts/island-thumbnails'
import type { PixelBuffer } from '../src/lib/island-art'
import { decorThumbnail, groundThumbnail } from '../src/lib/island-thumbnails'
import { decorInfo, decorKinds, landGrounds } from '../src/lib/island-world'

async function expectPixels(url: string, expected: PixelBuffer) {
  const prefix = 'data:image/png;base64,'
  expect(url.startsWith(prefix)).toBe(true)
  const { data, info } = await sharp(Buffer.from(url.slice(prefix.length), 'base64'))
    .raw()
    .toBuffer({ resolveWithObject: true })
  expect(info).toMatchObject({ width: expected.width, height: expected.height, channels: 4 })
  expect(data.equals(Buffer.from(expected.data))).toBe(true)
}

it('ships all ground and decoration looks with the island renderer’s exact pixels', async () => {
  const { grounds, decor } = await buildThumbnails()
  for (const ground of landGrounds) await expectPixels(grounds[ground], groundThumbnail(ground, 9))
  for (const kind of decorKinds) {
    expect(decor[kind]).toHaveLength(decorInfo[kind].looks)
    for (const [look, url] of decor[kind].entries()) {
      await expectPixels(url, decorThumbnail(kind, look))
    }
  }
}, 30_000)
