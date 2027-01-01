import { Euler, Quaternion, Vector3 } from 'three'
import { carvedHead, drape } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { hand, sculptParts, stance } from '../../scene/sculpt'
import type { SurfaceLook } from '../../scene/Surface'

const cloth = (tint: string): SurfaceLook => ({ tint, tile: 0.23, material: 'linen' })
export const WORK_LOOKS = {
  skin: { tint: '#d99a6c', tile: 1 }, hair: { tint: '#2c2226', tile: 1, material: 'hair' },
  jacket: cloth('#46699f'), trousers: cloth('#4d5570'), cap: cloth('#3c5a8b'),
  tunic: cloth('#c98b3c'), sash: cloth('#a8402f'), leggings: cloth('#8a6f5c'), undyed: cloth('#e3cfa8'),
  shoe: { tint: '#3a2f33', tile: 1, material: 'leather' },
  wood: { tint: '#a06a3e', tile: 1, material: 'oak' }, bristle: { tint: '#e8d3a2', tile: 0.3, material: 'matting' },
  clay: { tint: '#8f5f43', tile: 0.7, material: 'clay' },
} satisfies Record<string, SurfaceLook>
type Name = keyof typeof WORK_LOOKS
type Tools = Kit<Name>

function limb(from: Vec, to: Vec) {
  const axis = new Vector3(...to).sub(new Vector3(...from))
  const length = axis.length()
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), axis.normalize()))
  return { length, turn: [x, y, z] as Vec }
}

type Worker = {
  at: Vec
  yaw: number
  coat: Name
  legs: Name
  belt: Name
  face: 'square' | 'round' | 'long'
  /** How far the knees bend, and how far the back leans forward. */
  bend: number
  lean: number
  gaze: Vec
  /** Elbows and hands, seen from the hips of the upright figure. */
  arms: { elbow: Vec; palm: Vec; open?: boolean; roll?: number }[]
  cap?: boolean
  size?: number
}

/** Someone at work, posed once. The hands are placed first and the arms follow. */
function worker(k: Tools, { at, yaw, coat, legs, belt, face, bend, lean, gaze, arms, cap, size = 0.92 }: Worker, holding?: (hands: Vec[]) => void) {
  k.within({ at, turn: [0, yaw, 0], scale: size }, () => {
    stance(k, legs, 0.16 + bend * 0.3, 0.13, bend)
    for (const side of [-1, 1]) k.shape('shoe', drape([[0, 0.084, 0.15, 0, 0.069], [0.03, 0.094, 0.162, 0, 0.07], [0.07, 0.09, 0.15, 0, 0.066], [0.1, 0.074, 0.09, 0, 0.012]], 4), { at: [side * (0.16 + bend * 0.3), 0, side * 0.13], turn: [0, side * 0.21, 0] })
    const hips = 0.7 - bend
    k.within({ at: [0, hips, 0], turn: [lean, 0, 0] }, () => {
      k.shape(coat, drape([[-0.2, 0.29, 0.24, 0.09, 0, 0.6], [-0.21, 0.305, 0.255, 0.1], [-0.06, 0.262, 0.212, 0.06], [0.08, 0.232, 0.18, 0.02], [0.24, 0.25, 0.184, 0.03], [0.42, 0.284, 0.194, 0.02], [0.54, 0.265, 0.174, 0.01], [0.61, 0.165, 0.118, 0], [0.635, 0.112, 0.098, 0]], 6))
      k.shape(belt, drape([[0.07, 0.238, 0.188, 0], [0.08, 0.246, 0.195, 0], [0.13, 0.246, 0.194, 0], [0.14, 0.238, 0.186, 0]], 6))
      k.ring(coat, 0.112, 0.03, { at: [0, 0.645, 0.012], turn: [Math.PI / 2 + 0.2, 0, 0], segments: 18, shade: 0.9 })
      k.drum('skin', 0.082, 0.1, 0.2, { at: [0, 0.7, 0.016], segments: 14, bevel: 0, shade: 0.92 })
      k.within({ at: [0, 0.878, 0.04], turn: gaze }, () => {
        carvedHead(k, 'skin', 'hair', face, { fringe: false })
        if (cap) {
          k.shape('cap', drape([[0.085, 0.196, 0.222, 0, -0.01], [0.12, 0.206, 0.23, 0, -0.01], [0.2, 0.216, 0.236, 0.02, -0.02], [0.265, 0.17, 0.19, 0.02, -0.03], [0.285, 0.07, 0.08, 0, -0.03]], 5))
          k.ball('cap', 0.15, { at: [0, 0.1, 0.17], scale: [1.05, 0.14, 0.95], turn: [0.16, 0, 0], segments: 14, shade: 0.86 })
        } else {
          k.ball('hair', 0.095, { at: [0, 0.245, -0.06], scale: [1, 1.1, 1], segments: 14 })
          k.ring(belt, 0.074, 0.02, { at: [0, 0.19, -0.05], turn: [Math.PI / 2 - 0.2, 0, 0], segments: 16, shade: 1 })
        }
      })
    })
    const hands: Vec[] = []
    arms.forEach(({ elbow, palm, open = false, roll = 0 }, i) => {
      const side = i * 2 - 1
      const s = new Vector3(side * 0.262, 0.5, 0).applyEuler(new Euler(lean, 0, 0))
      const shoulder: Vec = [s.x, s.y + hips, s.z]
      const upper = limb(shoulder, elbow), lower = limb(elbow, palm)
      const l = upper.length, m = lower.length
      k.shape(coat, drape([[-l - 0.05, 0.05, 0.05, 0], [-l, 0.082, 0.083, 0.03], [-l * 0.7, 0.094, 0.094, 0.05], [-l * 0.3, 0.104, 0.105, 0.03], [0, 0.108, 0.11, 0], [0.055, 0.082, 0.086, 0], [0.085, 0.035, 0.036, 0]]), { at: shoulder, turn: upper.turn })
      k.shape(coat, drape([[-m * 0.5, 0.062, 0.062, 0, 0, 0.5], [-m * 0.51, 0.083, 0.083, 0.03], [-m * 0.36, 0.088, 0.088, 0.04], [0, 0.084, 0.084, 0.02], [0.05, 0.05, 0.05, 0]]), { at: elbow, turn: lower.turn })
      k.shape('skin', drape([[-m + 0.03, 0.045, 0.044, 0], [-m * 0.7, 0.054, 0.053, 0], [-m * 0.42, 0.063, 0.061, 0]]), { at: elbow, turn: lower.turn, shade: 1 })
      k.within({ at: palm, turn: lower.turn }, () => hand(k, 'skin', open, -side, roll))
      hands.push(palm)
    })
    holding?.(hands)
  })
}

export function brush(k: Tools) {
  k.drum('wood', 0.013, 0.017, 0.2, { at: [0, 0.1, 0], segments: 8, bevel: 0.004 })
  k.box('wood', [0.1, 0.045, 0.03], { at: [0, -0.02, 0], bevel: 0.01, shade: 0.8 })
  k.box('bristle', [0.094, 0.09, 0.026], { at: [0, -0.08, 0], bevel: 0.008 })
}
/** Follows the pointer over the earth. */
export const looseBrush = cachedModel(() => build(WORK_LOOKS, brush))

/** Spring 1974. She crouches on the bank of earth that is still standing beside the soldier. */
export const excavator = cachedModel(() => sculptParts(build(WORK_LOOKS, k => {
  worker(k, {
    at: [-1.13, 1.02, 0.94], yaw: 2.23, coat: 'jacket', legs: 'trousers', belt: 'jacket', face: 'round',
    bend: 0.33, lean: 0.42, gaze: [0.02, 0.1, 0], cap: true, size: 0.9,
    arms: [
      { elbow: [-0.42, 0.5, 0.31], palm: [-0.27, 0.36, 0.5], open: true, roll: 1.2 },
      { elbow: [0.36, 0.62, 0.42], palm: [0.17, 0.66, 0.72], roll: 0.3 },
    ],
  }, ([, right]) => k.within({ at: [right[0], right[1] + 0.02, right[2] + 0.02], turn: [1.9, 0, 0.2] }, () => brush(k)))
})))

/** Two potters. One smooths the figure, the other rolls the next coil. */
export const potters = cachedModel(() => sculptParts(build(WORK_LOOKS, k => {
  worker(k, {
    at: [1.12, 0, 0.36], yaw: -1.88, coat: 'tunic', legs: 'leggings', belt: 'sash', face: 'long',
    bend: 0.03, lean: 0.1, gaze: [0.04, 0.06, 0],
    arms: [
      { elbow: [-0.44, 0.96, 0.26], palm: [-0.2, 1.13, 0.56], open: true, roll: 1.4 },
      { elbow: [0.42, 0.9, 0.22], palm: [0.19, 0.93, 0.55], roll: 0.2 },
    ],
  }, ([, right]) => k.box('wood', [0.04, 0.26, 0.075], { at: [right[0], right[1] + 0.06, right[2] + 0.03], turn: [0.35, 0, 0.1], bevel: 0.012 }))
  worker(k, {
    at: [-2.35, 0, -0.62], yaw: 0.42, coat: 'undyed', legs: 'leggings', belt: 'sash', face: 'square',
    bend: 0.06, lean: 0.52, gaze: [0.12, 0.1, 0],
    arms: [
      { elbow: [-0.41, 0.86, 0.42], palm: [-0.22, 0.78, 0.75], open: true, roll: 0.2 },
      { elbow: [0.41, 0.86, 0.42], palm: [0.22, 0.78, 0.75], open: true, roll: -0.2 },
    ],
  })
})))
