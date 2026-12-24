import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { canMorph, createLift, thumbBox } from './morph'

const moving = { matches: false } as MediaQueryList

function thumbnail({ top = 100, tall = false, loaded = true } = {}) {
  const attributes = new Set(tall ? ['data-tall'] : [])
  const button = {
    isConnected: true,
    clientLeft: 1,
    clientTop: 1,
    clientWidth: 98,
    clientHeight: 98,
    querySelector: () => ({ complete: loaded, naturalWidth: loaded ? 720 : 0 }),
    getBoundingClientRect: () => ({ left: 20, top, right: 120, bottom: top + 100 }),
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string) => void attributes.add(name),
    removeAttribute: (name: string) => void attributes.delete(name),
  }
  return button as unknown as HTMLButtonElement
}

beforeEach(() => {
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('getComputedStyle', () => ({ borderTopLeftRadius: '9px' }))
})
afterEach(() => vi.unstubAllGlobals())

describe('flying between the thumbnail and the photo', () => {
  test('only when the thumbnail is on screen, decoded, and motion is allowed', () => {
    expect(canMorph(thumbnail(), moving)).toBe(true)
    expect(canMorph(thumbnail({ top: 750 }), moving)).toBe(true)
    expect(canMorph(thumbnail({ top: 900 }), moving)).toBe(false)
    expect(canMorph(thumbnail({ top: -300 }), moving)).toBe(false)
    expect(canMorph(thumbnail({ loaded: false }), moving)).toBe(false)
    expect(canMorph(thumbnail(), { matches: true } as MediaQueryList)).toBe(false)
  })

  test('starts from the picture inside the border, and from the top of a screenshot', () => {
    const inside = { left: 21, top: 101, width: 98, height: 98 }
    expect(thumbBox(thumbnail())).toEqual([inside, 8, false])
    expect(thumbBox(thumbnail({ tall: true }))[2]).toBe(true)
  })

  test('hides one thumbnail at a time', () => {
    const lift = createLift()
    const [a, b] = [thumbnail(), thumbnail()]
    lift.set(a)
    lift.set(b)
    expect([a, b].map((el) => el.hasAttribute('data-lifted'))).toEqual([false, true])
    lift.clear()
    expect(b.hasAttribute('data-lifted')).toBe(false)
  })
})
