import { Euler, Quaternion, Vector3, type BufferGeometry } from 'three'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { carve, drape } from './character'
import type { Kit, Parts, Vec } from './kit'

/** Round off the light across curved forms, splitting it at a turned edge.
 * Keep the carved face's original planes and dark inlays. Index only after
 * joining the pieces, once per model, so crowds share the finished vertices. */
export function sculpt(geometry: BufferGeometry, crease = 1.16) {
  return mergeVertices(crease ? toCreasedNormals(geometry, crease) : geometry, 0.00001)
}

export function sculptParts<Name extends string>(parts: Parts<Name>, face?: Name) {
  return parts.map(({ name, geometry }) => ({ name, geometry: sculpt(geometry, name === face ? 0 : 1.16) }))
}

const down = new Vector3(0, -1, 0)

/** Orient a hanging limb between two landmarks, leaving its girth unchanged. */
function joint(from: Vec, to: Vec) {
  const axis = new Vector3(...to).sub(new Vector3(...from))
  const length = axis.length()
  const q = new Quaternion().setFromUnitVectors(down, axis.normalize())
  const { x, y, z } = new Euler().setFromQuaternion(q)
  return { length, turn: [x, y, z] as Vec }
}

/** Wrist to elbow. The paired muscle masses run down into a narrow wrist. */
export function lowerArm(length: number) {
  return drape([
    [-length - 0.015, 0.042, 0.041, 0],
    [-length, 0.054, 0.05, 0], [-length * 0.8, 0.055, 0.053, 0],
    [-length * 0.52, 0.067, 0.065, 0, 0.004],
    [-length * 0.28, 0.081, 0.075, 0, 0.008],
    [-length * 0.13, 0.082, 0.078, 0, 0.005],
    [0, 0.076, 0.073, 0], [0.039, 0.059, 0.053, 0], [0.061, 0.026, 0.025, 0],
  ])
}

/** A palm centred on a prop or gesture target. The thumb curls towards
 * the object. Roll the wrist about the length of the forearm. */
export function hand<Name extends string>(kit: Kit<Name>, skin: Name, open: boolean, side = 1, roll = 0) {
  kit.within({ turn: [0, roll, 0], scale: 3 }, () => fingers(kit, skin, open, side))
}

export function reach<Name extends string>(kit: Kit<Name>, skin: Name, side: number, shoulder: Vec,
  elbow: Vec, target: Vec, open = false, roll = 0) {
  const upper = joint(shoulder, elbow)
  const l = upper.length
  kit.shape(skin, drape([
    [-l - 0.045, 0.044, 0.042, 0], [-l, 0.074, 0.073, 0],
    [-l * 0.78, 0.078, 0.076, 0], [-l * 0.46, 0.091, 0.098, 0, 0.009],
    [-l * 0.23, 0.095, 0.094, 0], [0, 0.093, 0.097, 0],
    [0.055, 0.072, 0.073, 0], [0.083, 0.035, 0.032, 0],
  ]), { at: shoulder, turn: upper.turn, shade: 1 })
  const lower = joint(elbow, target)
  kit.shape(skin, lowerArm(lower.length - 0.048), { at: elbow, turn: lower.turn, shade: 1 })
  kit.within({ at: target, turn: lower.turn }, () => hand(kit, skin, open, -side, roll))
}

/** A stance with staggered feet, bent knees and the hips over the supporting foot. */
export function stance<Name extends string>(kit: Kit<Name>, skin: Name, width: number, step: number, bend: number) {
  for (const side of [-1, 1]) {
    const z = side * step
    const ankle: Vec = [side * width, 0.077, z]
    const knee: Vec = [side * (width + 0.106) / 2, 0.35 - bend * 0.42, 0.072 + z * 0.65 + bend * 0.45]
    const hip: Vec = [side * 0.124, 0.655 - bend, 0]
    const thigh = joint(hip, knee)
    const calf = joint(knee, ankle)
    kit.shape(skin, drape([
      [-thigh.length - 0.044, 0.065, 0.074, 0], [-thigh.length, 0.086, 0.091, 0],
      [-thigh.length * 0.68, 0.092, 0.103, 0], [0, 0.113, 0.115, 0],
    ]), { at: hip, turn: thigh.turn })
    kit.shape(skin, drape([
      [-calf.length, 0.061, 0.065, 0], [-calf.length * 0.78, 0.062, 0.061, 0],
      [-calf.length * 0.44, 0.083, 0.088, 0, -0.012], [-0.048, 0.085, 0.088, 0],
      [0.018, 0.083, 0.088, 0], [0.059, 0.053, 0.055, 0],
    ]), { at: knee, turn: calf.turn })
    kit.shape(skin, drape([[0, 0.075, 0.131, 0, 0.064], [0.023, 0.087, 0.15, 0, 0.069],
      [0.056, 0.086, 0.147, 0, 0.068], [0.084, 0.075, 0.098, 0, 0.021], [0.126, 0.061, 0.066, 0]]),
    { at: [ankle[0], 0, z], turn: [0, side * 0.21, 0] })
  }
}

/** The border follows the cloth around the leading knee, including the
 * tucked ridge where the two ends of the wrap overlap. */
export function wrapSkirt<Name extends string>(kit: Kit<Name>, cloth: Name, trim: Name, step: number, hem: number, belt: Name = trim) {
  const edge = (t: number, extra = 0): Vec[] => Array.from({ length: 40 }, (_, i) => {
    const a = i * Math.PI / 20
    const x = Math.sin(a), z = Math.cos(a)
    const loose = 1 - t
    const pleat = 0.036 * Math.cos(6 * a + 1.15 * t) + 0.016 * Math.sin(3 * a - t)
    const tuck = loose * 0.051 * Math.exp(-34 * (x - 0.38 + t * 0.18) ** 2) * Math.max(z, 0)
    const r = 0.218 + loose * 0.151 + pleat * (0.12 + 0.88 * loose) + tuck + extra
    return [x * r, hem + (0.8 - hem) * t + loose * (0.038 * x + 0.6 * pleat), z * r * 0.88 + loose * (0.064 + x * step * 0.96)]
  })
  const layers = [0, 0.016, 0.15, 0.47, 0.78, 1]
  const rows = layers.map(t => edge(t, t === 0 ? -0.027 : 0))
  const occlusion = rows.map((row, j) => row.map((_, i) => {
    const t = layers[j]
    const ripple = Math.cos(6 * i * Math.PI / 20 + 1.15 * t)
    return 0.98 - 0.14 * t + 0.4 * Math.min(0, ripple) * (1 - 0.46 * t)
  }))
  kit.shape(cloth, carve(rows, { occlusion }), { shade: 1 })
  kit.shape(trim, carve([edge(0.077, 0.006), edge(0.151, 0.006)], { closed: false }), { shade: 1 })
  // Follow the same outline around the waist so the sash encloses every pleat.
  const waist = 0.1 / (0.8 - hem)
  kit.shape(belt, carve([
    edge(1 - waist, 0.009), edge(1 - waist * 0.91, 0.025), edge(1 - waist * 0.71, 0.028),
    edge(1 - waist * 0.53, 0.013), edge(1 - waist * 0.32, 0.024), edge(1, 0.016), edge(1.01, -0.02),
  ], { closed: false }), { shade: 0.97 })
}

export function chest() {
  return drape([[0.668, 0.2, 0.15, 0], [0.781, 0.219, 0.152, 0], [0.86, 0.206, 0.151, 0],
    [1, 0.257, 0.17, 0.016], [1.084, 0.282, 0.188, 0.014], [1.151, 0.252, 0.159, 0],
    [1.193, 0.151, 0.115, 0], [1.219, 0.105, 0.099, 0], [1.33, 0.094, 0.095, 0, 0.028]], 6)
}

/** A rounded block of knuckles with a thumb sweeping across it. Uncurl
 * the fingers together for a calling hand or a palm against the wheel. */
export function fingers<Name extends string>(kit: Kit<Name>, part: Name, open: boolean, side = 1) {
  const section = (y: number, w: number, d: number, x = 0): Vec[] =>
    Array.from({ length: 16 }, (_, i) => {
      const angle = i * Math.PI / 8
      const u = Math.sin(angle), v = Math.cos(angle)
      const ridge = y < -0.009 ? 0.002 * Math.cos(v * 10) : 0
      return [side * x + w * u * (1 + 0.25 * v * v), y + ridge + 0.003 * v, d * v * (1 + 0.25 * u * u)]
    })
  const fingers = open ? [
    section(-0.041, 0.004, 0.012, 0.007), section(-0.037, 0.008, 0.02, 0.006),
    section(-0.017, 0.012, 0.025, 0.001), section(-0.005, 0.015, 0.026),
  ] : [
    section(-0.027, 0.013, 0.017, 0.004), section(-0.024, 0.021, 0.024, 0.003),
    section(-0.015, 0.024, 0.026, 0.002), section(-0.003, 0.023, 0.026),
  ]
  kit.shape(part, carve([...fingers,
    section(0.011, 0.019, 0.023), section(0.021, 0.018, 0.018), section(0.027, 0.016, 0.015),
  ]), { shade: 1 })
  const thumb = (y: number, radius: number, x: number, z: number): Vec[] =>
    Array.from({ length: 10 }, (_, i) => [side * x + radius * Math.sin(i * Math.PI / 5), y, z + radius * Math.cos(i * Math.PI / 5)])
  kit.shape(part, carve([
    thumb(-0.014, 0.005, 0.022, open ? 0.024 : 0.01),
    thumb(-0.009, 0.01, 0.021, open ? 0.022 : 0.013),
    thumb(0.002, 0.011, open ? 0.017 : 0.021, 0.019),
    thumb(0.012, 0.011, 0.011, 0.013), thumb(0.019, 0.006, 0.009, 0.009),
  ]), { shade: 0.96 })
}
