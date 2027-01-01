import { Matrix4, Vector3 } from 'three'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'
import type { SurfaceLook } from '../../scene/Surface'

export const looks = {
  concrete: { material: 'concrete', tint: '#b5b2ae', tile: 2.6 },
  cap: { material: 'concrete', tint: '#e1d6bd', tile: 1 },
  stone: { material: 'concrete', tint: '#777b89', tile: 2 },
  road: { material: 'asphalt', tint: '#424353', tile: 3 },
  steel: { material: 'iron', tint: '#3a485a', tile: 1 },
  black: { tint: '#181926', tile: 1 },
  red: { material: 'enamel', tint: '#e43829', tile: 1 },
  cream: { tint: '#fff2ce', tile: 1 },
  blue: { material: 'enamel', tint: '#40728b', tile: 1 },
  glass: { material: 'glass', tint: '#24445c', tile: 1 },
  light: { tint: '#ffcb79', tile: 1 },
  yellow: { tint: '#ffb333', tile: 1 },
  wood: { tint: '#ac6036', tile: 2, grain: 'v', material: 'oak' },
  brick: { tint: '#75545a', tile: 2, material: 'brick' },
  facade: { material: 'plaster', tint: '#555673', tile: 3 },
  leaves: { tint: '#ba592b', tile: 1 },
} satisfies Record<string, SurfaceLook>

type Builder = Kit<keyof typeof looks>
const model = (make: (kit: Builder) => void) => cachedModel(() => build(looks, make))
const horizontal = Math.PI / 2

export const television = model(k => {
  for (const x of [-1.6, 1.6]) {
    for (const z of [-0.62, 0.62]) k.box('wood', [0.17, 0.85, 0.17], { at: [x, 0.42, z] })
    k.box('black', [0.21, 0.15, 1.2], { at: [x, 0.97, 0] })
  }
  k.box('wood', [4.1, 0.18, 1.97], { at: [0, 0.84, 0], bevel: 0.06 })
  k.box('wood', [3.52, 2.26, 1.45], { at: [0, 2.12, 0], bevel: 0.12 })
  k.box('black', [3.38, 2.12, 0.15], { at: [0, 2.12, 0.66], bevel: 0.07 })
  k.box('stone', [2.57, 1.9, 0.13], { at: [-0.32, 2.12, 0.72], bevel: 0.06 })
  k.box('glass', [2.48, 1.82, 0.12], { at: [-0.32, 2.12, 0.75], bevel: 0.055 })
  for (const y of [2.35, 2.84]) {
    k.drum('concrete', 0.18, 0.2, 0.16, { at: [1.32, y, 0.79], turn: [horizontal, 0, 0] })
    k.box('black', [0.05, 0.24, 0.03], { at: [1.32, y, 0.87], turn: [0, 0, y * 3] })
  }
  for (let i = 0; i < 9; i++) k.box('steel', [0.47, 0.044, 0.05], { at: [1.32, 1.22 + i * 0.084, 0.74] })
  k.box('red', [0.15, 0.09, 0.06], { at: [1.16, 2.05, 0.76] })
  k.ball('black', 0.26, { at: [0, 3.24, 0], scale: [1, 0.62, 1] })
  for (const s of [-1, 1]) {
    k.within({ at: [0, 3.28, 0], turn: [0, 0, s * 0.76] }, () => {
      k.drum('steel', 0.02, 0.043, 1.43, { at: [0, 0.715, 0], segments: 8 })
      k.ball('black', 0.056, { at: [0, 1.43, 0] })
    })
  }
})

export const checkpoint = model(k => {
  // Passport booth on the westbound lane.
  k.box('stone', [2.6, 0.22, 2.95], { at: [4.95, 0.11, -1.32] })
  k.box('blue', [2.1, 1.11, 2.48], { at: [4.94, 0.73, -1.34] })
  k.box('glass', [2.04, 1.13, 2.42], { at: [4.94, 1.83, -1.34] })
  for (const x of [3.93, 5.95]) {
    for (const z of [-2.54, -1.35, -0.14]) k.box('cream', [0.12, 1.18, 0.12], { at: [x, 1.83, z] })
  }
  k.box('cream', [2.31, 0.09, 2.68], { at: [4.94, 1.26, -1.34] })
  k.box('cream', [2.59, 0.25, 2.93], { at: [4.94, 2.48, -1.34] })
  k.box('blue', [2.65, 0.11, 3.04], { at: [4.94, 2.65, -1.34] })
  for (const x of [-1.78, 3.74]) {
    k.box('red', [0.34, 1.18, 0.39], { at: [x, 0.59, 0.42] })
    k.box('cream', [0.37, 0.13, 0.42], { at: [x, 0.93, 0.42] })
    k.box('steel', [0.39, 0.14, 0.44], { at: [x, 1.23, 0.42] })
  }
  k.drum('steel', 0.19, 0.19, 0.45, { at: [3.74, 1.19, 0.73], turn: [horizontal, 0, 0] })
})

export const boom = model(k => {
  k.box('cream', [5.66, 0.19, 0.16], { at: [-2.77, 0, 0] })
  for (let i = 0; i < 8; i++) k.box('red', [0.35, 0.2, 0.17], { at: [-0.45 - i * 0.69, 0, 0] })
  k.drum('red', 0.44, 0.44, 0.1, { at: [-2.76, 0, 0.11], turn: [horizontal, 0, 0] })
  k.box('cream', [0.6, 0.14, 0.04], { at: [-2.76, 0, 0.17] })
})

export const slab = model(k => {
  k.box('concrete', [1.198, 3.34, 0.32], { at: [0, 1.67, 0], bevel: 0.026 })
  k.box('stone', [1.2, 0.16, 0.69], { at: [0, 0.08, -0.12] })
  k.drum('cap', 0.217, 0.217, 1.2, { at: [0, 3.4, 0], turn: [0, 0, horizontal], segments: 12 })
})

export const panels = [-1, 1].flatMap(side => Array.from({ length: 32 }, (_, i) =>
  new Matrix4().makeTranslation(1 + side * (3.6 + i * 1.2), 0, 0)))
export const inner = panels.map(matrix => matrix.clone().scale(new Vector3(1, 0.67, 1)).setPosition(matrix.elements[12], 0, -8))

export const searchlight = { at: [1, 8.06, 1], turn: [1.01, 0.59, 0] } satisfies { at: Vec; turn: Vec }

export const tower = model(k => {
  k.box('concrete', [1.77, 5.46, 1.77], { at: [0, 2.73, 0] })
  for (let i = 1; i < 6; i++) k.box('stone', [1.79, 0.036, 1.79], { at: [0, i, 0] })
  k.box('steel', [0.78, 1.86, 0.08], { at: [0, 0.94, -0.89] })
  k.box('concrete', [2.95, 0.68, 2.95], { at: [0, 5.64, 0], bevel: 0.07 })
  k.box('glass', [2.76, 1.08, 2.76], { at: [0, 6.46, 0] })
  for (let i = 0; i < 4; i++) {
    k.within({ turn: [0, horizontal * i, 0] }, () => {
      for (const x of [-1.39, -0.47, 0.47, 1.39]) k.box('cap', [0.106, 1.08, 0.1], { at: [x, 6.47, 1.39] })
      k.box('light', [0.78, 0.93, 0.05], { at: [-0.94, 6.47, 1.38] })
    })
  }
  k.box('steel', [3.16, 0.21, 3.16], { at: [0, 7.05, 0] })
  k.box('cap', [3.04, 0.11, 3.04], { at: [0, 7.19, 0] })
  k.box('black', [0.16, 0.85, 0.16], { at: [1, 7.63, 1] })
  k.within(searchlight, () => {
    k.drum('steel', 0.37, 0.28, 0.74, { turn: [horizontal, 0, 0] })
    k.drum('cream', 0.32, 0.32, 0.04, { at: [0, 0, 0.38], turn: [horizontal, 0, 0] })
  })
})

export const lamp = model(k => {
  k.drum('steel', 0.058, 0.106, 5.52, { at: [0, 2.76, 0], segments: 9 })
  k.box('steel', [1.68, 0.115, 0.13], { at: [0.75, 5.5, 0] })
  k.box('stone', [1.07, 0.18, 0.48], { at: [1.35, 5.53, 0], bevel: 0.08 })
  k.box('cream', [0.92, 0.12, 0.39], { at: [1.35, 5.39, 0], bevel: 0.05 })
})

export const street = model(k => {
  k.box('road', [160, 0.4, 160], { at: [0, -0.24, 0], bevel: 0 })
  const random = seeded(989)
  for (const side of [-1, 1]) {
    for (let j = -18; j < 18; j++) {
      k.box('stone', [32, 0.16, 1.99], { at: [1 + side * 19, -0.08, j * 2 + 1], bevel: 0.012 })
      k.box('concrete', [0.23, 0.16, 1.98], { at: [1 + side * 3.1, -0.056, j * 2 + 1] })
    }
    for (let j = 0; j < 8; j++) k.box('cap', [0.1, 0.018, 1.6], { at: [1, -0.04, side * (3.8 + j * 4)], bevel: 0 })
    for (let j = 0; j < 135; j++) {
      k.box(j % 3 ? 'leaves' : 'yellow', [0.14, 0.017, 0.094], {
        at: [1 + side * (3.32 + random() * 7), 0.012, random() * 19 - 8], turn: [0.12, random() * 6, 0], bevel: 0,
      })
    }
  }
})

export const cobbles = model(k => {
  for (let j = -60; j < 60; j++) {
    const x = 1 + j * 0.32
    for (const z of [-0.13, 0.13]) {
      k.box('cap', [0.304, 0.075, 0.247], { at: [x, Math.abs(x - 1) < 3 ? -0.061 : -0.019, z], bevel: 0.015 })
    }
  }
})

// East Berlin's television tower, reduced in scale to put it on the skyline.
export const skyline = model(k => {
  k.drum('concrete', 0.3, 0.91, 13, { at: [0, 6.5, 0] })
  k.ball('concrete', 1.45, { at: [0, 13, 0], segments: 24 })
  k.drum('steel', 1.48, 1.48, 0.47, { at: [0, 13, 0] })
  k.drum('light', 1.49, 1.49, 0.13, { at: [0, 13.09, 0] })
  k.drum('cap', 0.17, 0.32, 2, { at: [0, 15, 0] })
  for (let j = 0; j < 7; j++) {
    k.drum(j % 2 ? 'cream' : 'red', 0.17 - j * 0.018, 0.19 - j * 0.018, 0.63, { at: [0, 16.3 + j * 0.63, 0] })
  }
})

export const apartments = cachedModel(() => {
  const random = seeded(159)
  return [0, 1, 2].map(n => build(looks, k => {
    const height = 8.6 + n * 1.85
    k.box(n === 1 ? 'brick' : 'facade', [7.95, height, 6], { at: [0, height / 2, 0], bevel: 0 })
    k.box('steel', [8.14, 0.32, 6.28], { at: [0, height, 0] })
    k.box('facade', [0.71, 1.04, 0.74], { at: [-2, height + 0.47, -1] })
    for (let floor = 0; floor < n + 4; floor++) {
      const y = 1.68 + floor * 1.85
      for (let i = -2; i <= 2; i++) {
        const x = i * 1.52
        k.box(random() < 0.43 ? 'light' : 'glass', [0.87, 1.2, 0.11], { at: [x, y, 3], bevel: 0, shade: 0.45 + random() * 0.5 })
        k.box('steel', [0.086, 1.22, 0.16], { at: [x, y, 3], bevel: 0 })
        k.box('stone', [1.08, 0.09, 0.24], { at: [x, y - 0.59, 3], bevel: 0 })
      }
    }
  }))
})

export const blocks = apartmentsPlacements()
function apartmentsPlacements() {
  const rows: Matrix4[][] = [[], [], []]
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      if (i === 0) rows[0].push(new Matrix4().makeRotationY(side === 1 ? Math.PI : 0).setPosition(0, 0, side * 44))
      else rows[(i + 6) % 3].push(new Matrix4().makeRotationY(side === 1 ? Math.PI : 0).setPosition(8 * i, 0, side * 38))
      if (Math.abs(i) < 2 || Math.abs(i) > 4) continue
      rows[(i + 7) % 3].push(new Matrix4().makeRotationY(-side * horizontal).setPosition(side * 16, 0, i * 8))
    }
  }
  return rows
}

export const car = model(k => {
  k.box('blue', [1.57, 0.75, 3.62], { at: [0, 0.61, 0], bevel: 0.18 })
  k.box('glass', [1.4, 0.72, 1.94], { at: [0, 1.16, -0.23], bevel: 0.23 })
  k.box('cream', [1.46, 0.117, 1.92], { at: [0, 1.5, -0.23], bevel: 0.058 })
  for (const side of [-1, 1]) {
    const x = side * 0.72
    for (const z of [-1.17, 1.15]) {
      k.drum('black', 0.327, 0.327, 0.22, { at: [x, 0.33, z], turn: [0, 0, horizontal], segments: 14 })
      k.drum('cap', 0.168, 0.168, 0.237, { at: [x, 0.33, z], turn: [0, 0, horizontal], segments: 12 })
    }
    for (const z of [-1.04, -0.38, 0.59]) {
      k.box('blue', [0.072, 0.56, 0.093], { at: [x * 0.94, 1.22, z], turn: [-z * 0.13, 0, 0] })
    }
    k.box('cap', [1.62, 0.13, 0.16], { at: [0, 0.4, side * 1.78], bevel: 0.05 })
    k.box('red', [0.16, 0.3, 0.1], { at: [x * 0.83, 0.732, -1.79] })
    k.drum('cream', 0.137, 0.15, 0.11, { at: [x * 0.82, 0.756, 1.78], turn: [horizontal, 0, 0] })
  }
  k.box('steel', [0.79, 0.23, 0.09], { at: [0, 0.705, 1.79] })
  for (const y of [0.64, 0.7, 0.76]) k.box('concrete', [0.73, 0.022, 0.023], { at: [0, y, 1.84], bevel: 0 })
})
