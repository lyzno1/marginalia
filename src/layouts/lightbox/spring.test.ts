import { describe, expect, test } from 'vite-plus/test'
import { REST } from './geometry'
import { releaseTiming, springOffset, springTiming } from './spring'

const calm = { duration: 420, bounce: 0 }
const lively = { duration: 400, bounce: 0.2 }

describe('springOffset', () => {
  test.each([calm, lively])('starts at the finger with its speed', (spring) => {
    const offset = springOffset(300, -1.2, spring)
    expect(offset(0)).toBeCloseTo(300)
    expect((offset(0.01) - offset(0)) / 0.01).toBeCloseTo(-1.2, 1)
    expect(Math.abs(offset(1500))).toBeLessThan(0.1)
  })

  test('overshoots only when asked to bounce', () => {
    const lowest = (spring: typeof calm) => {
      const offset = springOffset(100, 0, spring)
      return Math.min(...Array.from({ length: 100 }, (_, i) => offset(i * 10)))
    }
    expect(lowest(calm)).toBeGreaterThanOrEqual(0)
    expect(lowest(lively)).toBeLessThan(-0.5)
    expect(lowest(lively)).toBeGreaterThan(-5)
  })
})

describe('springTiming', () => {
  test('ends at rest, sooner after a harder flick', () => {
    const slow = springTiming(300, 0, calm)!
    const fast = springTiming(300, -2, calm)!
    expect(slow.easing).toMatch(/^linear\(0, .*, 1\)$/)
    expect(fast.duration).toBeLessThan(slow.duration)
    expect(slow.duration).toBeLessThan(900)
  })

  test('plays the spring in real time', () => {
    const { duration, easing } = springTiming(300, -1, lively)!
    const stops = [...easing.matchAll(/-?\d+(\.\d+)?/g)].map((match) => Number(match[0]))
    const middle = Math.floor(stops.length / 3)
    const left = springOffset(300, -1, lively)((middle * duration) / (stops.length - 1))
    expect(stops[middle]).toBeCloseTo(1 - left / 300, 3)
  })

  test('has nothing to play from rest', () => {
    expect(springTiming(0.2, 1, calm)).toBeUndefined()
  })
})

describe('releaseTiming', () => {
  const furthest = (easing: string) =>
    Math.max(...[...easing.matchAll(/-?\d+(\.\d+)?/g)].map((match) => Number(match[0])))

  test('a flick near the resting place does not throw the photo sideways', () => {
    for (const y of [20, 10, 5]) {
      const { easing } = releaseTiming({ x: 80, y }, { x: 0, y: -1 }, lively)!
      expect(furthest(easing)).toBeLessThan(1.1)
    }
  })

  test('a flick across the way home changes nothing', () => {
    const still = releaseTiming({ x: 80, y: 0 }, { x: 0, y: 0 }, lively)
    expect(releaseTiming({ x: 80, y: 0 }, { x: 0, y: -3 }, lively)).toEqual(still)
    expect(releaseTiming(REST, { x: 1, y: 0 }, lively)).toBeUndefined()
  })

  test('a hard flick away from the resting place does not fly off', () => {
    const { easing } = releaseTiming({ x: 0, y: 5 }, { x: 0, y: 4 }, lively)!
    const lowest = Math.min(...[...easing.matchAll(/-?\d+(\.\d+)?/g)].map(([n]) => Number(n)))
    expect(lowest).toBeGreaterThan(-3)
  })

  test('caps the overshoot of a hard flick over a tiny distance', () => {
    const { easing } = releaseTiming({ x: 0, y: 5 }, { x: 0, y: -4 }, lively)!
    expect(furthest(easing)).toBeLessThan(2)
  })
})
