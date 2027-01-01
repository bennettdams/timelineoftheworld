import type { Vec } from '../../scene/kit'
import { ramp } from '../../scene/motion'

/** Seconds per step: dig, paint, build, join the ranks, see the whole pit. */
export const DURATIONS = [11, 14, 24, 11, 15]
export const END = DURATIONS.length

export type Place = 'trench' | 'yard' | 'pit'
export const placeAt = (p: number): Place => (p < 2 ? 'trench' : p < 3 ? 'yard' : 'pit')

/** The order in which a figure was made. `at` is a fraction of the third step. */
export const STAGES = [
  { at: 0, title: 'Feet first', text: 'A potter starts with a footboard, two shoes and a pair of thick legs. They have to carry the weight of everything above.' },
  { at: 0.15, title: 'Coil by coil', text: 'Rolls of damp clay are laid on top of each other. The body stays hollow. Finger marks survive on the inside of broken figures.' },
  { at: 0.4, title: 'Robe and armour', text: 'The coils disappear under a smooth layer of clay. Folds, armour plates and cords are shaped on top by hand.' },
  { at: 0.56, title: 'Arms and hands', text: 'Arms are made on their own and attached to the shoulders. The hands are shaped to suit the pose, here around the shaft of a weapon.' },
  { at: 0.72, title: 'A head of its own', text: 'Heads probably began in a mould. Then a potter shaped the eyes, ears, hair and beard by hand. Choose a face for your soldier.' },
  { at: 0.88, title: 'Into the kiln', text: 'The body and the head are fired separately. Soft clay closes any gap at the neck. Then come the lacquer and the paint.' },
]
export const stageAt = (t: number) => STAGES.findLastIndex(({ at }) => t >= at)

/** How far each piece has come: 0 is waiting to one side, 1 is in place. */
export function buildAt(p: number) {
  const t = p < 2 || p >= 3 ? 1 : p - 2
  return {
    legs: ramp(t, 0.01, 0.1),
    coils: Math.min(1, Math.max(0, (t - 0.16) / 0.2)),
    skin: ramp(t, 0.37, 0.47),
    chest: ramp(t, 0.47, 0.545),
    arms: ramp(t, 0.57, 0.64),
    hands: ramp(t, 0.64, 0.7),
    head: ramp(t, 0.74, 0.85),
    fired: ramp(t, 0.9, 0.97),
  }
}

/** How much paint is left, and how far the restoration has come. */
export function coatsAt(p: number) {
  // More than half of the paint has survived under the earth. Four minutes in the air are enough to lose most of it.
  if (p < 1) return { trace: 0.57, lacquer: 0, paint: 0 }
  if (p < 2) {
    const t = p - 1
    return { trace: 0.57 - 0.205 * ramp(t, 0.05, 0.3), lacquer: ramp(t, 0.4, 0.62), paint: ramp(t, 0.64, 0.92) }
  }
  if (p < 3) return { trace: 0, lacquer: 0, paint: 0 }
  return { trace: 0.34, lacquer: 1 - fadeAt(p), paint: 1 - fadeAt(p) }
}
/** In the last step the army loses its colours. */
export const fadeAt = (p: number) => ramp(p, 4.52, 4.74)

export const secondsInAir = (p: number) => {
  const t = (p - 1) / 0.34
  return t <= 0 ? 0 : t < 0.35 ? (t / 0.35) * 15 : Math.min(240, 15 + ((t - 0.35) / 0.65) * 225)
}

type View = { from: Vec; to: Vec }
export const OPENING: View = { from: [1.25, 2.15, 4.15], to: [0, 1.22, -0.1] }
const KEYS: [number, View][] = [
  [0, OPENING],
  [0.95, { from: [1.45, 1.95, 5.5], to: [0.1, 1.08, 0] }],
  [1.3, { from: [0.95, 1.75, 4.6], to: [0.06, 1.17, 0] }],
  [1.99, { from: [1.3, 1.6, 4.9], to: [0.05, 1.08, 0] }],
  [2, { from: [0.35, 2, 6.3], to: [0, 1.02, 0] }],
  [2.68, { from: [0.5, 1.95, 5.9], to: [0, 1.06, 0] }],
  [2.8, { from: [0.3, 1.8, 4.5], to: [0, 1.26, 0] }],
  [2.99, { from: [-0.5, 1.8, 5.8], to: [0, 1.05, 0] }],
  [3, { from: [0.75, 1.62, 3.2], to: [0.1, 1.22, 0] }],
  [3.3, { from: [0.9, 1.9, 4.1], to: [0.15, 1.16, 0] }],
  [3.98, { from: [4.4, 7.2, 14.5], to: [0.5, 0.9, -3.2] }],
  [4.42, { from: [15, 27, 51], to: [0.5, 0, -56] }],
  [5, { from: [19, 29, 54], to: [0.5, 0, -58] }],
]

export function viewAt(p: number): View {
  const i = Math.max(0, KEYS.findLastIndex(([at]) => p >= at))
  const [a, start] = KEYS[i]
  const next = KEYS[i + 1]
  // The set changes between steps two and three and again before step four. Never fly from one to the other.
  if (!next || placeAt(a) !== placeAt(next[0])) return start
  const t = ramp(p, a, next[0])
  const mix = (from: Vec, to: Vec): Vec => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t]
  return { from: mix(start.from, next[1].from), to: mix(start.to, next[1].to) }
}

const close = (from: Vec, to: Vec): View => ({ from, to })
/** Where to look when someone picks a part, and the moment to show if it is not on stage right now. */
export const INSPECT: Record<string, { shows: (p: number) => boolean; at: number; view: View }> = {
  armour: { shows: onStage, at: 0.999, view: close([0.95, 1.5, 3], [0, 1.02, 0]) },
  hair: { shows: onStage, at: 0.999, view: close([-1, 2.05, 2.2], [-0.02, 1.62, 0]) },
  hands: { shows: onStage, at: 0.999, view: close([-1.15, 1.5, 2.4], [-0.15, 1.05, 0.15]) },
  stamp: { shows: p => p >= 1 && p < 2, at: 1.36, view: close([0.85, 0.95, 1.85], [0.12, 0.62, 0.15]) },
  potters: { shows: p => p >= 2 && p < 3, at: 2.5, view: close([0.2, 2.3, 6.6], [-0.35, 0.95, 0]) },
  walls: { shows: p => p >= 3.6 && p < 4.1, at: 3.98, view: close([5.5, 6.2, 10.5], [2, 1.2, -4]) },
  roof: { shows: p => p >= 4.4 && p < 4.55, at: 4.44, view: close([22, 24, -42], [0, 2, -105]) },
  mound: { shows: p => p >= 4.35, at: 4.44, view: close([26, 30, -150], [0, 15, -430]) },
}
function onStage(p: number) {
  return (p >= 1 && p < 2) || (p >= 2.97 && p < 3.4)
}
