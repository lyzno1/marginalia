import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dev } from 'astro'
import { chromium } from 'playwright'
import { contentHash } from '../src/resume/content-hash.ts'

const fonts = ['inter', 'noto-sans-sc'].flatMap((family) =>
  [400, 500, 600].map((weight) => `/node_modules/@fontsource/${family}/${weight}.css`),
)
const root = fileURLToPath(new URL('..', import.meta.url))
const server = await dev({ root, server: { port: 4391 }, logLevel: 'error' })
try {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    await page.goto(`http://localhost:${server.address.port}/resume/`, { waitUntil: 'load' })
    await page.emulateMedia({ media: 'print' })
    for (const url of fonts) await page.addStyleTag({ url })
    await page.addStyleTag({ content: ":root { --sans: 'Inter', 'Noto Sans SC' }" })
    await page.evaluate(() => document.fonts.ready)
    const path = `${root}public/resume.pdf`
    await page.pdf({ path, preferCSSPageSize: true, tagged: true })
    writeFileSync(`${root}src/resume/exported.json`, `{ "content": "${contentHash()}" }\n`)
    console.log(path)
  } finally {
    await browser.close()
  }
} finally {
  await server.stop()
}
