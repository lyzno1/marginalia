import sharp from 'sharp'
import { pageColor } from '../site'

const SOURCE = 'src/assets/avatar.png'
const BG = pageColor.light

const avatar = (size: number) => sharp(SOURCE).resize(size, size).png().toBuffer()

export async function favicon() {
  const sizes = [16, 32, 48]
  const images = await Promise.all(sizes.map(avatar))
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

async function onBackground(width: number, height: number, diameter: number) {
  return sharp({ create: { width, height, channels: 3, background: BG } }).composite([
    { input: await avatar(diameter) },
  ])
}

export const appleTouchIcon = async () => (await onBackground(180, 180, 156)).png().toBuffer()

export const OG = { width: 1200, height: 630, scale: 2 }
export const ogImage = async () =>
  (await onBackground(OG.width * OG.scale, OG.height * OG.scale, 300 * OG.scale))
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer()
