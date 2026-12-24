import { afterEach, beforeAll, describe, expect, test, vi } from 'vite-plus/test'
import { commands, page, userEvent } from 'vite-plus/test/browser/context'
import '../../style.css'
import { renderGalleryHtml } from '../../gallery/gallery'
import markup from '../Lightbox.astro?raw'
import { initLightbox } from './controller'

const { serveMedia } = commands as unknown as { serveMedia: () => Promise<void> }

const photo = { w: 2000, h: 1500, alt: '' }
const SET = ['a/one', 'a/two', 'a/three'].map((key) => ({ ...photo, key }))
const TALL = [{ key: 'a/tall', w: 2000, h: 6000, alt: '' }]
const SMALL = [{ key: 'a/small', w: 200, h: 150, alt: '' }]
const LIVE = [{ ...photo, key: 'a/live', live: true }]

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const thumbs = () => [...document.querySelectorAll<HTMLButtonElement>('.gallery button')]
const lifted = () => thumbs().map((button) => button.hasAttribute('data-lifted'))
const place = () => box.getAttribute('aria-label')
const picks = () => [...document.querySelectorAll<HTMLButtonElement>('.lightbox-pick')]
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const press = (selector: string) =>
  find(selector).dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }))
const click = (el: Element) => userEvent.click(page.elementLocator(el))

let box: HTMLDialogElement
let frame: HTMLElement

const atRest = () =>
  vi.waitFor(() => {
    expect(box.getAnimations({ subtree: true })).toEqual([])
    expect(box.hasAttribute('data-loading')).toBe(false)
  })

async function show(images: Parameters<typeof renderGalleryHtml>[0]) {
  find('main').innerHTML = renderGalleryHtml(images)
  for (const img of document.querySelectorAll<HTMLImageElement>('.gallery img')) {
    img.loading = 'eager'
    await img.decode()
  }
}

async function open(images: Parameters<typeof renderGalleryHtml>[0], index = 0) {
  await show(images)
  await click(thumbs()[index])
  await vi.waitFor(() => expect(box.open).toBe(true))
  await atRest()
}

beforeAll(async () => {
  await serveMedia()
  document.body.innerHTML = `<main></main>${markup.replace(/<script>[\s\S]*<\/script>/, '')}`
  box = find('#lightbox')
  frame = find('.lightbox-frame')
  initLightbox()
})

afterEach(async () => {
  if (box.open) await userEvent.keyboard('{Escape}')
  await vi.waitFor(() => expect(box.open).toBe(false))
})

describe('the lightbox in a browser', () => {
  test('opens, changes photo, and flies back to the photo on show', async () => {
    await open(SET)
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(getComputedStyle(box).touchAction).toBe('none')
    expect(lifted()).toEqual([true, false, false])
    await userEvent.keyboard('{ArrowRight}')
    expect(place()).toBe('大图，第 2 张，共 3 张')
    expect(lifted()).toEqual([false, true, false])
    await atRest()

    find('.lightbox-close').click()
    expect(box.open).toBe(true)
    const back = frame.getAnimations()
    expect(back.length).toBeGreaterThan(0)
    await Promise.all(back.map((animation) => animation.finished))
    await vi.waitFor(() => expect(box.open).toBe(false))
    expect(document.activeElement).toBe(thumbs()[1])
    expect(lifted()).toEqual([false, false, false])
    await vi.waitFor(() => expect(document.documentElement.style.overflow).toBe(''))
  })

  test('a click leaves the focus on the dialog, without a ring', async () => {
    await open(SET)
    expect(document.activeElement).toBe(box)
    expect(getComputedStyle(box).outlineStyle).toBe('none')
  })

  test('a double click on a thumbnail opens its photo and does nothing more to it', async () => {
    for (const images of [SET, SMALL]) {
      await show(images)
      await userEvent.dblClick(page.elementLocator(thumbs()[0]))
      await wait(400)
      expect(box.open).toBe(true)
      expect(box.hasAttribute('data-zoomed')).toBe(false)
      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(box.open).toBe(false))
    }
  })

  test('a pick slides the photo and its neighbours to the next page', async () => {
    await open(SET)
    const track = find('.lightbox-track')
    expect(getComputedStyle(track).visibility).toBe('hidden')
    press('.lightbox-pick:nth-child(2)')
    expect(place()).toBe('大图，第 2 张，共 3 张')
    expect(getComputedStyle(track).visibility).toBe('visible')
    expect(frame.getBoundingClientRect().left).toBeGreaterThan(innerWidth / 2)
    const [before, after] = track.querySelectorAll('img')
    expect(before.src).toContain('/one/')
    expect(after.src).toContain('/three/')
    expect(before.getBoundingClientRect().width).toBeCloseTo(frame.offsetWidth, 0)
    await atRest()
    expect(getComputedStyle(track).visibility).toBe('hidden')
    press('.lightbox-pick:nth-child(1)')
    expect(place()).toBe('大图，第 1 张，共 3 张')
    await atRest()
  })

  test('a small copy of each photo shows which is open, and opens another', async () => {
    await open(SET)
    const current = () => picks().map((pick) => pick.getAttribute('aria-current'))
    expect(current()).toEqual(['true', null, null])
    await click(picks()[2])
    expect(place()).toBe('大图，第 3 张，共 3 张')
    expect(current()).toEqual([null, null, 'true'])
    expect(find<HTMLImageElement>('.lightbox-peek img').src).toContain('/one/')
    await atRest()
    expect(find<HTMLImageElement>('.lightbox-peek img').src).toContain('/two/')

    picks()[2].focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(picks()[1])
    expect(frame.getAnimations()).toEqual([])
    expect(picks().map(({ tabIndex }) => tabIndex)).toEqual([-1, 0, -1])
  })

  test('a long row of small copies scrolls by itself and keeps the open one in view', async () => {
    await open(Array.from({ length: 40 }, (_, i) => ({ ...photo, key: `a/p${i}` })))
    const film = find('.lightbox-film')
    expect(find('.lightbox-nav').getBoundingClientRect().right).toBeLessThanOrEqual(innerWidth)
    expect(film.scrollWidth).toBeGreaterThan(film.clientWidth)
    const wheel = new WheelEvent('wheel', { deltaX: 200, bubbles: true, cancelable: true })
    picks()[0].dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
    expect(place()).toBe('大图，第 1 张，共 40 张')
    await userEvent.keyboard('{End}')
    await vi.waitFor(() => {
      const [last, row] = [picks()[39], film].map((el) => el.getBoundingClientRect())
      expect(last.right).toBeLessThanOrEqual(row.right)
    })
  })

  test('closing right after a small trackpad push still flies all the way back', async () => {
    await open(SET)
    box.dispatchEvent(new WheelEvent('wheel', { deltaX: 8, cancelable: true }))
    find('.lightbox-close').click()
    const back = frame.getAnimations()
    const ended = await Promise.allSettled(back.map((animation) => animation.finished))
    expect(ended.map(({ status }) => status)).toEqual(['fulfilled', 'fulfilled'])
  })

  test('a held Live Photo does not open when it is let go', async () => {
    find('main').innerHTML = renderGalleryHtml(LIVE)
    const [button] = thumbs()
    const props = { bubbles: true, isPrimary: true, button: 0, pointerId: 1 }
    button.dispatchEvent(new PointerEvent('pointerdown', props))
    await wait(350)
    expect(button.hasAttribute('data-live-held')).toBe(true)
    window.dispatchEvent(new PointerEvent('pointerup', props))
    button.click()
    expect(box.open).toBe(false)
  })
})

describe('zooming in a browser', () => {
  const under = ({ x, y }: { x: number; y: number }) => {
    const rect = frame.getBoundingClientRect()
    return [(x - rect.left) / rect.width, (y - rect.top) / rect.height]
  }
  const zoomBtn = () => find('.lightbox-zoom')
  const pinchWheel = (deltaY: number, at = { clientX: 400, clientY: 300 }) =>
    box.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY,
        ctrlKey: true,
        ...at,
        cancelable: true,
      }),
    )

  test('a click enlarges what was clicked, in full resolution, and a drag moves it', async () => {
    await open(SET)
    const rect = frame.getBoundingClientRect()
    const position = { x: Math.round(rect.width * 0.4), y: Math.round(rect.height * 0.4) }
    const point = { x: rect.left + position.x, y: rect.top + position.y }
    const before = under(point)
    await userEvent.click(page.elementLocator(frame), { position })
    await atRest()
    expect(zoomBtn().getAttribute('aria-pressed')).toBe('true')
    expect(getComputedStyle(box).touchAction).toBe('pan-x pan-y')
    under(point).forEach((share, i) => expect(share).toBeCloseTo(before[i], 2))
    await vi.waitFor(() => expect(find<HTMLImageElement>('.lightbox-img').src).toContain('full'))

    const { scrollLeft } = box
    const [sx, sy] = [box.scrollLeft + 300, box.scrollTop + 300]
    await userEvent.dragAndDrop(page.elementLocator(frame), page.elementLocator(frame), {
      sourcePosition: { x: sx, y: sy },
      targetPosition: { x: sx - 100, y: sy },
    })
    expect(box.hasAttribute('data-zoomed')).toBe(true)
    expect(box.scrollLeft).toBeCloseTo(scrollLeft + 100, -1)

    await wait(420)
    zoomBtn().click()
    expect(box.hasAttribute('data-zoomed')).toBe(false)
    expect(zoomBtn().getAttribute('aria-pressed')).toBe('false')
  })

  test('the small copies leave while the photo is enlarged, and come back after', async () => {
    await open(SET)
    const nav = find('.lightbox-nav')
    const look = () => [getComputedStyle(nav).opacity, getComputedStyle(nav).visibility]
    expect(look()).toEqual(['1', 'visible'])
    picks()[0].focus()
    await userEvent.keyboard('z')
    expect(document.activeElement).toBe(box)
    expect(nav.getAnimations().length).toBeGreaterThan(0)
    await atRest()
    expect(look()).toEqual(['0', 'hidden'])
    expect(getComputedStyle(find('.lightbox-actions')).visibility).toBe('visible')
    await userEvent.keyboard('z')
    await atRest()
    expect(look()).toEqual(['1', 'visible'])
  })

  test('a double click on the photo leaves it enlarged', async () => {
    await open(SET)
    await userEvent.dblClick(page.elementLocator(frame))
    await atRest()
    expect(box.hasAttribute('data-zoomed')).toBe(true)
  })

  test('zooming in at an edge ends where the fingers left it', async () => {
    await open(SET)
    const { left, top } = frame.getBoundingClientRect()
    for (let i = 0; i < 8; i++) pinchWheel(-9, { clientX: left + 20, clientY: top + 20 })
    const held = frame.getBoundingClientRect()
    await vi.waitFor(() => expect(box.dataset.zoomed).toBe('free'))
    for (const settled of [false, true]) {
      if (settled) await atRest()
      const now = frame.getBoundingClientRect()
      expect(Math.hypot(now.left - held.left, now.top - held.top)).toBeLessThan(2)
    }
  })

  test('the button opens a long screenshot at its top', async () => {
    await open(TALL)
    zoomBtn().click()
    await atRest()
    expect(box.scrollHeight).toBeGreaterThan(2 * box.clientHeight)
    expect(box.scrollTop).toBe(0)
  })

  test('a pinched size survives a resize, and the next pinch starts where it is', async () => {
    await open(SET)
    for (let i = 0; i < 4; i++) pinchWheel(-20)
    await vi.waitFor(() => expect(box.dataset.zoomed).toBe('free'))
    await atRest()
    const { width } = frame.getBoundingClientRect()
    window.dispatchEvent(new Event('resize'))
    expect(box.dataset.zoomed).toBe('free')
    expect(frame.getBoundingClientRect().width).toBeCloseTo(width, 0)

    box.scrollTo(box.scrollWidth, box.scrollHeight)
    const from = frame.getBoundingClientRect()
    pinchWheel(-0.01)
    const now = frame.getBoundingClientRect()
    for (const side of ['left', 'top', 'width'] as const) {
      expect(Math.abs(now[side] - from[side])).toBeLessThan(2)
    }
    await vi.waitFor(() => expect(box.hasAttribute('data-pinching')).toBe(false))
    await atRest()
  })
})
