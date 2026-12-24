import { describe, expect, test } from 'vite-plus/test'
import {
  coverPose,
  keepInView,
  maxPinchScale,
  pullPose,
  pullProgress,
  REST,
  resistScale,
  rubberBand,
  scaleAround,
  shouldDismiss,
  swipeOffset,
  swipeStep,
  unresistScale,
  unrubberBand,
  wheelZoomFactor,
  type Box,
  type Pose,
} from './geometry'

const frame: Box = { left: 100, top: 50, width: 800, height: 600 }

const visible = (own: Box, { x, y, scale }: Pose, inset: number[]): Box => {
  const left = own.left + own.width / 2 + x - (own.width * scale) / 2
  const top = own.top + own.height / 2 + y - (own.height * scale) / 2
  return {
    left: left + inset[3] * own.width * scale,
    top: top + inset[0] * own.height * scale,
    width: own.width * (1 - inset[1] - inset[3]) * scale,
    height: own.height * (1 - inset[0] - inset[2]) * scale,
  }
}

describe('coverPose', () => {
  test.each([
    ['square', { left: 20, top: 700, width: 120, height: 120 }, false],
    ['wide', { left: 20, top: 700, width: 320, height: 90 }, false],
    ['top-aligned', { left: 20, top: 700, width: 320, height: 90 }, true],
  ])('shows exactly the %s thumbnail', (_, thumb, alignTop) => {
    const { pose, inset, radius } = coverPose(frame, thumb, 9, alignTop)
    const seen = visible(frame, pose, inset)
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      expect(seen[side]).toBeCloseTo(thumb[side])
    }
    expect(radius * pose.scale).toBeCloseTo(9)
    if (alignTop) expect(inset[0]).toBe(0)
  })
})

describe('scaleAround', () => {
  test('keeps the pinched point under the fingers', () => {
    const centre = { x: 500, y: 350 }
    const from = { x: 30, y: -10, scale: 1.4 }
    const start = { x: 640, y: 200 }
    const now = { x: 600, y: 260 }
    const to = scaleAround(centre, from, start, now, 2.6)
    const local = (point: typeof start, pose: Pose) => [
      (point.x - centre.x - pose.x) / pose.scale,
      (point.y - centre.y - pose.y) / pose.scale,
    ]
    expect(local(now, to)[0]).toBeCloseTo(local(start, from)[0])
    expect(local(now, to)[1]).toBeCloseTo(local(start, from)[1])
  })
})

describe('pinch limits', () => {
  test('allows full resolution, and at least 3x', () => {
    expect(maxPinchScale(2400, 400)).toBe(6)
    expect(maxPinchScale(500, 400)).toBe(3)
  })

  test('resists past either limit without a jump at the limit', () => {
    expect(resistScale(2, 3, 0.3)).toBe(2)
    expect(resistScale(3.001, 3, 0.3)).toBeCloseTo(3, 2)
    expect(resistScale(6, 3, 0.3)).toBeLessThan(6)
    expect(resistScale(0.999, 3, 0.3)).toBeCloseTo(1, 2)
    expect(resistScale(0.5, 3, 0.3)).toBeGreaterThan(0.75)
    expect(resistScale(0.5, 3, 0.6)).toBeLessThan(0.7)
  })

  test.each([0.3, 0.8, 1, 2, 4.5])('a pinch starting at %s keeps that size', (scale) => {
    expect(resistScale(unresistScale(scale, 3, 0.3), 3, 0.3)).toBeCloseTo(scale)
  })

  test('zooms in on negative wheel deltas and tames mouse notches', () => {
    expect(wheelZoomFactor(-5, 0)).toBeGreaterThan(1)
    expect(wheelZoomFactor(5, 0)).toBeLessThan(1)
    expect(wheelZoomFactor(120, 0)).toBe(wheelZoomFactor(30, 0))
    expect(wheelZoomFactor(-120, 0)).toBe(wheelZoomFactor(-30, 0))
    expect(wheelZoomFactor(1, 1)).toBe(wheelZoomFactor(16, 0))
  })
})

describe('keepInView', () => {
  const photo = { width: 400, height: 300 }
  const room = { width: 400, height: 800 }
  const zoomed = { x: 200, y: 0, scale: 2 }

  test('stops at the edges of the photo and centres a side with room to spare', () => {
    const far = { x: 900, y: 500, scale: 3 }
    expect(keepInView(far, zoomed, photo, room)).toEqual({ x: 400, y: 50, scale: 3 })
    expect(keepInView({ ...far, x: -900, y: 10 }, zoomed, photo, room).x).toBe(-400)
    expect(keepInView({ x: 60, y: 90, scale: 1 }, zoomed, photo, room)).toEqual(REST)
  })

  test('a photo grabbed off centre gives that up gradually as it shrinks', () => {
    const off = { x: 260, y: 40, scale: 2 }
    const at = (scale: number) => keepInView({ x: 900, y: 900, scale }, off, photo, room)
    expect(at(2)).toEqual(off)
    expect(at(1.5)).toEqual({ x: 130, y: 20, scale: 1.5 })
    expect(at(1)).toEqual(REST)
    expect(at(0.8)).toEqual({ x: 0, y: 0, scale: 0.8 })
    expect(keepInView({ x: 50, y: 0, scale: 1 }, REST, photo, room)).toEqual(REST)
  })
})

describe('pull to dismiss', () => {
  test('shrinks downwards and only gives a little upwards', () => {
    const centre = { x: 200, y: 400 }
    const start = { x: 200, y: 400 }
    const down = pullPose(centre, REST, start, { x: 220, y: 600 }, 800)
    expect(down.scale).toBeLessThan(1)
    expect([down.x, down.y]).toEqual([20, 200])
    expect(pullPose(centre, REST, start, { x: 220, y: 300 }, 800)).toEqual({
      x: 0,
      y: rubberBand(-100, 800),
      scale: 1,
    })
  })

  test('fades the backdrop fully by half the screen and never past it', () => {
    expect([-50, 0, 200, 400, 700].map((dy) => pullProgress(dy, 800))).toEqual([0, 0, 0.5, 1, 1])
  })

  test('closes on distance or a flick, not when the finger turns back', () => {
    expect(shouldDismiss(120, 0)).toBe(true)
    expect(shouldDismiss(40, 0.8)).toBe(true)
    expect(shouldDismiss(40, 0.1)).toBe(false)
    expect(shouldDismiss(15, 2)).toBe(false)
    expect(shouldDismiss(300, -0.4)).toBe(false)
    expect(shouldDismiss(-200, 0)).toBe(false)
  })
})

describe('swiping between photos', () => {
  test('goes on past the halfway point or with a flick', () => {
    expect(swipeStep(-210, -210, 0, 400)).toBe(1)
    expect(swipeStep(-150, -150, 0, 400)).toBe(0)
    expect(swipeStep(-30, -30, -0.5, 400)).toBe(1)
    expect(swipeStep(30, 30, 0.5, 400)).toBe(-1)
  })

  test('stays when the finger turns back, and never skips to the other side', () => {
    expect(swipeStep(-250, -250, 0.6, 400)).toBe(0)
    expect(swipeStep(-100, -100, 2, 400)).toBe(0)
    expect(swipeStep(100, 100, -2, 400)).toBe(0)
  })

  test('a flick during the previous slide goes on to the next photo', () => {
    expect(swipeStep(120, -80, -1.2, 400)).toBe(1)
  })

  test('follows the finger, except past an end', () => {
    const only = { first: true, last: true }
    const middle = { first: false, last: false }
    expect(swipeOffset(20, 100, 400, middle)).toBe(120)
    expect(swipeOffset(0, 100, 400, { first: true, last: false })).toBe(rubberBand(100, 400))
    expect(swipeOffset(0, -100, 400, { first: true, last: false })).toBe(-100)
    expect(swipeOffset(0, 100, 400, { first: false, last: true })).toBe(100)
    expect(swipeOffset(0, -100, 400, only)).toBe(rubberBand(-100, 400))
    expect(swipeOffset(42, 0, 400, only)).toBeCloseTo(42)
  })

  test('the ends give less the further they are pulled, and can be caught again', () => {
    expect(rubberBand(100, 400)).toBeLessThan(55)
    expect(rubberBand(200, 400)).toBeLessThan(2 * rubberBand(100, 400))
    expect(rubberBand(-100, 400)).toBe(-rubberBand(100, 400))
    expect(rubberBand(unrubberBand(42, 400), 400)).toBeCloseTo(42)
    expect(unrubberBand(400, 400)).toBeLessThan(Infinity)
  })
})
