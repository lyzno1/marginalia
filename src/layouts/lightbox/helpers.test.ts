import { describe, expect, test } from 'vite-plus/test'
import {
  canElementScrollY,
  classifyTouchAxis,
  computeZoomState,
  dampedSwipeOffset,
  dedupeAnnouncement,
  fitFrameWidth,
  isImageReady,
  mediaUrlWidth,
  targetMediaPixels,
} from './helpers'

describe('fitFrameWidth', () => {
  test('matches CSS min(w, photoW, photoMax * w / h)', () => {
    expect(fitFrameWidth(2400, 1600, 960, 700)).toBe(960)
    expect(fitFrameWidth(2400, 3200, 960, 700)).toBe(525)
    expect(fitFrameWidth(400, 300, 960, 700)).toBe(400)
    expect(fitFrameWidth(0, 300, 960, 700)).toBe(0)
  })
})

describe('targetMediaPixels', () => {
  test('scales CSS fit width by clamped DPR', () => {
    expect(targetMediaPixels(358, 3)).toBe(1074)
    expect(targetMediaPixels(358, 2)).toBe(716)
    expect(targetMediaPixels(358, 4)).toBe(1074)
    expect(targetMediaPixels(358, 0.5)).toBe(358)
    expect(targetMediaPixels(358, Number.NaN)).toBe(358)
    expect(targetMediaPixels(358, -2)).toBe(358)
    expect(targetMediaPixels(0, 2)).toBe(0)
  })
})

describe('mediaUrlWidth', () => {
  test('extracts ladder width and falls back to naturalW for full.webp', () => {
    expect(mediaUrlWidth('https://media.yyh.moe/notes/a/w720.webp', 2400)).toBe(720)
    expect(mediaUrlWidth('https://media.yyh.moe/notes/a/w720.webp?v=1', 2400)).toBe(720)
    expect(mediaUrlWidth('https://media.yyh.moe/notes/a/w1080.webp', 2400)).toBe(1080)
    expect(mediaUrlWidth('https://media.yyh.moe/notes/a/full.webp', 2400)).toBe(2400)
  })
})

describe('computeZoomState', () => {
  test('caps standard photos at 2x fit width up to natural width', () => {
    expect(computeZoomState(2400, 1600, 800, 960)).toEqual({
      tall: false,
      zoomWidth: 1600,
      canZoom: true,
    })
    expect(computeZoomState(840, 600, 800, 960)).toEqual({
      tall: false,
      zoomWidth: 840,
      canZoom: false,
    })
  })

  test('fits tall screenshots to available inner width up to maxTallW', () => {
    expect(computeZoomState(1200, 3000, 260, 360, 960)).toEqual({
      tall: true,
      zoomWidth: 360,
      canZoom: true,
    })
    expect(computeZoomState(1200, 3000, 260, 1200, 960)).toEqual({
      tall: true,
      zoomWidth: 960,
      canZoom: true,
    })
    expect(computeZoomState(1200, 3000, 260, 1200, 1080)).toEqual({
      tall: true,
      zoomWidth: 1080,
      canZoom: true,
    })
  })
})

describe('dedupeAnnouncement', () => {
  test('appends NBSP when repeating the same status for VoiceOver', () => {
    expect(dedupeAnnouncement('已放大', '')).toBe('已放大')
    expect(dedupeAnnouncement('已放大', '已放大')).toBe('已放大\u00a0')
    expect(dedupeAnnouncement('已放大', '已放大\u00a0')).toBe('已放大')
    expect(dedupeAnnouncement('', '已放大')).toBe('')
  })
})

describe('touch scroll containment helpers', () => {
  test('classifyTouchAxis waits until threshold then picks dominant axis', () => {
    expect(classifyTouchAxis(3, 5)).toBe('pending')
    expect(classifyTouchAxis(8, 3)).toBe('horizontal')
    expect(classifyTouchAxis(3, 8)).toBe('vertical')
    expect(classifyTouchAxis(-6, 6)).toBe('vertical')
  })

  test('canElementScrollY detects available scroll room in gesture direction', () => {
    expect(canElementScrollY(0, 500, 500, 10)).toBe(false)
    expect(canElementScrollY(0, 1200, 500, 10)).toBe(false)
    expect(canElementScrollY(0, 1200, 500, -10)).toBe(true)
    expect(canElementScrollY(100, 1200, 500, 10)).toBe(true)
    expect(canElementScrollY(700, 1200, 500, -10)).toBe(false)
    expect(canElementScrollY(700, 1200, 500, 10)).toBe(true)
  })

  test('dampedSwipeOffset applies rubber-band damping only at boundaries', () => {
    expect(dampedSwipeOffset(100, false)).toBe(100)
    expect(dampedSwipeOffset(100, true)).toBe(30)
    expect(dampedSwipeOffset(-80, true)).toBe(-24)
  })
})

describe('isImageReady', () => {
  test('requires both complete and positive naturalWidth', () => {
    expect(isImageReady({ complete: true, naturalWidth: 1080 })).toBe(true)
    expect(isImageReady({ complete: true, naturalWidth: 0 })).toBe(false)
    expect(isImageReady({ complete: false, naturalWidth: 1080 })).toBe(false)
    expect(isImageReady(null)).toBe(false)
  })
})
