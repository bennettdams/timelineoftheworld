import { ExtrudeGeometry, LineCurve3, PlaneGeometry, Shape, Vector3 } from 'three'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'

export const looks = {
  foil: { material: 'foil' as const, tint: '#ed972a', tile: 1 },
  gold: { material: 'bronze' as const, tint: '#ffc75e', tile: 1 },
  black: { material: 'rubber' as const, tint: '#20212a', tile: 1 },
  graphite: { material: 'iron' as const, tint: '#464952', tile: 1 },
  silver: { material: 'iron' as const, tint: '#aeb7bd', tile: 1 },
  white: { material: 'enamel' as const, tint: '#eeeade', tile: 1 },
  glass: { material: 'glass' as const, tint: '#11283b', tile: 1 },
  blue: { tint: '#244b80', tile: 1 },
  red: { tint: '#c52b27', tile: 1 },
} as const
type Metal = keyof typeof looks
type Tools = Kit<Metal>
const half = Math.PI / 2
const forward: Vec = [half, 0, 0]
const flat: Vec = [-half, 0, 0]
export const span = 4.15

function rod(k: Tools, metal: Metal, a: Vec, b: Vec, radius: number) {
  k.tube(metal, new LineCurve3(new Vector3(...a), new Vector3(...b)), radius, { segments: 1, sides: 8 })
}

// Broad irregular creases catch the sunlight on each insulated bay.
function blanket(random: () => number) {
  const panel = new PlaneGeometry(1.63, 1.65, 8, 8)
  const p = panel.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    if (i % 9 === 0 || i % 9 === 8 || i < 9 || i >= 72) continue
    p.setXYZ(i, p.getX(i) + (random() - 0.5) * 0.17, p.getY(i) + (random() - 0.5) * 0.17, random() * 0.11)
  }
  const facets = panel.toNonIndexed()
  facets.computeVertexNormals()
  return facets
}

export function flag<T extends string>(k: Kit<Metal | T>) {
  k.box('white', [1.5, 0.91, 0.022], { bevel: 0.008 })
  for (let i = -3; i <= 3; i++) k.box('red', [1.5, 0.07, 0.03], { at: [0, i * 0.14, 0], bevel: 0 })
  k.box('blue', [0.63, 0.49, 0.04], { at: [-0.435, 0.21, 0], bevel: 0 })
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 6 - row % 2; col++) {
      k.box('white', [0.027, 0.027, 0.045], { at: [-0.69 + (col + (row % 2) / 2) * 0.102, 0.404 - 0.049 * row, 0], turn: [0, 0, 0.78], bevel: 0 })
    }
  }
}

function descent(k: Tools) {
  const random = seeded(1969)
  k.drum('black', 2.13, 2.13, 1.83, { at: [0, 1.95, 0], segments: 8, turn: [0, half / 4, 0] })
  k.drum('graphite', 1.2, 1.2, 0.16, { at: [0, 2.86, 0] })
  k.ring('silver', 0.77, 0.064, { at: [0, 2.96, 0], turn: flat })
  k.drum('black', 0.68, 0.68, 0.04, { at: [0, 2.95, 0] })
  for (let i = 0; i < 8; i++) {
    k.within({ turn: [0, i * half / 2, 0] }, () => {
      k.shape('foil', blanket(random), { at: [0, 1.94, 1.978] })
      for (const y of [1.13, 2.73]) k.box('gold', [1.68, 0.065, 0.08], { at: [0, y, 2.01] })
      k.box('gold', [0.08, 1.68, 0.1], { at: [-0.82, 1.95, 1.995] })
      if (i % 2) {
        k.box('black', [1.54, 0.64, 0.14], { at: [0, 2.44, 2.015] })
        for (const x of [-0.69, 0.69]) k.box('silver', [0.035, 0.6, 0.045], { at: [x, 2.44, 2.09] })
        if (i === 1) k.within({ at: [0, 2.44, 2.1], scale: 0.57 }, () => flag(k))
        else for (const x of [-0.42, 0, 0.42]) k.box('graphite', [0.36, 0.49, 0.08], { at: [x, 2.44, 2.08] })
        k.box('black', [1.6, 0.06, 0.13], { at: [0, 1.64, 2.018] })
      }
    })
  }
  // The porch bridges the gap from the hatch to the ladder.
  k.box('silver', [0.96, 0.09, 1.39], { at: [0, 2.87, 2.19] })
  for (const x of [-0.46, 0.46]) {
    rod(k, 'silver', [x, 2.88, 2.85], [x, 3.39, 2.22], 0.027)
    rod(k, 'silver', [x, 3.39, 2.22], [x, 3.39, 1.5], 0.027)
  }
}

function gear(k: Tools, ladder: boolean) {
  k.lathe('foil', [[0, 0], [0.39, 0], [0.48, 0.12], [0.48, 0.15], [0.3, 0.09], [0, 0.09]], { at: [0, 0, span] })
  k.ring('gold', 0.47, 0.03, { at: [0, 0.145, span], turn: flat })
  k.ball('black', 0.15, { at: [0, 0.17, span] })
  for (const s of [-1, 1]) {
    rod(k, 'gold', [s * 0.79, 2.74, 1.97], [0, 2.74, 2.77], 0.065)
    rod(k, 'graphite', [s * 0.79, 1.16, 1.97], [0, 2.74, 2.77], 0.064)
    rod(k, 'gold', [s * 0.85, 1.16, 1.96], [0, 0.91, 3.75], 0.061)
    rod(k, 'black', [s * 0.85, 1.16, 1.96], [s * 0.53, 1.065, 2.63], 0.078)
  }
  k.within({ at: [0, 0.15, span], turn: [-0.49, 0, 0] }, () => {
    rod(k, 'silver', [0, 0, 0], [0, 2.95, 0], 0.09)
    rod(k, 'foil', [0, 0.49, 0], [0, 2.86, 0], 0.148)
    for (const y of [0.49, 0.91, 1.03, 1.95, 2.82]) k.drum('black', 0.16, 0.16, 0.09, { at: [0, y, 0], segments: 12 })
    if (!ladder) return
    for (const x of [-0.29, 0.29]) rod(k, 'silver', [x, 0.58, 0.21], [x, 3.03, 0.21], 0.04)
    for (let i = 0; i < 9; i++) rod(k, 'white', [-0.29, 0.61 + i * 0.282, 0.21], [0.29, 0.61 + i * 0.282, 0.21], 0.032)
  })
}

function engine(k: Tools) {
  k.lathe('graphite', [[0, 0.64], [0.54, 0.3], [0.59, 0.3], [0.41, 0.75], [0.24, 1.05], [0.26, 1.26], [0, 1.26]])
  k.ring('silver', 0.565, 0.035, { at: [0, 0.31, 0], turn: flat })
  k.drum('black', 0.34, 0.34, 0.23, { at: [0, 1.2, 0] })
}

// Front face of the octagonal crew compartment. The window sills slope down towards the hatch.
function windows(k: Tools, s: number) {
  const pane = new Shape()
  pane.moveTo(0, -0.46)
  pane.lineTo(0, 0.43)
  pane.lineTo(s * 0.19, 0.43)
  pane.lineTo(s * 0.78, -0.09)
  pane.lineTo(s * 0.77, -0.21)
  pane.closePath()
  const shape = () => new ExtrudeGeometry(pane, { depth: 0.04, bevelSegments: 1, bevelSize: 0.024, bevelThickness: 0.02 })
  k.shape('black', shape(), { at: [s * 0.21, 4.8, 1.591], scale: 1.14 })
  k.shape('glass', shape(), { at: [s * 0.25, 4.8, 1.65], scale: 0.91 })
  rod(k, 'silver', [s * 0.23, 4.24, 1.67], [s * 1.14, 4.55, 1.67], 0.033)
  rod(k, 'silver', [s * 0.48, 5.32, 1.64], [s * 1.14, 4.75, 1.64], 0.034)
  k.box('graphite', [0.25, 0.88, 0.17], { at: [s * 1.18, 4.01, 1.53] })
}

function cabin(k: Tools) {
  k.drum('silver', 1.45, 1.45, 1.76, { at: [0, 4.24, 0.7], turn: [half, half / 4, 0], segments: 8 })
  k.box('graphite', [2.68, 2.23, 1.66], { at: [0, 4.09, -0.9], bevel: 0.19 })
  k.box('silver', [2.44, 1.58, 0.54], { at: [0, 4.07, -1.78], bevel: 0.09 })
  k.drum('black', 0.24, 0.41, 0.48, { at: [0, 2.86, 0] })
  k.ring('silver', 0.39, 0.03, { at: [0, 2.64, 0], turn: flat })
  k.box('black', [1.17, 1.21, 0.2], { at: [0, 3.58, 1.56], bevel: 0.1 })
  k.box('white', [1.01, 1.04, 0.12], { at: [0, 3.58, 1.68], bevel: 0.085 })
  k.box('silver', [0.81, 0.82, 0.06], { at: [0, 3.58, 1.75], bevel: 0.03 })
  k.drum('graphite', 0.12, 0.12, 0.08, { at: [0, 3.58, 1.8], turn: forward })
  k.box('red', [0.39, 0.055, 0.06], { at: [0, 3.58, 1.86], turn: [0, 0, 0.44] })
  for (const s of [-1, 1]) {
    windows(k, s)
    k.box('black', [0.69, 1.24, 1.51], { at: [s * 1.26, 3.67, 0.38], turn: [0, 0, s * 0.34], bevel: 0.12 })
    k.drum('silver', 0.77, 0.8, 1.73, { at: [s * 1.27, s === 1 ? 4.37 : 4.04, -0.3], turn: forward, segments: 8 })
    k.box('white', [0.75, 1.59, 1.65], { at: [s * 1.36, 4.32, -0.8], bevel: 0.12 })
    k.box('black', [0.62, 0.83, 1.51], { at: [s * 1.74, 3.63, -0.46], bevel: 0.06 })
    for (const z of [-0.86, -0.42, 0.02]) {
      k.box('graphite', [0.04, 0.58, 0.035], { at: [s * 2.057, 3.64, z] })
    }
    k.box('gold', [0.22, 0.12, 1.25], { at: [s * 1.33, 3.07, 0.54] })
    for (const z of [-1.34, 0.86]) {
      // Four clusters of steering jets.
      const x = s * 1.85
      k.box('graphite', [0.62, 0.32, 0.42], { at: [x, 4.52, z] })
      for (const dir of [-1, 1]) {
        k.drum('black', 0.14, 0.065, 0.29, { at: [x, 4.52 + dir * 0.27, z], turn: [dir === 1 ? 0 : Math.PI, 0, 0], segments: 10 })
        k.drum('black', 0.13, 0.06, 0.3, { at: [x + s * 0.32, 4.52, z + dir * 0.15], turn: [0, -dir * s * 0.58, -s * half], segments: 10 })
      }
    }
    for (const y of [3.65, 4.24, 4.83]) k.box('graphite', [1.03, 0.44, 0.05], { at: [s * 0.57, y, -2.055] })
  }
  k.drum('silver', 0.59, 0.72, 0.55, { at: [0, 5.47, -0.21] })
  k.drum('black', 0.54, 0.54, 0.1, { at: [0, 5.79, -0.21] })
  k.ring('white', 0.52, 0.04, { at: [0, 5.85, -0.21], turn: flat })
  rod(k, 'silver', [-1.2, 4.97, -0.55], [-1.62, 6.14, -0.55], 0.059)
  k.within({ at: [-1.62, 6.12, -0.55], turn: [0.95, 0, 0.29] }, () => {
    k.lathe('white', [[0, -0.08], [0.31, 0], [0.65, 0.19], [0.65, 0.235], [0.31, 0.085], [0, 0.05]])
    rod(k, 'graphite', [0, 0, 0], [0, 0.54, 0], 0.023)
    k.ball('gold', 0.077, { at: [0, 0.54, 0] })
  })
  k.drum('black', 0.38, 0.32, 0.26, { at: [0, 5.72, 1.14], turn: [1.06, 0, 0] })
  k.drum('white', 0.34, 0.34, 0.05, { at: [0, 5.8, 1.27], turn: [1.06, 0, 0] })
  rod(k, 'silver', [1.12, 4.99, -0.6], [1.25, 6.43, -0.6], 0.025)
  k.ball('white', 0.09, { at: [1.25, 6.43, -0.6] })
}

export const eagle = cachedModel(() => ({
  base: build(looks, descent),
  engine: build(looks, engine),
  cabin: build(looks, cabin),
  ladder: build(looks, k => gear(k, true)),
  leg: build(looks, k => gear(k, false)),
}))
