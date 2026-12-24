import { afterEach, describe, expect, test, vi } from 'vite-plus/test'
import { bindLightboxKeyboard, type KeyboardOptions } from './keyboard'

function setup({ open = true, state = [] as string[], index = 1, scrollWidth = 800 } = {}) {
  const page = Object.assign(new EventTarget(), { body: {} })
  vi.stubGlobal('document', page)
  const attributes = new Set(state)
  const box = {
    open,
    clientHeight: 800,
    clientWidth: 400,
    scrollWidth,
    scrollHeight: 1600,
    hasAttribute: (name: string) => attributes.has(name),
    scrollBy: vi.fn<(to: ScrollToOptions) => void>(),
    scrollTo: vi.fn<(to: ScrollToOptions) => void>(),
  }
  const go = vi.fn<KeyboardOptions['go']>()
  const setZoom = vi.fn<KeyboardOptions['setZoom']>()
  bindLightboxKeyboard({
    els: { box, closeBtn: {} } as unknown as KeyboardOptions['els'],
    canZoom: () => true,
    hasLive: () => true,
    getGroupState: () => ({ index, length: 3 }),
    setCloseModality: () => undefined,
    setZoom,
    toggleLive: () => undefined,
    go,
  })
  const press = (key: string, props: object = {}) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...props })
    page.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { box, go, setZoom, press }
}

afterEach(() => vi.unstubAllGlobals())

describe('keys in the lightbox', () => {
  test('arrows, Home and End move through the set', () => {
    const t = setup()
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) expect(t.press(key)).toBe(true)
    expect(t.go.mock.calls).toEqual([[0], [2], [0], [2]])
  })

  test('a zoomed photo scrolls, and changes only when it has no width to scroll', () => {
    const t = setup({ state: ['data-zoomed'] })
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) t.press(key)
    const [[right], [left], [down], [up]] = t.box.scrollBy.mock.calls
    expect([right.left, left.left, down.top, up.top].map((by) => Math.sign(by!))).toEqual([
      1, -1, 1, -1,
    ])
    expect(t.go).not.toHaveBeenCalled()
    const narrow = setup({ state: ['data-zoomed'], scrollWidth: 400 })
    narrow.press('ArrowRight')
    expect(narrow.go).toHaveBeenCalledExactlyOnceWith(2)
  })

  test('leaves the page and browser shortcuts alone', () => {
    for (const t of [setup({ open: false }), setup({ state: ['data-closing'] })]) {
      expect(t.press('ArrowRight')).toBe(false)
      expect(t.press('ArrowDown')).toBe(false)
      expect(t.go).not.toHaveBeenCalled()
    }
    const t = setup({ state: ['data-zoomed'] })
    expect(t.press('-', { metaKey: true })).toBe(false)
    expect(t.press('ArrowLeft', { altKey: true })).toBe(false)
    expect(t.setZoom).not.toHaveBeenCalled()
  })
})
