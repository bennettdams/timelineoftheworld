import type { Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { clamp01, ramp } from '../../scene/motion'
import type { Pose } from './Person'
import { tailor, type Dress } from './figure'
import { active, barEnd, BED, carriedAt, CASE, castingAt, FETCH, FORME, ladleAt, mix, mixVec, MOULD, onFrame, pressAt, secondsAt, SHEET, TURNS } from './story'

export const GUTENBERG: Dress = {
  cloth: '#992939', trim: '#563734', skin: '#dda176', hair: '#6b4a39', hat: '#682033', head: 'long', wears: 'brim', gown: true, beard: true, size: [1.3, 1.36, 1.3],
}
export const COMPOSITOR: Dress = {
  cloth: '#567a96', trim: '#f4e3c4', skin: '#e2ab84', hair: '#b98246', hat: '#34546d', hose: '#6d4a3c', head: 'high', wears: 'hood', size: [1.24, 1.27, 1.24],
}
export const INKER: Dress = {
  cloth: '#35675b', trim: '#f4e3c4', skin: '#d59a6d', hair: '#4a3328', hat: '#f6e8ca', apron: '#e3bd84', sleeve: '#f4e6cb', hose: '#5e4b62', head: 'round', wears: 'coif', size: [1.38, 1.2, 1.36], bare: true,
}
export const PULLER: Dress = {
  cloth: '#cf812b', trim: '#f4e3c4', skin: '#c98d62', hair: '#3d2b26', hat: '#903936', apron: '#794330', sleeve: '#f4e6cb', hose: '#4c5a78', head: 'square', wears: 'cap', size: [1.32, 1.32, 1.32], bare: true,
}

export const wardrobe = cachedModel(() => ({
  gutenberg: tailor(GUTENBERG),
  compositor: tailor(COMPOSITOR),
  inker: tailor(INKER),
  puller: tailor(PULLER),
}))

const LEFT = -Math.PI / 2
const RIGHT = Math.PI / 2
/** Breathing and small shifts of weight, tied to the story so that they pause with it. */
const sway = (p: number, speed: number, amount: number, offset = 0) => Math.sin(secondsAt(p) * speed + offset) * amount

export function gutenbergAt(p: number): Pose {
  const casting = ramp(p, 0.26, 0.36) - ramp(p, 1, 1.1)
  const { scoop, show, carry } = castingAt(p)
  const { grip } = ladleAt(p)
  // Between castings he watches the press.
  return {
    x: mix(4.29, 4.48 + 0.21 * (1 - carry), casting),
    z: -0.02,
    yaw: mix(-0.63, 0.12 - 0.47 * carry, casting),
    lean: mix(0, 0.16 + scoop * 0.05, casting) + sway(p, 1.3, 0.012),
    look: mix(-0.35, 0.1 + 0.48 * scoop, casting),
    nod: mix(0.1, 0.26 - 0.18 * show, casting),
    hands: [
      mixVec([4.05, 1.12, 0.52], mixVec([MOULD[0] - 0.24, MOULD[1] + 0.16, MOULD[2] - 0.05], [MOULD[0] - 0.17, MOULD[1] + 0.68, MOULD[2] + 0.1], show), casting),
      mixVec([4.45, 1.19 + sway(p, 1.3, 0.02), 0.58], grip, casting),
    ],
  }
}

export function compositorAt(p: number): Pose {
  // One letter after another: reach into a compartment, put it in the stick.
  const beat = secondsAt(p) * 0.5 + clamp01(p - 1) * 6
  const reach = 0.5 - 0.5 * Math.cos(beat * Math.PI * 2)
  const pick = Math.floor(beat)
  const box: Vec = [CASE[0] + 0.5 + 0.34 * Math.sin(pick * 2.4), CASE[1] + 0.02 - 0.18 * Math.sin(pick * 2.4), CASE[2] - 0.25 + 0.37 * Math.sin(pick * 4.1)]
  const stick: Vec = [-3.93, 1.32, 0.21]
  return {
    x: -3.32,
    z: -0.2,
    yaw: LEFT + 0.17,
    lean: 0.1 + 0.1 * reach,
    look: 0.16 * Math.sin(pick * 4.1),
    nod: 0.22,
    hands: [mixVec([stick[0], stick[1] + 0.14, stick[2] - 0.18], box, reach), stick],
  }
}

/** Two balls that take turns on the type. */
export function inkerAt(p: number): Pose {
  const turn = active(p, 'ink')
  if (turn) {
    const [from, to] = turn.ink
    const t = (p - from) / (to - from)
    const work = ramp(t, 0.06, 0.18) - ramp(t, 0.88, 1)
    const beats = turn === TURNS[0] ? 9 : 4
    const across = clamp01((t - 0.15) / 0.72)
    const dab = (i: number): Vec => {
      const lift = Math.abs(Math.sin((across * beats + i / 2) * Math.PI))
      const x = (i ? 0.11 : -0.24) + 0.16 * Math.sin(across * 9 + i)
      const z = BED.outside + (across - 0.5) * (FORME.length - 0.28) * (turn === TURNS[0] ? 1 : 0.7) + (i ? -0.14 : 0.14)
      // The ball hangs a third of a unit below the hand.
      return mixVec([-1.46, 1.46, i ? 1.54 : 2.26], [x, BED.hingeY + 0.405 + lift * 0.176, z], work)
    }
    return { x: mix(-2.05, -1.365, work), z: 1.95 + (across - 0.5) * 0.69 * work, yaw: RIGHT, lean: mix(0.1, 0.336, work), nod: 0.21, hands: [dab(0), dab(1)] }
  }
  // Waiting, or taking up ink from the slab
  const soon = TURNS.some(({ ink }) => p > ink[0] - 0.14 && p <= ink[0]) && p < 3
  if (soon) {
    const roll = secondsAt(p) * 5
    return {
      x: -2.12, z: 2.02, yaw: -0.5, lean: 0.24, nod: 0.18,
      hands: [[-2.75 + Math.sin(roll) * 0.06, 1.38 + Math.abs(Math.sin(roll)) * 0.06, 2.95], [-2.5 + Math.cos(roll) * 0.06, 1.38 + Math.abs(Math.cos(roll)) * 0.06, 2.78]],
    }
  }
  const breathe = sway(p, 1.6, 0.02)
  return {
    x: -2.02, z: 1.87, yaw: 1.22, lean: 0.115, look: 0.19, nod: 0.18,
    hands: [[-1.46, 1.36 + breathe, 2.39], [-1.24, 1.49 + breathe, 1.73]],
  }
}

export function pullerAt(p: number): Pose {
  const press = pressAt(p)
  const handling = SHEET.length / 2
  const edge = SHEET.width / 2
  /** Both hands on the side of the sheet nearest to him. */
  const onSheet = (up = 0): [Vec, Vec] => {
    const a = onFrame(p, edge - 0.06, handling + 0.4, -0.05)
    const b = onFrame(p, edge - 0.06, handling - 0.4, -0.05)
    return [[b[0], b[1] + up, b[2]], [a[0], a[1] + up, a[2]]]
  }
  const place = active(p, 'place')
  if (place) {
    const [x, y, z] = carriedAt(p, ramp(p, ...place.place))
    const away = Math.hypot(x - FETCH.x, z - FETCH.z)
    const [dx, dz] = [(x - FETCH.x) / away, (z - FETCH.z) / away]
    // One hand on either side of the edge that is closest to him
    const hand = (side: number): Vec => [x - dx * 0.6 - side * dz * 0.36, y + 0.03, z - dz * 0.6 + side * dx * 0.36]
    return { ...FETCH, yaw: Math.atan2(dx, dz), lean: 0.26, nod: 0.16, hands: [hand(-1), hand(1)] }
  }
  if (p > 0.03 && p < 0.12) return { x: 1.72, z: 3.35, yaw: LEFT, lean: 0.3 - 2 * (p - 0.03), nod: 0.1, hands: onSheet(ramp(p, 0.05, 0.13) * 0.8) }

  const lift = active(p, 'lift')
  if (lift) {
    const t = (p - lift.lift[0]) / (lift.lift[1] - lift.lift[0])
    if (t < 0.4) return { x: 1.72, z: 3.35, yaw: LEFT, lean: 0.32 - t, nod: 0.14 - t * 0.8, hands: onSheet(ramp(t, 0.05, 0.4) * 0.75) }
  }

  if (active(p, 'fold') || active(p, 'open')) {
    const corner = onFrame(p, edge + 0.08, SHEET.length + 0.1)
    return { x: 1.68, z: Math.min(3.66, Math.max(1.34, corner[2] - 0.17)), yaw: LEFT, lean: 0.12, nod: 0.05, hands: [[1.06, 1.19, Math.min(3.36, Math.max(1.15, corner[2] - 0.65))], corner] }
  }
  if (active(p, 'into') || active(p, 'out')) {
    return { x: 1.72, z: press.bedZ + 0.95, yaw: -2.1, lean: 0.24, nod: 0.12, hands: [[0.98, 1.04, press.bedZ + 0.35], [0.98, 1.04, press.bedZ + 0.74]] }
  }

  // From the moment the bed is in until it can come out again, his hands stay on the bar.
  const turn = TURNS.find(({ into, out }) => p >= into[1] && p <= out[0])
  if (turn) {
    const { pull } = press
    return {
      x: mix(1.72, 2.36, pull), z: mix(1.72, 1.36, pull), yaw: mix(-1.5, -2.29, pull), lean: mix(0.3, -0.3, pull), nod: 0.02,
      hands: [barEnd(p, 1.48), barEnd(p)],
    }
  }
  const breathe = sway(p, 1.4, 0.015, 1)
  // Waiting beside the paper
  return {
    x: 1.64, z: 2.87, yaw: -1.43, lean: 0.22, look: 0.09, nod: 0.22,
    hands: [[0.93, 1.125 + breathe, 2.52], [0.87, 1.13 + breathe, 3.24]],
  }
}
