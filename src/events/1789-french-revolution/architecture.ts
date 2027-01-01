import { ExtrudeGeometry, PlaneGeometry, Shape, TorusGeometry } from 'three'
import { build } from '../../scene/kit'
import type { SurfaceLook } from '../../scene/Surface'

export const LOOKS = {
  stone: { material: 'limestone', tile: 2.18, tint: '#dac7ab' },
  trim: { material: 'plaster', tile: 1.9, tint: '#f4e4c8' },
  base: { material: 'limestone', tile: 2, tint: '#a4917c' },
  plaster: { material: 'plaster', tile: 2.1, tint: '#f0d7b6' },
  roof: { material: 'slate', tile: 2.8, tint: '#667995' },
  paving: { material: 'setts', tile: 1.79, tint: '#c4ae92' },
  ditch: { tile: 1.7, tint: '#577c84' },
  oak: { material: 'oak', grain: 'v', tile: 0.87, tint: '#b87843' },
  shutter: { material: 'oak', grain: 'v', tile: 0.85, tint: '#547676' },
  iron: { material: 'iron', tile: 0.52, tint: '#555866' },
  bronze: { material: 'bronze', tile: 0.7, tint: '#bb8c52' },
  recess: { tile: 1, tint: '#302c39' },
  glass: { material: 'glass', tile: 1, tint: '#3e5164' },
} satisfies Record<string, SurfaceLook>

export const TOWER_HEIGHT = 6.1
export const TOWERS = [0, -3.2, -6.4, -9.6].flatMap((z) => [-2.2, 2.2].map((x) => [x, z]))
const circle = Math.PI * 2

export function ground() {
  return build(LOOKS, (kit) => {
    kit.box('ditch', [22, 0.2, 35], { at: [0, -1.1, 0], bevel: 0 })
    // Retaining walls line the two ditches. Only the upper surface is paved.
    for (const [x, z, width, depth] of [
      [0, 5.95, 19, 6.5], [0, 48, 19, 74], [0, -48, 19, 72],
      [-7, -4.65, 5, 14.7], [7, -4.65, 5, 14.7],
      [-45, 0, 71, 170], [45, 0, 71, 170],
    ]) {
      kit.box('base', [width, 1, depth], { at: [x, -0.51, z], bevel: 0.012 })
      const plane = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2)
      const pos = plane.getAttribute('position')
      const uv = plane.getAttribute('uv')
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + x, pos.getZ(i) + z)
      kit.shape('paving', plane, { at: [x, 0, z] })
    }
    // A few coopered casks and crates against the buildings.
    for (const [x, z] of [[-7.3, 14], [-7.2, 14.54], [-6.74, 14.18], [-7.1, 18.5], [6.8, 3.45], [6.9, 4.02], [6.7, 4.56], [-7, 4.4]]) {
      kit.lathe('oak', [[0, 0], [0.206, 0], [0.25, 0.32], [0.207, 0.63], [0, 0.63]], { at: [x, 0, z], segments: 14 })
      for (const y of [0.09, 0.31, 0.54]) kit.ring('iron', y === 0.31 ? 0.246 : 0.218, 0.016, { at: [x, y, z], turn: [Math.PI / 2, 0, 0], segments: 14 })
    }
    for (const [x, z] of [[-7, 13.3], [-7.15, 15.4], [7, 5.3], [6.9, 6.1]]) {
      kit.box('oak', [0.76, 0.64, 0.64], { at: [x, 0.32, z], turn: [0, Math.sin(z) * 0.15, 0] })
    }
    for (const z of [2.77, 11.07, 9.13]) {
      for (let i = -10; i <= 10; i++) {
        kit.box('trim', [0.88, 0.13, 0.18], { at: [0.9 * i, -0.052, z], bevel: 0.013 })
      }
    }
    for (const side of [-1, 1]) {
      kit.box('stone', [8.52, 0.85, 0.4], { at: [side * 5.1, 0.425, 8.95] })
      kit.box('trim', [8.55, 0.12, 0.5], { at: [side * 5.1, 0.9, 8.95] })
      for (const x of [0.99, 3.35, 5.75, 8.15]) {
        const h = x < 1 ? 2.16 : 1.04
        kit.box('stone', [0.43, h, 0.58], { at: [side * x, h / 2, 8.95] })
        kit.box('trim', [0.52, 0.13, 0.68], { at: [side * x, h, 8.95] })
      }
    }
    kit.box('trim', [2.6, 0.24, 0.68], { at: [0, 2.28, 8.95] })
    kit.box('stone', [2.75, 0.12, 0.8], { at: [0, 2.45, 8.95] })
  })
}

export function tower() {
  return build(LOOKS, (kit) => {
    const h = TOWER_HEIGHT
    kit.lathe('stone', [[1.28, -1.05], [1.075, 0.7], [1, h - 0.28], [1, h], [0, h]], { segments: 56 })
    kit.lathe('trim', [[1.08, 0.51], [1.13, 0.56], [1.13, 0.69], [1.06, 0.75]], { segments: 56 })
    // Projecting parapet, with stone brackets supporting the ledge.
    kit.lathe('trim', [[0.99, h - 0.4], [1.065, h - 0.36], [1.065, h - 0.28], [1, h - 0.26]], { segments: 56 })
    kit.lathe('stone', [[0.96, h - 0.08], [1.17, h - 0.04], [1.17, h + 0.34], [0.94, h + 0.34], [0.94, h], [0, h]], { segments: 56 })
    for (let i = 0; i < 28; i++) {
      kit.within({ turn: [0, i * circle / 28, 0] }, () => {
        kit.box('trim', [0.125, 0.34, 0.22], { at: [0, h - 0.18, 1.045], turn: [0.32, 0, 0], bevel: 0.01 })
        if (i % 2 === 0) kit.box('stone', [0.3, 0.21, 0.23], { at: [0, h + 0.43, 1.052], bevel: 0.012 })
      })
    }
    for (let i = 0; i < 6; i++) {
      kit.within({ turn: [0, circle * (i + 0.37) / 6, 0] }, () => {
        for (const y of [1.52, 3.16, 4.47]) {
          const z = 1.08 - (y - 0.7) * 0.0147
          kit.box('recess', [0.17, 0.37, 0.026], { at: [0, y, z], bevel: 0 })
          for (const dy of [-0.209, 0.209]) kit.box('trim', [0.3, 0.065, 0.1], { at: [0, y + dy, z], bevel: 0.007 })
          for (const x of [-0.04, 0.04]) kit.box('iron', [0.016, 0.37, 0.018], { at: [x, y, z + 0.021], bevel: 0 })
        }
      })
    }
  })
}

export function curtainWalls() {
  return build(LOOKS, (kit) => {
    for (const side of [-1, 1]) {
      const x = side * 2.2
      kit.box('stone', [0.92, 6, 9.6], { at: [x, 2, -4.8] })
      kit.box('trim', [1.05, 0.16, 9.6], { at: [x, 4.97, -4.8] })
      kit.box('stone', [0.3, 0.34, 9.6], { at: [side * 2.55, 5.18, -4.8] })
      kit.box('stone', [0.9, 2.68, 1], { at: [side * 1.15, 0.34, 0.5] })
      for (let i = 0; i < 7; i++) kit.box('trim', [0.23, 0.23, 0.16], { at: [side * 0.81, 0.12 + i * 0.24, 1.02] })
    }
    kit.box('stone', [4.4, 6, 0.9], { at: [0, 2, -9.6] })
    kit.box('stone', [3, 3.32, 1], { at: [0, 3.34, 0.5] })
    kit.box('trim', [3, 0.18, 1.18], { at: [0, 4.96, 0.5] })
    kit.box('stone', [3, 0.38, 0.33], { at: [0, 5.22, 0.88] })
    kit.drum('recess', 0.7, 0.7, 0.025, { at: [0, 1.68, 1.001], turn: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 11; i++) {
      const angle = (i + 0.5) * Math.PI / 11
      kit.box('trim', [0.24, 0.228, 0.16], {
        at: [Math.cos(angle) * 0.805, 1.68 + Math.sin(angle) * 0.805, 1.05], turn: [0, 0, angle],
      })
    }
    kit.box('recess', [1.43, 1.75, 0.08], { at: [0, 0.875, 0.02] })
    kit.box('paving', [3.6, 1, 10.6], { at: [0, -0.5, -4.3] })
    for (const x of [-0.58, 0.58]) {
      kit.box('recess', [0.29, 0.55, 0.06], { at: [x, 3.75, 0.99] })
      kit.box('trim', [0.43, 0.07, 0.15], { at: [x, 3.46, 1.02] })
      for (const dx of [-0.07, 0, 0.07]) kit.box('iron', [0.02, 0.55, 0.03], { at: [x + dx, 3.75, 1.03], bevel: 0 })
    }
  })
}

export function drawbridge(length: number) {
  return build(LOOKS, (kit) => {
    for (let i = -4; i <= 4; i++) kit.box('oak', [0.137, length, 0.095], { at: [i * 0.14, length / 2, 0], bevel: 0.008 })
    for (const y of [0.14, length / 2, length - 0.14]) {
      kit.box('iron', [1.26, 0.082, 0.036], { at: [0, y, 0.052], bevel: 0.006 })
      for (let i = -4; i <= 4; i++) kit.ball('iron', 0.019, { at: [i * 0.14, y, 0.073], segments: 6 })
    }
    for (const x of [-0.53, 0.53]) kit.ring('iron', 0.058, 0.014, { at: [x, length - 0.18, 0.097], turn: [0, 0.9, 0] })
  })
}

/** Reusable street frontage. The roof pitches down towards the street (+Z). */
export function house(floors: number, seed: number, distant = false) {
  return build(LOOKS, (kit) => {
    const h = floors * 1.03
    const gable = new Shape()
    gable.moveTo(-1.6, 0)
    gable.lineTo(1.6, 0)
    gable.lineTo(1.6, h)
    gable.lineTo(0, h + 1.04)
    gable.lineTo(-1.6, h)
    gable.closePath()
    kit.shape('plaster', new ExtrudeGeometry(gable, { depth: 4, bevelEnabled: false }), {
      at: [-2, 0, 0], turn: [0, Math.PI / 2, 0], shade: 0.52 + seed * 0.1,
    })
    kit.box('trim', [4.08, 0.135, 3.36], { at: [0, h, 0] })
    for (const side of [-1, 1]) {
      kit.box('roof', [4.08, 0.12, 2.02], { at: [0, h + 0.53, side * 0.84], turn: [side * 0.55, 0, 0] })
    }
    kit.box('base', [4.09, 0.13, 0.15], { at: [0, h + 1.05, 0] })
    for (const x of [-1.57, 1.57]) {
      kit.box('stone', [0.37, 1.54, 0.57], { at: [x, h + 0.77, -0.26] })
      kit.box('trim', [0.44, 0.09, 0.63], { at: [x, h + 1.56, -0.26] })
      if (!distant) for (const z of [-0.4, -0.14]) kit.drum('base', 0.084, 0.1, 0.2, { at: [x, h + 1.69, z], segments: 8 })
    }
    for (let floor = 0; floor < floors; floor++) {
      if (!distant) {
        for (const x of [-2, 2]) {
          for (const z of [-0.74, 0, 0.74]) {
            kit.box('glass', [0.045, 0.59, 0.3], { at: [x, floor * 1.03 + 0.55, z], bevel: 0 })
            kit.box('trim', [0.14, 0.07, 0.43], { at: [x, floor * 1.03 + 0.22, z], bevel: 0 })
          }
        }
      }
      for (let bay = -2; bay <= 2; bay++) {
        const x = bay * 0.76
        const y = floor * 1.03 + 0.55
        if (!floor && !bay) {
          kit.box('oak', [0.54, 0.95, 0.11], { at: [0, 0.475, 1.61] })
          continue
        }
        kit.box('glass', [0.34, 0.61, 0.04], { at: [x, y, 1.61], bevel: 0 })
        if (distant) continue
        kit.box('trim', [0.47, 0.065, 0.15], { at: [x, y - 0.32, 1.63], bevel: 0 })
        kit.box('oak', [0.024, 0.6, 0.03], { at: [x, y, 1.637], bevel: 0 })
        kit.box('oak', [0.34, 0.024, 0.03], { at: [x, y + 0.06, 1.637], bevel: 0 })
        if ((bay + seed + floor) % 3) {
          for (const side of [-1, 1]) kit.box('shutter', [0.15, 0.61, 0.043], { at: [x + side * 0.263, y, 1.64], turn: [0, -side * 0.32, 0], bevel: 0 })
        }
      }
    }
    if (distant) return
    for (const x of [-1.2, 0, 1.2]) {
      kit.box('plaster', [0.45, 0.52, 0.57], { at: [x, h + 0.54, 1.11] })
      kit.box('roof', [0.56, 0.07, 0.83], { at: [x, h + 0.84, 1.08], turn: [0.14, 0, 0] })
      kit.box('glass', [0.3, 0.35, 0.04], { at: [x, h + 0.54, 1.398], bevel: 0 })
    }
  }, seed)
}

export function carriage() {
  return build(LOOKS, (kit) => {
    kit.box('oak', [0.2, 0.14, 1.13], { at: [0, 0.213, -0.36], turn: [-0.25, 0, 0] })
    for (const x of [-0.144, 0.144]) {
      kit.box('oak', [0.07, 0.15, 0.65], { at: [x, 0.334, -0.13], turn: [0.13, 0, 0] })
      kit.box('iron', [0.08, 0.175, 0.045], { at: [x, 0.365, 0.024] })
    }
    kit.within({ at: [0, 0.424, 0.11], turn: [Math.PI / 2 - 0.12, 0, 0] }, () => {
      kit.lathe('bronze', [
        [0, -0.65], [0.04, -0.64], [0.036, -0.59], [0.125, -0.55], [0.135, -0.5], [0.11, -0.48],
        [0.082, 0.43], [0.104, 0.49], [0.104, 0.54], [0.061, 0.54], [0.061, 0.42],
      ])
      kit.drum('recess', 0.061, 0.061, 0.04, { at: [0, 0.42, 0] })
      for (const y of [-0.39, -0.13, 0.28]) kit.ring('bronze', 0.097 - y * 0.034, 0.01, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })
    })
  })
}

export function wheels() {
  return build(LOOKS, (kit) => {
    kit.drum('iron', 0.045, 0.045, 0.7, { turn: [0, 0, Math.PI / 2], segments: 12 })
    for (const x of [-0.267, 0.267]) {
      kit.within({ at: [x, 0, 0], turn: [0, Math.PI / 2, 0] }, () => {
        // Bend the oak grain along the wheel. The iron tyre wraps across it.
        const rim = new TorusGeometry(0.254, 0.028, 12, 56)
        const uv = rim.getAttribute('uv')
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.028 * circle, uv.getX(i) * 2 * LOOKS.oak.tile)
        kit.shape('oak', rim)
        kit.ring('iron', 0.28, 0.012)
        for (let i = 0; i < 6; i++) kit.box('oak', [0.022, 0.5, 0.028], { turn: [0, 0, i * Math.PI / 6], bevel: 0.004 })
      })
    }
  })
}
