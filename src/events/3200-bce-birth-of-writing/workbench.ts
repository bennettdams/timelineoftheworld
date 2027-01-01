import { CatmullRomCurve3, Matrix4, Vector3 } from 'three'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'
import type { SurfaceLook } from '../../scene/Surface'

const matte = (tint: string): SurfaceLook => ({ tint, tile: 1 })
const wood = (tint: string): SurfaceLook => ({ tint, tile: 1.8, material: 'oak', grain: 'v' })
export const looks = {
  wood: wood('#9e5531'), rim: wood('#67331f'), reed: wood('#dba351'), tip: matte('#ffdf97'),
  linen: { ...matte('#e9c585'), material: 'linen' as const }, rush: { ...matte('#c5945a'), material: 'matting' as const }, cord: matte('#995230'), rust: matte('#ac3921'),
  indigo: matte('#225161'), dark: matte('#412328'), pot: { ...matte('#c15d38'), material: 'clay' as const }, slip: matte('#edac6b'),
  grain: matte('#f7b137'), straw: matte('#ffd069'), husk: matte('#db8625'),
}
type Bench = Kit<keyof typeof looks>

function mat(k: Bench) {
  k.box('rush', [12.4, 0.096, 6.6], { at: [0, -0.06, 0] })
  for (let j = -32; j <= 32; j++) {
    k.box('linen', [12.4, 0.059, 0.105], { at: [0, -0.034, j * 0.1], bevel: 0.026 })
  }
  for (let side of [-1, 1]) {
    const z = 2.71 * side
    k.box('rust', [12.42, 0.052, 0.54], { at: [0, -0.006, z] })
    for (const sign of [-1, 1]) {
      k.box('indigo', [12.43, 0.057, 0.108], { at: [0, 0, z + sign * 0.278] })
      k.box('straw', [12.44, 0.04, 0.028], { at: [0, 0.01, z + sign * 0.18], bevel: 0 })
    }
    for (let i = -16; i <= 16; i++) {
      k.box('linen', [0.233, 0.025, 0.233], { at: [i * 0.37, 0.018, z], turn: [0, Math.PI / 4, 0], bevel: 0 })
      k.box('rust', [0.102, 0.026, 0.102], { at: [i * 0.37, 0.023, z], turn: [0, Math.PI / 4, 0], bevel: 0 })
    }
    for (let i = -33; i <= 33; i++) {
      k.box('rush', [0.44 + 0.084 * Math.cos(i * 42), 0.068, 0.071], { at: [side * 6.32, -0.071, i * 0.097], turn: [0, 0.09 * Math.cos(i), 0], bevel: 0.012 })
    }
  }
}

function bench(k: Bench) {
  for (let i = -3; i <= 3; i++) k.box('wood', [14.4, 0.45, 1.18], { at: [0, -0.34, 1.19 * i], bevel: 0.046 })
  for (const s of [-1, 1]) {
    k.box('rim', [14.1, 0.47, 0.25], { at: [0, -0.76, 3.86 * s] })
    for (const t of [-1, 1]) k.box('wood', [0.59, 2.68, 0.59], { at: [6.43 * t, -1.88, 3.46 * s] })
  }
  mat(k)
  // A low timber cradle supports the enlarged tablet.
  k.box('rim', [3.91, 0.29, 1.76], { at: [0, 0.152, -0.34], bevel: 0.075 })
  for (const x of [-1.17, 1.17]) k.box('wood', [0.35, 2, 0.3], { at: [x, 1.06, -0.28], turn: [-0.46, 0, 0] })
}

function basket(k: Bench) {
  k.lathe('cord', [[0, 0], [0.51, 0], [0.64, 0.17], [0.77, 0.73], [0.74, 0.87], [0, 0.87]])
  for (let i = 0; i <= 9; i++) {
    const r = 0.55 + 0.218 * Math.sin(i * 0.17)
    k.ring(i === 6 || i === 3 ? 'rim' : 'reed', r, 0.055, { at: [0, 0.072 + 0.087 * i, 0], turn: [Math.PI / 2, 0, 0], segments: 28 })
  }
  for (let i = 0; i < 24; i++) {
    k.within({ turn: [0, i * Math.PI / 12, 0] }, () => {
      k.tube('rush', new CatmullRomCurve3([new Vector3(0, 0.064, 0.58), new Vector3(0, 0.47, 0.777), new Vector3(0, 0.87, 0.793)]), 0.029, { segments: 5, sides: 5 })
    })
  }
  k.ring('linen', 0.76, 0.066, { at: [0, 0.9, 0], turn: [Math.PI / 2, 0, 0] })
  k.ball('husk', 0.74, { at: [0, 0.88, 0], scale: [1, 0.44, 1] })
  const rand = seeded(680)
  for (let i = 0; i < 172; i++) {
    const r = Math.sqrt(i / 172) * 0.698
    const a = i * 2.4
    k.ball(i % 4 === 1 ? 'straw' : 'grain', 0.058, {
      at: [Math.sin(a) * r, 0.935 + 0.28 * Math.sqrt(1 - (r / 0.72) ** 2) + rand() * 0.05, Math.cos(a) * r],
      turn: [0.36 * rand(), rand() * 3, 0.44 * rand()], scale: [1.71, 0.89, 0.98], segments: 6,
    })
  }
}

function vessel(k: Bench) {
  k.lathe('pot', [[0, 0], [0.54, 0], [0.6, 0.09], [0.71, 0.35], [0.91, 1.06], [0.945, 1.35], [0.91, 1.57],
    [0.82, 1.74], [0.55, 1.98], [0.45, 2.13], [0.45, 2.35], [0.51, 2.39], [0.53, 2.46], [0.48, 2.49],
    [0.39, 2.46], [0.36, 2.1], [0.51, 1.92], [0, 1.5]], { segments: 40 })
  k.lathe('slip', [[0.941, 1.28], [0.952, 1.35], [0.92, 1.56]], { segments: 40 })
  for (const y of [1.19, 1.64, 2.24]) k.ring('dark', y > 2 ? 0.454 : y > 1.6 ? 0.88 : 0.93, 0.031, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })
  k.ring('slip', 0.495, 0.057, { at: [0, 2.45, 0], turn: [Math.PI / 2, 0, 0] })
  for (let j = 0; j < 20; j++) {
    k.within({ turn: [0, j * Math.PI / 10, 0] }, () => {
      k.box('rust', [0.135, 0.135, 0.022], { at: [0, 1.415, 0.946], turn: [-0.12, 0, Math.PI / 4], bevel: 0 })
    })
  }
}

function ears(k: Bench) {
  for (const side of [-1, 0, 1]) {
    k.within({ at: [5.16 + 0.14 * side, 0.19, 1.14], turn: [0, 0.24 + side * 0.3, 1.53] }, () => {
      k.drum('reed', 0.036, 0.042, 3.03, { at: [0, 1.3, 0], segments: 7 })
      for (let i = 0; i < 8; i++) {
        for (const s of [-1, 1]) {
          const y = 1.32 + i * 0.177 + 0.04 * s
          const a = -s * (0.64 - i * 0.038)
          k.ball(i % 2 ? 'grain' : 'straw', 0.125, { at: [s * 0.122, y, 0], scale: [0.82, 1.78, 0.9], turn: [0, 0, a], segments: 9 })
          k.drum('straw', 0.002, 0.022, 0.82, { at: [s * (0.27 - i * 0.011), y + 0.47, 0], turn: [0, 0, a * 0.41], segments: 5 })
        }
      }
    })
  }
}

function stylus(k: Bench, kind: 'point' | 'round' | 'wedge') {
  const size = kind === 'round' ? 0.247 : 0.144
  if (kind === 'point') k.drum('tip', size, 0.005, 0.49, { at: [0, 0.245, 0], bevel: 0 })
  if (kind === 'wedge') k.box('tip', [0.31, 0.5, 0.31], { at: [0, 0.25, 0], turn: [0, Math.PI / 4, 0] })
  const foot = kind === 'round' ? 0 : 0.49
  k.drum('reed', size * 0.9, size, 3.86 - foot, { at: [0, (3.86 + foot) / 2, 0], segments: 16 })
  for (const y of [0.78, 2.85, 3.69]) {
    k.drum('cord', size * 1.04, size * 1.04, 0.069, { at: [0, y, 0], segments: 16 })
    k.drum('tip', size * 1.03, size * 1.03, 0.032, { at: [0, y + 0.055, 0], segments: 16 })
  }
  k.drum('dark', size * 0.53, size * 0.53, 0.012, { at: [0, 3.86, 0] })
}

export const places: Vec[] = [[-3.54, 0, 1.43], [-5.06, 0, 0.98], [-3.86, 0, -0.24], [-5.36, 0, -0.77], [-3.63, 0, -1.94]]
export const models = cachedModel(() => {
  const scatter = seeded(871)
  return {
    bench: build(looks, bench), basket: build(looks, basket), ears: build(looks, ears),
    jar: build(looks, vessel), point: build(looks, k => stylus(k, 'point')),
    round: build(looks, k => stylus(k, 'round')), wedge: build(looks, k => stylus(k, 'wedge')),
    seed: build(looks, k => k.ball('grain', 0.055, { scale: [1.84, 0.94, 1], segments: 7 })),
    seeds: Array.from({ length: 36 }, (_, i) => new Matrix4().makeRotationY(scatter() * 4)
      .setPosition(i < 21 ? -3.8 + scatter() * 2.7 : 2.27 + scatter() * 2.45, 0.055, 1.25 + scatter() * 1.11)),
  }
})
