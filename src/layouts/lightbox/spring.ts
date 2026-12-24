import type { Point, Pose } from './geometry'

export const RETURN: Spring = { duration: 400, bounce: 0.2 }
export const RETURN_SIZE: Spring = { duration: 440, bounce: 0.28 }

export interface Spring {
  duration: number
  bounce: number
}

export interface Timing {
  duration: number
  easing: string
}

const STEP_MS = 1000 / 60
const LONGEST_MS = 1500
const RESTING_PX = 0.4
const FASTEST = 3

export function springOffset(
  distance: number,
  velocity: number,
  { duration, bounce }: Spring,
): (t: number) => number {
  const omega = (2 * Math.PI) / duration
  const zeta = 1 - bounce
  const push = velocity + zeta * omega * distance
  if (zeta === 1) return (t) => (distance + push * t) * Math.exp(-omega * t)
  const wave = omega * Math.sqrt(1 - zeta * zeta)
  return (t) =>
    Math.exp(-zeta * omega * t) *
    (distance * Math.cos(wave * t) + (push / wave) * Math.sin(wave * t))
}

export function springTiming(
  distance: number,
  velocity: number,
  spring: Spring,
): Timing | undefined {
  if (Math.abs(distance) < 1) return undefined
  const most = (FASTEST * 2 * Math.PI * Math.abs(distance)) / spring.duration
  const seeded = Math.min(most, Math.max(-most, velocity))
  const offset = springOffset(distance, seeded, spring)
  const samples: number[] = []
  let settled = 1
  for (let t = 0; t <= LONGEST_MS; t += STEP_MS) {
    const left = offset(t)
    samples.push(1 - left / distance)
    if (Math.abs(left) > RESTING_PX) settled = samples.length
  }
  const stops = samples.slice(0, settled).map((value) => Number(value.toFixed(4)))
  return { duration: settled * STEP_MS, easing: `linear(${[...stops, 1].join(', ')})` }
}

export function releaseTiming(from: Point, speed: Point, spring: Spring): Timing | undefined {
  const distance = Math.hypot(from.x, from.y)
  if (distance < 1) return undefined
  return springTiming(distance, (speed.x * from.x + speed.y * from.y) / distance, spring)
}

export function sizeTiming(from: Pose, width: number, scaleSpeed: number): Timing | undefined {
  const grown = (from.scale - 1) * width
  const distance = Math.hypot(from.x, from.y, grown)
  if (distance < 1) return undefined
  return springTiming(distance, (scaleSpeed * width * grown) / distance, RETURN_SIZE)
}
