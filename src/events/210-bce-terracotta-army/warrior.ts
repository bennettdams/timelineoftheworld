import { BufferAttribute, Euler, Quaternion, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { carve, carvedHead, drape } from '../../scene/character'
import { build, Kit, type Parts, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { hand, sculptParts } from '../../scene/sculpt'
import type { SurfaceLook } from '../../scene/Surface'

// An armoured infantryman, standing on his footboard and facing +z. Every piece is modelled where it
// ends up, so the paint can climb the finished figure in one sweep.
export const HEAD: Vec = [0, 1.6, 0.03]
/** The right hand is closed around a shaft that has rotted away. */
export const GRIP: Vec = [-0.375, 1.05, 0.33]
export const HEIGHT = 2.05

export const ROBES = {
  green: { robe: '#3f9468', trim: '#8a55a6', hose: '#3d66b0' },
  purple: { robe: '#8452a4', trim: '#d5483a', hose: '#3f9468' },
  red: { robe: '#c4402f', trim: '#4a9a72', hose: '#3d66b0' },
  blue: { robe: '#3f6cb8', trim: '#d5483a', hose: '#8452a4' },
} as const
export type Robe = keyof typeof ROBES

// The order matters: a crowd looks its colours up by number.
export const ZONES = ['robe', 'trim', 'hose', 'armour', 'skin', 'hair', 'cord', 'shoe', 'board'] as const
type Name = (typeof ZONES)[number]
type Tools = Kit<Name>

export function paints(robe: Robe): Record<Name, SurfaceLook> {
  const cloth = (tint: string): SurfaceLook => ({ tint, tile: 0.24, material: 'linen' })
  const clay = (tint: string): SurfaceLook => ({ tint, tile: 0.7, material: 'clay' })
  return {
    robe: cloth(ROBES[robe].robe), trim: cloth(ROBES[robe].trim), hose: cloth(ROBES[robe].hose),
    armour: clay('#5a3b32'), skin: clay('#eab091'), hair: clay('#33272b'),
    cord: clay('#d8492f'), shoe: clay('#3b3034'), board: clay('#a58264'),
  }
}
const looks = paints('green')

/** Orient a hanging limb between two points. */
function limb(from: Vec, to: Vec) {
  const axis = new Vector3(...to).sub(new Vector3(...from))
  const length = axis.length()
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), axis.normalize()))
  return { length, turn: [x, y, z] as Vec }
}

function legs(k: Tools, fine: boolean) {
  k.box('board', [0.66, 0.07, 0.6], { at: [0, 0.035, 0.03], bevel: fine ? 0.018 : 0, shade: 0.95 })
  for (const side of [-1, 1]) {
    const x = side * 0.135
    // Square-toed shoes, turned up a little at the tip
    k.shape('shoe', drape([[0, 0.072, 0.15, 0, 0.055], [0.05, 0.08, 0.158, 0, 0.057], [0.085, 0.072, 0.125, 0, 0.03], [0.12, 0.058, 0.066, 0, -0.01]], 4), { at: [x, 0.07, 0], turn: [0, side * 0.16, 0], shade: 1 })
    k.shape('trim', drape([[0.15, 0.064, 0.068, 0], [0.22, 0.068, 0.072, 0], [0.31, 0.088, 0.093, 0, -0.01], [0.41, 0.084, 0.088, 0]], 4), { at: [x, 0, 0], shade: 0.98 })
    if (fine) {
      for (let i = 0; i < 4; i++) k.ring('trim', 0.074 + i * 0.006, 0.0075, { at: [x, 0.19 + i * 0.05, -0.003], turn: [Math.PI / 2 - 0.12, 0.12 * side, 0], segments: 18, shade: 0.82 })
    }
    k.shape('hose', drape([[0.365, 0.1, 0.105, 0.04, 0, 0.55], [0.36, 0.136, 0.14, 0.05], [0.4, 0.143, 0.147, 0.05], [0.53, 0.132, 0.138, 0.035], [0.7, 0.12, 0.13, 0]], fine ? 6 : 4), { at: [x, 0, 0] })
  }
}

const SKIRT: [number, number, number, number, number?, number?][] = [
  [0.485, 0.28, 0.22, 0.05, 0, 0.45], [0.475, 0.345, 0.285, 0.1, 0, 0.92], [0.5, 0.35, 0.29, 0.1],
  [0.6, 0.322, 0.266, 0.082], [0.75, 0.275, 0.224, 0.04], [0.9, 0.246, 0.196, 0],
]

/** The mark 宮, pressed into the hem before firing. The paint was going to cover it. */
function stamp(k: Tools) {
  const stroke = (x: number, y: number, w: number, h: number) =>
    k.box('robe', [w, h, 0.006], { at: [x, y, 0.004], bevel: 0, shade: 0.34 })
  k.within({ at: [0.17, 0.585, 0.252], turn: [-0.2, 0.52, 0] }, () => {
    k.box('robe', [0.115, 0.135, 0.008], { bevel: 0.003, shade: 0.8 })
    stroke(0, 0.054, 0.008, 0.014)
    stroke(0, 0.042, 0.084, 0.007)
    for (const side of [-1, 1]) stroke(side * 0.04, 0.033, 0.007, 0.022)
    for (const [y, w] of [[0.011, 0.044], [-0.034, 0.06]]) {
      for (const side of [-1, 1]) {
        stroke(side * w / 2, y, 0.007, 0.033)
        stroke(0, y + side * 0.014, w, 0.007)
      }
    }
  })
}

function body(k: Tools, fine: boolean, armoured: boolean) {
  k.shape('robe', drape(SKIRT, 7))
  k.shape('trim', carveBand(0.486, 0.53))
  k.shape('robe', drape([[0.84, 0.25, 0.2, 0], [1, 0.258, 0.198, 0.012], [1.14, 0.284, 0.204, 0.016], [1.25, 0.276, 0.19, 0.012], [1.33, 0.19, 0.145, 0], [1.375, 0.12, 0.112, 0]], 6))
  // The opening for the head. The rim casts a real shadow into the hollow body.
  k.drum('robe', 0.1, 0.1, 0.012, { at: [0, 1.382, 0.012], bevel: 0, segments: 18, shade: 0.14 })
  k.ring('trim', 0.13, 0.043, { at: [0, 1.375, 0.012], turn: [Math.PI / 2 + 0.17, 0, 0], scale: [1.1, 1, 1], segments: fine ? 28 : 12, shade: 1 })
  k.ring('robe', 0.108, 0.032, { at: [0, 1.425, 0.014], turn: [Math.PI / 2 + 0.12, 0, 0], segments: fine ? 28 : 12, shade: 0.94 })
  if (fine) stamp(k)
  if (armoured) return
  // A robe crosses over at the chest and is held by a belt.
  k.box('trim', [0.05, 0.36, 0.022], { at: [0.03, 1.19, 0.202], turn: [-0.06, 0, -0.5], bevel: 0.008 })
  k.shape('cord', drape([[0.89, 0.262, 0.21, 0], [0.9, 0.268, 0.217, 0], [0.94, 0.268, 0.217, 0], [0.95, 0.262, 0.21, 0]], 6))
}

function carveBand(low: number, high: number) {
  const at = (y: number, extra: number): [number, number, number, number] => {
    const t = (y - 0.5) / 0.1
    return [y, 0.35 - 0.028 * t + extra, 0.29 - 0.024 * t + extra, 0.1 - 0.018 * t]
  }
  return drape([at(low, 0.005), at(high, 0.005)], 7)
}

// Half-width and half-depth of the armour at each height
const SHELL = [[0.695, 0.292, 0.24], [0.8, 0.284, 0.23], [0.89, 0.277, 0.222], [1, 0.284, 0.219], [1.12, 0.303, 0.222], [1.22, 0.306, 0.211], [1.3, 0.26, 0.17]]
function girth(y: number) {
  const i = Math.max(0, Math.min(SHELL.length - 2, SHELL.findIndex(([h]) => h > y) - 1))
  const [a, w0, d0] = SHELL[i], [b, w1, d1] = SHELL[i + 1]
  const t = (y - a) / (b - a)
  return [w0 + (w1 - w0) * t, d0 + (d1 - d0) * t]
}

/** Rows of small plates. On the chest the upper plates lie over the lower ones, on the belly it is the
 * other way round, which lets the wearer bend. */
function armour(k: Tools, fine: boolean, front: boolean) {
  const from = front ? -Math.PI / 2 : Math.PI / 2
  const half = (y: number, extra: number): Vec[] => {
    const [w, d] = girth(y)
    const edge = Array.from({ length: 13 }, (_, i): Vec => {
      const a = from + i * Math.PI / 12
      return [(w + extra) * Math.sin(a), y, (d + extra) * Math.cos(a)]
    })
    const inside = edge.toReversed().map(([x, h, z]): Vec => [x * 0.9, h, z * 0.9])
    return [...edge, ...inside]
  }
  k.shape('armour', carve([half(0.7, 0), half(0.8, 0), half(0.89, 0), half(1, 0), half(1.12, 0), half(1.22, 0), half(1.295, 0)]), { shade: 0.62 })
  const columns = fine ? 7 : 5
  const rows = fine ? 8 : 6
  const tall = 0.58 / rows
  for (let row = 0; row < rows; row++) {
    const y = 0.735 + row * tall
    const [w, d] = girth(y)
    const chest = y > 0.96
    for (let i = 0; i < columns; i++) {
      const a = from + (i + 0.5) * Math.PI / columns
      const x = w * Math.sin(a), z = d * Math.cos(a)
      const yaw = Math.atan2(Math.sin(a) / w, Math.cos(a) / d)
      const wide = Math.hypot(w * Math.cos(a), d * Math.sin(a)) * Math.PI / columns
      k.within({ at: [x, y, z], turn: [0, yaw, 0] }, () => {
        k.box('armour', [wide * 0.96, tall * 1.12, 0.024], { at: [0, 0, 0.012], turn: [chest ? -0.13 : 0.13, 0, 0], bevel: fine ? 0.009 : 0 })
        if (fine) {
          for (const side of [-1, 1]) k.box('cord', [0.011, 0.026, 0.01], { at: [side * wide * 0.27, chest ? -0.019 : 0.019, 0.029], turn: [chest ? -0.13 : 0.13, 0, 0], bevel: 0.003, shade: 1 })
        }
      })
    }
  }
}

const SHOULDERS: Vec[] = [[-0.283, 1.235, 0], [0.283, 1.235, 0]]
const ELBOWS: Vec[] = [[-0.42, 0.975, 0.035], [0.425, 0.965, -0.012]]
const WRISTS: Vec[] = [GRIP, [0.392, 0.74, 0.125]]

function arm(k: Tools, fine: boolean, armoured: boolean, i: number) {
  const side = i * 2 - 1
  const folds = fine ? 6 : 4
  const upper = limb(SHOULDERS[i], ELBOWS[i]), lower = limb(ELBOWS[i], WRISTS[i])
  const l = upper.length, m = lower.length
  k.shape('robe', drape([[-l - 0.05, 0.05, 0.05, 0], [-l, 0.09, 0.09, 0.03], [-l * 0.76, 0.104, 0.104, 0.05], [-l * 0.62, 0.097, 0.097, 0.03, 0, 0.8], [-l * 0.3, 0.114, 0.116, 0.04], [0, 0.116, 0.12, 0.01], [0.055, 0.09, 0.094, 0], [0.09, 0.038, 0.04, 0]], folds), { at: SHOULDERS[i], turn: upper.turn })
  k.shape('robe', drape([[-m * 0.72, 0.072, 0.072, 0.03], [-m * 0.6, 0.089, 0.089, 0.05], [-m * 0.36, 0.09, 0.09, 0.04, 0, 0.82], [-m * 0.14, 0.1, 0.1, 0.05], [0, 0.092, 0.092, 0.02], [0.05, 0.062, 0.062, 0]], folds), { at: ELBOWS[i], turn: lower.turn })
  k.shape('trim', drape([[-m * 0.78, 0.06, 0.06, 0, 0, 0.5], [-m * 0.79, 0.086, 0.086, 0.02], [-m * 0.62, 0.095, 0.095, 0.03], [-m * 0.6, 0.086, 0.086, 0.02]], folds), { at: ELBOWS[i], turn: lower.turn })
  if (!armoured) return
  k.within({ at: SHOULDERS[i], turn: upper.turn }, () => {
    k.ball('armour', 0.137, { at: [0, 0.006, 0], scale: [1, 0.78, 1.04], segments: fine ? 18 : 8, shade: 0.74 })
    const rows = fine ? 4 : 3
    for (let row = 0; row < rows; row++) for (let c = -1; c <= 1; c++) {
      const a = side * Math.PI / 2 + c * 0.76
      const r = 0.132 + row * 0.004
      k.within({ at: [r * Math.sin(a), -0.015 - row * 0.21 / rows, r * Math.cos(a)], turn: [0, a, 0] }, () => {
        k.box('armour', [0.098, 0.25 / rows, 0.022], { turn: [-0.12, 0, 0], bevel: fine ? 0.008 : 0 })
        if (fine) k.box('cord', [0.011, 0.024, 0.01], { at: [0, -0.012, 0.015], turn: [-0.12, 0, 0], bevel: 0.003, shade: 1 })
      })
    }
  })
}

function palm(k: Tools, i: number) {
  const { length, turn } = limb(ELBOWS[i], WRISTS[i])
  k.shape('skin', drape([[-length + 0.02, 0.046, 0.046, 0], [-length * 0.7, 0.052, 0.052, 0], [-length * 0.62, 0.05, 0.05, 0]], 4), { at: ELBOWS[i], turn, shade: 1 })
  k.within({ at: WRISTS[i], turn }, () => hand(k, 'skin', i === 1, i ? -1 : 1, i ? 1.5 : -0.2))
}

export const FACES = ['square', 'round', 'long', 'high'] as const
export type Face = (typeof FACES)[number]
export const BEARDS = ['none', 'moustache', 'beard'] as const
export type Beard = (typeof BEARDS)[number]

function head(k: Tools, face: Face, fine: boolean) {
  k.drum('skin', 0.082, 0.1, 0.27, { at: [0, 1.445, 0.016], segments: fine ? 18 : 8, bevel: 0, shade: 0.93 })
  k.within({ at: HEAD, turn: [-0.03, 0, 0] }, () => {
    carvedHead(k, 'skin', 'hair', face, { fringe: false })
    // Long hair, combed up into a knot on the right side of the head
    k.within({ at: [-0.068, 0.2, -0.052], turn: [-0.14, 0, 0.27] }, () => {
      k.shape('hair', drape([[-0.02, 0.09, 0.094, 0], [0.034, 0.07, 0.072, 0.03], [0.072, 0.094, 0.092, 0.05], [0.13, 0.088, 0.085, 0.05], [0.17, 0.045, 0.045, 0]], fine ? 6 : 3), { shade: 1.06 })
      k.ring('cord', 0.069, 0.02, { at: [0, 0.038, 0], turn: [Math.PI / 2, 0, 0], segments: fine ? 20 : 8, shade: 1 })
    })
    if (fine) {
      // Two thin braids are drawn back from the temples.
      for (const side of [-1, 1]) k.box('hair', [0.03, 0.17, 0.03], { at: [side * 0.075, 0.03, -0.222], turn: [0.1, 0, side * 0.62], bevel: 0.012, shade: 1.25 })
    }
  })
}

function whiskers(k: Tools, face: Face, beard: Beard) {
  if (beard === 'none') return
  const chin = face === 'round' ? -0.176 : face === 'long' ? -0.239 : -0.211
  k.within({ at: HEAD, turn: [-0.03, 0, 0] }, () => {
    for (const side of [-1, 1]) k.ball('hair', 0.034, { at: [side * 0.047, -0.086, 0.198], turn: [0, side * 0.24, -side * 0.42], scale: [1.72, 0.5, 0.62], segments: 12, shade: 1 })
    if (beard === 'beard') {
      const tuft = (y: number, w: number, d: number, z: number): Vec[] => Array.from({ length: 10 }, (_, i) => [w * Math.sin(i * Math.PI / 5), y, z + d * Math.cos(i * Math.PI / 5)])
      k.shape('hair', carve([tuft(chin - 0.1, 0.012, 0.012, 0.212), tuft(chin - 0.045, 0.048, 0.034, 0.205), tuft(chin + 0.022, 0.066, 0.04, 0.198), tuft(chin + 0.05, 0.044, 0.026, 0.2)]), { shade: 0.95 })
    }
  })
}

const piece = (make: (k: Tools) => void) => sculptParts(build(looks, make, 11), 'skin')

/** The visitor's soldier, in the pieces he is put together from. */
export const pieces = cachedModel(() => ({
  legs: piece(k => legs(k, true)),
  body: piece(k => body(k, true, true)),
  chest: piece(k => armour(k, true, true)),
  back: piece(k => armour(k, true, false)),
  arms: [0, 1].map(i => piece(k => arm(k, true, true, i))),
  hands: [0, 1].map(i => piece(k => palm(k, i))),
}))
const heads = Object.fromEntries(FACES.map(face => [face, cachedModel(() => ({
  bare: piece(k => head(k, face, true)),
  beards: Object.fromEntries(BEARDS.map(beard => [beard, beard === 'none' ? [] : piece(k => whiskers(k, face, beard))])) as Record<Beard, Parts<Name>>,
}))])) as Record<Face, () => { bare: Parts<Name>; beards: Record<Beard, Parts<Name>> }>
export const headOf = (face: Face) => heads[face]()

/** The coils of the hollow body, from the hips to the shoulders. */
export const COILS = 15
export const coils = cachedModel(() => build(looks, k => {
  const round = [[0.5, 0.29, 0.235], [0.7, 0.262, 0.214], [0.86, 0.225, 0.175], [1.02, 0.232, 0.176], [1.18, 0.25, 0.176], [1.27, 0.22, 0.156], [1.34, 0.13, 0.11]]
  for (let i = 0; i < COILS; i++) {
    const y = 0.51 + i * 0.058
    const j = Math.max(0, Math.min(round.length - 2, round.findIndex(([h]) => h > y) - 1))
    const t = (y - round[j][0]) / (round[j + 1][0] - round[j][0])
    const w = round[j][1] + t * (round[j + 1][1] - round[j][1]), d = round[j][2] + t * (round[j + 1][2] - round[j][2])
    k.ring('board', 1, 0.034 / w, { at: [0, y, 0], turn: [Math.PI / 2, 0, i * 0.7], scale: [w, d, w], segments: 40, shade: 0.82 + (i % 3) * 0.08 })
  }
}))

/** One geometry per figure, with the number of its colour stored at each corner. */
function crowdModel(make: (k: Tools) => void) {
  const merged = mergeGeometries(piece(make).map(({ name, geometry }) => {
    const zone = new Float32Array(geometry.getAttribute('position').count).fill(ZONES.indexOf(name))
    return geometry.setAttribute('zone', new BufferAttribute(zone, 1))
  }))
  return merged
}

function soldier(k: Tools, face: Face, armoured: boolean) {
  legs(k, false)
  body(k, false, armoured)
  if (armoured) for (const front of [true, false]) armour(k, false, front)
  for (const i of [0, 1]) {
    arm(k, false, armoured, i)
    palm(k, i)
  }
  head(k, face, false)
  if (face !== 'high') whiskers(k, face, face === 'long' ? 'beard' : 'moustache')
}

/** Close up, the front ranks need faces and armour. */
export const infantry = cachedModel((): BufferGeometry[] => FACES.map(face => crowdModel(k => soldier(k, face, true))))
export const archer = cachedModel(() => crowdModel(k => soldier(k, 'square', false)))

/** A body in a few flat pieces. */
function outline(k: Tools, armoured = true) {
  const ring = (y: number, w: number, d: number): Vec[] => Array.from({ length: 6 }, (_, i) => [w * Math.sin(i * Math.PI / 3), y, d * Math.cos(i * Math.PI / 3)])
  k.box('hose', [0.4, 0.5, 0.2], { at: [0, 0.27, 0], bevel: 0 })
  k.shape('robe', carve([ring(0.47, 0.37, 0.3), ring(0.76, 0.3, 0.25)]))
  k.shape(armoured ? 'armour' : 'robe', carve([ring(0.7, 0.32, 0.26), ring(1.2, 0.33, 0.24), ring(1.36, 0.15, 0.13)]))
  for (const side of [-1, 1]) k.box('robe', [0.17, 0.5, 0.2], { at: [side * 0.37, 1.03, 0.03], turn: [0, 0, side * 0.2], bevel: 0 })
}

/** In the middle distance only the heads and the raised hands still count. */
const plain = (face: Face, armoured: boolean) => crowdModel(k => {
  outline(k, armoured)
  k.drum('trim', 0.13, 0.17, 0.1, { at: [0, 1.38, 0.01], segments: 8, bevel: 0 })
  if (armoured) k.box('skin', [0.13, 0.15, 0.13], { at: GRIP, bevel: 0 })
  head(k, face, false)
  if (face !== 'high') whiskers(k, face, face === 'long' ? 'beard' : 'moustache')
})
export const company = cachedModel((): BufferGeometry[] => [...FACES.map(face => plain(face, true)), plain('square', false)])

/** Far away, a silhouette and a few colours are enough. There are thousands of these. */
export const distant = cachedModel(() => crowdModel(k => {
  outline(k)
  k.box('skin', [0.27, 0.36, 0.3], { at: [0, 1.56, 0.06], bevel: 0 })
  k.box('hair', [0.33, 0.28, 0.32], { at: [0, 1.7, -0.05], bevel: 0 })
  k.box('hair', [0.15, 0.18, 0.15], { at: [-0.08, 1.9, -0.08], bevel: 0 })
}))

export const WEAPON_LOOKS = {
  shaft: { tint: '#8d5a36', tile: 1, material: 'oak' },
  bronze: { tint: '#e0a552', tile: 1, material: 'bronze' },
} satisfies Record<string, SurfaceLook>
/** A halberd with a spear point. The origin is in the hand. */
export const halberd = cachedModel(() => build(WEAPON_LOOKS, k => {
  k.drum('shaft', 0.021, 0.024, 2.55, { at: [0, 0.27, 0], segments: 8, bevel: 0 })
  k.lathe('bronze', [[0, 0.3], [0.034, 0.17], [0.05, 0.08], [0.026, 0], [0.028, -0.1], [0, -0.1]], { at: [0, 1.58, 0], scale: [1, 1, 0.42], segments: 8 })
  k.box('bronze', [0.034, 0.055, 0.3], { at: [0, 1.49, 0.13], turn: [-0.14, 0, 0], bevel: 0.012 })
  k.box('bronze', [0.026, 0.13, 0.04], { at: [0, 1.44, 0.045], bevel: 0.01 })
}))
