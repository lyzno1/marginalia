// The favicon, the home-screen icon and the share image, all drawn at build time from the one
// avatar in src/assets/ (served by the endpoints in src/pages/). Read by path, not imported, so
// the 1000px original isn't also emitted into dist/_astro/.
import sharp from 'sharp'
import { pageColor } from '../site'

const SOURCE = 'src/assets/avatar.png'
// the page's background in the light scheme (site.ts)
const BG = pageColor.light

const avatar = (size: number) => sharp(SOURCE).resize(size, size).png().toBuffer()

// Transparent corners are fine in a tab, so the circle fills the icon.
export async function favicon() {
  const sizes = [16, 32, 48]
  const images = await Promise.all(sizes.map(avatar))
  // ICO: a 6-byte header, a 16-byte entry per image, then the images; PNG payloads are allowed
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((png, i) => {
    const entry = 6 + 16 * i
    header.writeUInt8(sizes[i], entry)
    header.writeUInt8(sizes[i], entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images])
}

// iOS fills transparency with black, so the circle sits on the page's background.
async function onBackground(width: number, height: number, diameter: number) {
  return sharp({ create: { width, height, channels: 3, background: BG } }).composite([
    { input: await avatar(diameter) },
  ])
}

export const appleTouchIcon = async () => (await onBackground(180, 180, 156)).png().toBuffer()

// A JPEG: about a sixth of the lossless PNG's bytes, with no difference at 1x.
export const OG = { width: 1200, height: 630 }
export const ogImage = async () =>
  (await onBackground(OG.width, OG.height, 300)).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
