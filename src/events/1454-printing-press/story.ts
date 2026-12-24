import type { Vec } from '../../scene/kit'
import { ramp } from '../../scene/motion'

/** How long each step takes. The position in the story runs from 0 to 6, one unit per step. */
export const STEP_SECONDS = [13, 9, 7, 9, 8, 18]
export const END = STEP_SECONDS.length

/** Seconds since the start, for small repeated movements that should stop when the story does. */
export function secondsAt(p: number) {
  const step = Math.min(END - 1, Math.floor(p))
  return STEP_SECONDS.slice(0, step).reduce((sum, seconds) => sum + seconds, 0) + (p - step) * STEP_SECONDS[step]
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const mixVec = (a: Vec, b: Vec, t: number): Vec => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

// The workshop, in scene units. Everything that moves shares these places.
export const ROOM = { left: -6.4, right: 6.7, back: -3, front: 5, height: 4.9 }
export const FORME = { width: 1.36, length: 1.24 }
export const SHEET = { width: 1.56, length: 1.48 }
/** The bed runs from under the platen towards the viewer. `hinge` is where the frame turns, relative to the bed. */
export const BED = { inside: 0, outside: 1.95, hinge: 0.84, hingeY: 1.17, floor: 0.97 }
const OPEN = (190 * Math.PI) / 180
export const BAR = { y: 1.74, length: 1.9, rest: 0.42, pulled: 1.2 }
export const PLATEN_DROP = 0.13
export const LINE = { y: 4.36, z: -2.3, scale: 0.66 }
export const PILE: Vec = [3.15, 1.04, 2.5]
export const CASE: Vec = [-4.75, 1.42, -0.15]
export const POT: Vec = [5.42, 1.2, 0.42]
export const MOULD: Vec = [4.35, 1.03, 0.8]

type Span = [from: number, to: number]
type Turn = Record<'place' | 'ink' | 'fold' | 'into' | 'pull' | 'release' | 'out' | 'open' | 'lift', Span>

/** One quick impression in the last step, starting at `from`. */
const quick = (from: number, length: number): Turn => {
  const span = (a: number, b: number): Span => [from + a * length, from + b * length]
  return {
    place: span(0, 0.16), ink: span(0.02, 0.25), fold: span(0.27, 0.37), into: span(0.37, 0.46), pull: span(0.48, 0.57),
    release: span(0.6, 0.66), out: span(0.66, 0.75), open: span(0.75, 0.85), lift: span(0.85, 1),
  }
}

/** Every sheet that goes through the press during the story. */
export const TURNS: Turn[] = [
  // Slow enough to follow. It takes up steps three, four and five.
  {
    ink: [2.1, 2.88], place: [3.02, 3.17], fold: [3.21, 3.36], into: [3.38, 3.52], pull: [3.56, 3.72],
    release: [3.82, 3.93], out: [4.04, 4.2], open: [4.23, 4.46], lift: [4.64, 4.95],
  },
  ...[0, 1, 2, 3].map((i) => quick(5.03 + i * 0.2, 0.2)),
]

const during = (p: number, name: keyof Turn) => TURNS.reduce((sum, turn) => sum + ramp(p, ...turn[name]), 0)
export const active = (p: number, name: keyof Turn) => TURNS.find((turn) => p > turn[name][0] && p < turn[name][1])

/** How the press stands at any point in the story. */
export function pressAt(p: number) {
  const fold = during(p, 'fold') - during(p, 'open')
  const slide = during(p, 'into') - during(p, 'out')
  const pull = during(p, 'pull') - during(p, 'release')
  return {
    pull,
    bedZ: mix(BED.outside, BED.inside, slide),
    /** Angle of the hinged frame. 0 lies on the type. */
    frame: mix(OPEN, 0, fold),
    bar: mix(BAR.rest, BAR.pulled, pull),
  }
}

/** A point on the hinged frame in the world, `along` from the hinge to its far end. */
export function onFrame(p: number, x: number, along: number, off = 0): Vec {
  const { bedZ, frame } = pressAt(p)
  return [
    x,
    BED.hingeY + off * Math.cos(frame) + along * Math.sin(frame),
    bedZ + BED.hinge + off * Math.sin(frame) - along * Math.cos(frame),
  ]
}

export const barEnd = (p: number, along = BAR.length - 0.12): Vec => {
  const { bar, pull } = pressAt(p)
  return [Math.sin(bar) * along, BAR.y - pull * PLATEN_DROP, Math.cos(bar) * along]
}

/** Where the pressman stands to fetch paper. He turns on this spot and swings the sheet around in front of him. */
export const FETCH = { x: 1.88, z: 2.8 }
export function carriedAt(p: number, t: number): Vec {
  const end = onFrame(p, 0, SHEET.length / 2 + 0.08, -0.004)
  const swing = Math.sin(t * Math.PI)
  const [x, y, z] = mixVec(PILE, end, t)
  return [x, y + 0.32 * swing, z + 1.05 * swing]
}

export type SheetPlan = { slot: number; place?: Span; printed: number; lift: Span }
/** The first sheet already lies printed on the frame when the scene opens. */
export const SHEETS: SheetPlan[] = [
  { slot: -1.8, printed: -1, lift: [0.05, 0.22] },
  ...TURNS.map((turn, i) => ({ slot: -0.6 + i * 1.2, place: turn.place, printed: turn.pull[1], lift: turn.lift })),
]

/** 1 when letter `i` of `count` stands in the page, 0 when it lies in the case. */
export function letterAt(p: number, i: number, count: number) {
  const wave = (from: number, to: number, order: number) => {
    const flight = (to - from) * 0.24
    const start = mix(from, to - flight, count > 1 ? order / (count - 1) : 0)
    return ramp(p, start, start + flight)
  }
  // The last page is taken apart, a new one is set, and that one is taken apart as well.
  return 1 - wave(0.1, 0.3, count - 1 - i) + wave(1.06, 1.9, i) - wave(5.86, 5.98, count - 1 - i)
}

/** Fresh type is bright. The first dabs turn it black. */
export const inkAt = (p: number) => 1 - ramp(p, 0.4, 0.6) + ramp(p, 2.12, 2.7)

/** Molten metal is scooped, poured and turned into a letter. */
export function castingAt(p: number) {
  const scoop = ramp(p, 0.36, 0.42) - ramp(p, 0.42, 0.47)
  const carry = ramp(p, 0.46, 0.55) - ramp(p, 0.68, 0.75)
  const pour = ramp(p, 0.55, 0.59) - ramp(p, 0.66, 0.69)
  const open = ramp(p, 0.76, 0.82) - ramp(p, 1.04, 1.1)
  const show = ramp(p, 0.81, 0.9) - ramp(p, 0.98, 1.04)
  return { scoop, carry, pour, open, show, full: p > 0.42 && p < 0.67 }
}

export function ladleAt(p: number) {
  const { scoop, carry, pour } = castingAt(p)
  const at = mixVec([POT[0], POT[1] + 0.2, POT[2]], [MOULD[0] + 0.1, MOULD[1] + 0.5, MOULD[2]], carry)
  const bowl: Vec = [at[0], at[1] - 0.16 * scoop + 0.02 * Math.sin(Math.PI * carry), at[2]]
  // Swing the handle towards the bench before tipping the bowl. Apply the same
  // Y then Z rotation to the grip so the hand stays on the wooden handle.
  const yaw = 2 * Math.atan2(0.28, 0.42) * (1 - carry)
  const tilt = pour * 0.75
  const x = 0.28 * Math.cos(yaw) - 0.42 * Math.sin(yaw)
  const grip: Vec = [
    bowl[0] + x * Math.cos(tilt) - 0.08 * Math.sin(tilt),
    bowl[1] + x * Math.sin(tilt) + 0.08 * Math.cos(tilt),
    bowl[2] - 0.28 * Math.sin(yaw) - 0.42 * Math.cos(yaw),
  ]
  return { bowl, yaw, tilt, grip }
}

/** The copies counted in the last step. The real run took years, so the number runs ahead of the press. */
export const copiesAt = (p: number) => Math.round(1 + 179 * ramp(p, 5.1, 5.84) ** 1.6)

type View = { at: number; from: Vec; to: Vec }
const WIDE = { from: [-2.7, 5.85, 12.95] as Vec, to: [0.06, 1.74, 0.84] as Vec }
const VIEWS: View[] = [
  { at: 0, ...WIDE },
  { at: 0.12, ...WIDE },
  { at: 0.36, from: [3.18, 3.41, 5.82], to: [4.49, 1.48, 0.53] },
  { at: 0.98, from: [3.18, 3.41, 5.82], to: [4.49, 1.48, 0.53] },
  { at: 1.16, from: [0.24, 5.08, 8.95], to: [-1.98, 1.49, 1.22] },
  { at: 1.75, from: [0.24, 5.08, 8.95], to: [-1.98, 1.49, 1.22] },
  { at: 1.95, from: [1.46, 5.21, 6.71], to: [-0.27, 1.19, 2.1] },
  { at: 2.9, from: [1.78, 4.99, 6.79], to: [-0.25, 1.26, 1.9] },
  { at: 3.15, from: [1.26, 4.6, 9.88], to: [0.35, 1.6, 1.2] },
  { at: 3.98, from: [-0.5, 3.43, 9.13], to: [0.35, 1.6, 1.1] },
  { at: 4.3, from: [0.26, 5.94, 7.33], to: [0.04, 1.08, 2.99] },
  { at: 4.64, from: [0.26, 5.94, 7.33], to: [0.04, 1.08, 2.99] },
  { at: 5.05, ...WIDE },
  { at: 6.01, ...WIDE },
]
export const OPENING = WIDE

export function viewAt(p: number): { from: Vec; to: Vec } {
  const next = VIEWS.findIndex((view) => view.at > p)
  const a = VIEWS[next - 1]
  const b = VIEWS[next]
  const t = ramp(p, a.at, b.at)
  return { from: mixVec(a.from, b.from, t), to: mixVec(a.to, b.to, t) }
}
