import type { BufferGeometry } from 'three'
import { sculpt } from '../../scene/sculpt'
import { carve, carvedHead, drape } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { arms, distantArms } from './arms'

const matte = { tile: 0.32, tint: '#fff' }
const linen = { ...matte, tile: 0.138, material: 'linen' } as const
const hair = { ...matte, material: 'hair' } as const
export const looks = {
  vest: linen, linen, tails: linen, skirt: linen, apron: linen, neck: matte,
  sleeve: linen, arm: matte, coatArm: linen, hand: matte, palm: matte, breeches: linen, stocking: linen, shoe: { ...matte, material: 'leather' } as const,
  square: matte, long: matte, round: matte, squareHair: hair, longHair: hair, roundHair: hair,
  hat: linen, kerchief: linen, staff: { ...matte, material: 'oak' } as const,
}
export type Piece = keyof typeof looks

// Deepen the valleys between folds. Keep the same carved edge on the facing.
function folds(kit: Kit<Piece>, piece: Piece, geometry: BufferGeometry, valley: (x: number, y: number, z: number) => number) {
  kit.shape(piece, geometry, { shade: 1 })
  const pos = geometry.getAttribute('position')
  const color = geometry.getAttribute('color')
  for (let i = 0; i < pos.count; i++) {
    const light = 1 - valley(pos.getX(i), pos.getY(i), pos.getZ(i))
    color.setXYZ(i, light, light, 0.25 + 0.75 * light)
  }
}

/** Gather a full skirt into a narrow waistband. Sweep the back out, lift the
 * leading edge over the knee and lay a shorter linen apron over the front. */
function skirts(kit: Kit<Piece>) {
  const edge = (t: number, extra = 0, apron = false): Vec[] =>
    Array.from({ length: apron ? 12 : 28 }, (_, i) => {
      // The apron turns under at either edge.
      const a = apron ? (Math.min(10, Math.max(1, i)) - 5.5) * 0.185 : i * Math.PI / 14
      const x = Math.sin(a), z = Math.cos(a)
      const pleat = Math.cos(6 * a + 1.65 * t) + 0.57 * Math.sin(3 * a - 0.6)
      const width = 0.075 + 0.079 * t + (0.004 + t * 0.021) * pleat + extra
      const hem = (apron ? 0.121 : 0.072) + 0.011 * x + 0.01 * z + 0.009 * pleat
      return [width * x, 0.298 + (hem - 0.298) * t, (width + 0.022 * t) * z - 0.025 * t * t - (apron && (i === 0 || i === 11) ? 0.025 : 0)]
    })
  const shade = (x: number, y: number, z: number) =>
    Math.max(0, Math.min(0.52, (0.18 - y * 0.32 - Math.hypot(x, z + 0.018)) * 17))
  folds(kit, 'skirt', carve([edge(1, -0.02), edge(1), edge(0.75), edge(0.42), edge(0.15), edge(0)]), shade)
  // Open the panel at the back so the closing face never crosses the skirt.
  const panel = carve([1, 0.63, 0.26, 0].map(t => edge(t, 0.014, true)), { closed: false })
  folds(kit, 'apron', panel, shade)
  kit.shape('apron', carve([edge(0.095, 0.006), edge(0, 0.006)]))
}

/** A cutaway coat. The sides sweep away from the knees into two tails
 * separated by a high vent. The cloth can swing independently of the chest. */
function coat(kit: Kit<Piece>) {
  const edge = (t: number, extra = 0): Vec[] => Array.from({ length: 24 }, (_, i) => {
    const a = i * Math.PI / 12
    const x = Math.sin(a), z = Math.cos(a)
    const cut = Math.max(0, z) ** 2 * 0.145 + (i === 12 ? 0.08 : 0)
    const r = 0.077 + t * (0.048 + 0.018 * Math.sin(6 * a + 1.4 * t)) + extra
    return [r * x, 0.295 - t * (0.163 - cut + 0.012 * x), r * z - t * 0.041 * (1 - z)]
  })
  folds(kit, 'tails', carve([edge(1, -0.012), edge(1), edge(0.62), edge(0.24), edge(0)]),
    (x, y, z) => Math.min(0.5, Math.max(0, (0.118 - Math.hypot(x, z + (0.29 - y) * 0.31)) * 18)))
  kit.shape('vest', drape([
    [0.247, 0.058, 0.054, 0.04], [0.266, 0.069, 0.061, 0.035],
    [0.29, 0.068, 0.062, 0.04], [0.308, 0.078, 0.066, 0.08],
    [0.322, 0.07, 0.062, 0.038], [0.38, 0.097, 0.076, 0.055],
    [0.403, 0.092, 0.064, 0.035], [0.429, 0.048, 0.047, 0],
  ], 4))
  // Crossed neck cloth and the two turned-back lapels.
  kit.shape('linen', drape([[0.397, 0.078, 0.069, 0.055], [0.416, 0.074, 0.064, 0.06], [0.436, 0.045, 0.052, 0.045]], 3))
  for (const side of [-1, 1]) {
    kit.shape('linen', drape([[-0.043, 0.009, 0.008, 0], [0.006, 0.018, 0.012, 0.13], [0.039, 0.017, 0.017, 0.02]], 3),
      { at: [side * 0.023, 0.385, 0.065], turn: [-0.24, 0, -side * 0.55] })
  }
  kit.lathe('neck', [[0.04, 0.41], [0.03, 0.477]], { segments: 8 })
}

function clothes(kit: Kit<Piece>) {
  skirts(kit)
  coat(kit)
  distantArms(kit)
  kit.shape('breeches', drape([
    [-0.124, 0.033, 0.033, 0], [-0.105, 0.037, 0.034, 0.08],
    [-0.093, 0.032, 0.029, 0.06], [-0.076, 0.041, 0.04, 0.08],
    [0.003, 0.046, 0.048, 0.055], [0.021, 0.032, 0.034, 0],
  ], 4))
  kit.lathe('stocking', [
    [0.018, -0.119], [0.019, -0.092], [0.026, -0.063],
    [0.028, -0.04], [0.027, -0.024], [0.025, 0.009],
  ], { segments: 12 })
  kit.ball('shoe', 0.034, { at: [0, -0.006, 0.017], scale: [1, 0.71, 1.78], segments: 12 })
  kit.box('shoe', [0.034, 0.01, 0.018], { at: [0, 0.015, 0.036], turn: [0.24, 0, 0], shade: 3.1, bevel: 0 })

  for (const profile of ['square', 'long', 'round'] as const) {
    kit.within({ scale: 0.345 }, () => carvedHead(kit, profile, `${profile}Hair`, profile))
  }
  const brim = (y: number, radius: number, lift: number): Vec[] =>
    Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI / 12
      const corner = Math.cos(3 * a)
      const r = radius * (1 + 0.17 * corner)
      return [r * Math.sin(a), y - lift * corner, r * Math.cos(a)]
    })
  kit.shape('hat', carve([
    brim(0.024, 0.078, 0), brim(0.064, 0.108, 0.019), brim(0.073, 0.109, 0.019),
    brim(0.069, 0.079, 0), brim(0.103, 0.062, 0),
  ]))
  kit.shape('hat', carve([brim(0.066, 0.11, 0.019), brim(0.073, 0.11, 0.019)], { closed: false }), { shade: 3.85 })
  kit.shape('kerchief', drape([
    [-0.021, 0.061, 0.069, 0.04, -0.032], [0.009, 0.077, 0.089, 0.04, -0.023],
    [0.027, 0.08, 0.089, 0.025, -0.02], [0.031, 0.074, 0.085, 0.03, -0.02],
    [0.065, 0.071, 0.078, 0.07, -0.024], [0.093, 0.056, 0.066, 0.09, -0.032],
    [0.102, 0.014, 0.024, 0.03, -0.046],
  ], 6), { turn: [-0.3, 0, 0.09] })
  kit.shape('kerchief', drape([[-0.047, 0.035, 0.022, 0.14, -0.049], [0, 0.021, 0.024, 0], [0.014, 0.017, 0.013, 0]], 3),
    { at: [0, -0.017, -0.076] })
  kit.box('staff', [0.014, 0.81, 0.014], { bevel: 0 })
  kit.box('staff', [0.022, 0.22, 0.03], { at: [0, -0.29, 0], bevel: 0, shade: 0.74 })
  kit.box('staff', [0.016, 0.28, 0.016], { at: [0, 0.308, 0], bevel: 0, shade: 0.44 })
}

// Smooth the light across curved cloth and skin. Keep the nose, eye strokes
// and cut jaw planar, and split normals along hems and folded edges.
// Re-index once so each instance can reuse vertices across the smooth spans.
function finish(name: Piece, geometry: BufferGeometry) {
  const face = name === 'square' || name === 'round' || name === 'long'
  const soft = name === 'arm' || name === 'hand' || name === 'palm' || name.endsWith('Hair')
  return sculpt(geometry, face ? 0 : soft ? 1.68 : 1.16)
}

export const tailor = cachedModel(() => {
  const close = build(looks, arms)
  return build(looks, clothes).map(({ name, geometry }) => {
    const detail = close.find(part => part.name === name)
    return { name, geometry: finish(name, geometry), detail: detail && finish(name, detail.geometry) }
  })
})
