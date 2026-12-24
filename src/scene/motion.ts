import { useState } from 'react'

/** Animations start paused if the user's system asks for reduced motion. */
export function usePlaying() {
  return useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** 0 before `start`, 1 after `end`, and a soft curve between. */
export function ramp(value: number, start: number, end: number) {
  const t = clamp01((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}

/** Moves towards a target at the same speed on slow and fast screens. */
export const approach = (value: number, target: number, rate: number, delta: number) =>
  value + (target - value) * (1 - Math.exp(-rate * delta))

/** The same "random" numbers on every visit. */
export function seeded(seed: number) {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}
