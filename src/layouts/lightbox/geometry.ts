export interface Point {
  x: number
  y: number
}

export interface Pose extends Point {
  scale: number
}

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface Morph {
  pose: Pose
  inset: [top: number, right: number, bottom: number, left: number]
  radius: number
}

export const REST: Pose = { x: 0, y: 0, scale: 1 }

const PULL_SHRINK = 0.35
const PULL_COMMIT = 110
const FLICK_MIN = 24
const FLICK_SPEED = 0.5

export function coverPose(frame: Box, thumb: Box, radius: number, alignTop: boolean): Morph {
  const scale = Math.max(thumb.width / frame.width, thumb.height / frame.height)
  const spareX = frame.width * scale - thumb.width
  const spareY = frame.height * scale - thumb.height
  const cutLeft = spareX / 2
  const cutTop = alignTop ? 0 : spareY / 2
  const left = thumb.left - cutLeft
  const top = thumb.top - cutTop
  return {
    pose: {
      x: left + (frame.width * scale) / 2 - frame.left - frame.width / 2,
      y: top + (frame.height * scale) / 2 - frame.top - frame.height / 2,
      scale,
    },
    inset: [
      cutTop / scale / frame.height,
      (spareX - cutLeft) / scale / frame.width,
      (spareY - cutTop) / scale / frame.height,
      cutLeft / scale / frame.width,
    ],
    radius: radius / scale,
  }
}

export function maxPinchScale(naturalW: number, fitW: number): number {
  return Math.max(3, naturalW / fitW)
}

const RESIST_OVER = 0.35
export const RESIST_CLOSING = 0.6
export const RESIST_UNDER = 0.3

export function resistScale(scale: number, max: number, under: number): number {
  if (scale > max) return max * (scale / max) ** RESIST_OVER
  if (scale < 1) return scale ** under
  return scale
}

export function unresistScale(scale: number, max: number, under: number): number {
  if (scale > max) return max * (scale / max) ** (1 / RESIST_OVER)
  if (scale < 1) return scale ** (1 / under)
  return scale
}

export function scaleAround(centre: Point, from: Pose, start: Point, now: Point, scale: number) {
  const ratio = scale / from.scale
  return {
    x: now.x - centre.x - (start.x - centre.x - from.x) * ratio,
    y: now.y - centre.y - (start.y - centre.y - from.y) * ratio,
    scale,
  }
}

const RUBBER = 0.55
const COAST_MS = 499

export function rubberBand(offset: number, size: number): number {
  const pulled = (Math.abs(offset) * RUBBER) / size
  return Math.sign(offset) * size * (1 - 1 / (pulled + 1))
}

export function unrubberBand(shown: number, size: number): number {
  const part = Math.min(Math.abs(shown) / size, 0.99)
  return (Math.sign(shown) * size * (1 / (1 - part) - 1)) / RUBBER
}

export function swipeOffset(
  from: number,
  dragged: number,
  size: number,
  ends: { first: boolean; last: boolean },
): number {
  const isPast = (x: number) => (x > 0 && ends.first) || (x < 0 && ends.last)
  const x = (isPast(from) ? unrubberBand(from, size) : from) + dragged
  return isPast(x) ? rubberBand(x, size) : x
}

export function swipeStep(x: number, dragged: number, speed: number, stride: number): -1 | 0 | 1 {
  const landing = x + speed * COAST_MS
  if (landing < -stride / 2 && dragged < 0) return 1
  if (landing > stride / 2 && dragged > 0) return -1
  return 0
}

export interface Size {
  width: number
  height: number
}

export function keepInView(pose: Pose, base: Pose, photo: Size, room: Size): Pose {
  const left = base.scale > 1 ? (pose.scale - 1) / (base.scale - 1) : 0
  const share = Math.min(1, Math.max(0, left))
  const hold = (value: number, start: number, length: number, space: number) => {
    const reach = (scale: number) => Math.max(0, (length * scale - space) / 2)
    const extra = Math.max(0, Math.abs(start) - reach(base.scale))
    const limit = reach(pose.scale) + extra * share
    return Math.min(limit, Math.max(-limit, value))
  }
  return {
    x: hold(pose.x, base.x, photo.width, room.width),
    y: hold(pose.y, base.y, photo.height, room.height),
    scale: pose.scale,
  }
}

const FREE_BELOW = 0.85
const EASE_IN_OVER = 0.25

export function easeIntoView(pose: Pose, base: Pose, photo: Size, room: Size): Pose {
  const place = (at: Pose) => {
    const kept = keepInView(at, base, photo, room)
    const free = Math.min(1, Math.max(0, (1 - at.scale) / (1 - FREE_BELOW)))
    return { x: kept.x + (at.x - kept.x) * free, y: kept.y + (at.y - kept.y) * free }
  }
  const [now, start] = [place(pose), place(base)]
  const rest = Math.max(0, 1 - Math.abs(pose.scale / base.scale - 1) / EASE_IN_OVER)
  return {
    x: now.x + (base.x - start.x) * rest,
    y: now.y + (base.y - start.y) * rest,
    scale: pose.scale,
  }
}

export function pullProgress(dy: number, viewportH: number): number {
  return Math.min(1, Math.max(0, dy / (viewportH * 0.5)))
}

export function pullPose(
  centre: Point,
  from: Pose,
  start: Point,
  now: Point,
  viewportH: number,
): Pose {
  const dy = now.y - start.y
  if (dy <= 0) return { x: from.x, y: from.y + rubberBand(dy, viewportH), scale: from.scale }
  const scale = from.scale * (1 - PULL_SHRINK * pullProgress(dy, viewportH))
  return scaleAround(centre, from, start, now, scale)
}

export function shouldDismiss(dy: number, speed: number): boolean {
  if (speed < -0.1) return false
  return dy >= PULL_COMMIT || (dy >= FLICK_MIN && speed >= FLICK_SPEED)
}

export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 0 ? deltaY : deltaY * 16
  return Math.exp(-Math.min(30, Math.max(-30, pixels)) * 0.01)
}
