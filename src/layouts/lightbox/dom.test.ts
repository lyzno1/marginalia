import { afterEach, describe, expect, test, vi } from 'vite-plus/test'
import { createClickSuppressor, createScrollLock, measureFitBounds } from './dom'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the page behind the lightbox', () => {
  const page = (userAgent: string, scrollbar = 0) => {
    vi.stubGlobal('navigator', { userAgent, platform: '', maxTouchPoints: 0 })
    vi.stubGlobal('visualViewport', { scale: 1 })
    vi.stubGlobal('innerWidth', 1000)
    vi.stubGlobal('CSS', { supports: () => true })
    const style = { overflow: 'clip', scrollbarGutter: '' }
    const root = { style, clientWidth: 1000 - scrollbar } as unknown as HTMLElement
    return { style, lock: createScrollLock(root) }
  }

  test('stops scrolling, keeps its width, and is given back as it was', () => {
    const { style, lock } = page('Macintosh', 15)
    lock.lock()
    lock.lock()
    expect(style).toEqual({ overflow: 'hidden', scrollbarGutter: 'stable' })
    lock.unlock()
    expect(style).toEqual({ overflow: 'clip', scrollbarGutter: '' })
  })

  test('is not locked on an iPhone', () => {
    const { style, lock } = page('iPhone')
    lock.lock()
    expect(style.overflow).toBe('clip')
  })
})

test('a new press ends the wait for the click of a gesture, not for a double click', () => {
  vi.useFakeTimers()
  const clicks = createClickSuppressor()
  clicks.suppress(400)
  clicks.press()
  expect(clicks.isSuppressed()).toBe(false)
  clicks.guard(300)
  clicks.press()
  expect(clicks.isSuppressed()).toBe(true)
  vi.advanceTimersByTime(301)
  expect(clicks.isSuppressed()).toBe(false)
})

test('a click right after a gesture is ignored, a later one is not', () => {
  vi.useFakeTimers()
  const clicks = createClickSuppressor()
  expect(clicks.isSuppressed()).toBe(false)
  clicks.suppress(400)
  expect(clicks.isSuppressed()).toBe(true)
  vi.advanceTimersByTime(401)
  expect(clicks.isSuppressed()).toBe(false)
})

test('a fitted photo leaves room for the controls', () => {
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' }))
  const { maxW, maxH } = measureFitBounds({ open: false } as HTMLDialogElement, {} as HTMLElement)
  expect(maxW).toBe(368)
  expect(maxH).toBe(672)
})
