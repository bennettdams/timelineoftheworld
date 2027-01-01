import { CylinderGeometry, PlaneGeometry } from 'three'
import { build, type Kit } from '../../scene/kit'
import type { SurfaceLook } from '../../scene/Surface'

/** One unit is about a metre. The camera looks along -z, the statue stands at -x and the door at +x. */
export const LOOKS = {
  floor: { material: 'marble', tile: 2.6, tint: '#f1c99b' },
  inlay: { material: 'marble', tile: 1.6, tint: '#b4583e' },
  marble: { material: 'marble', tile: 1.7, tint: '#f3dfc7' },
  bench: { material: 'marble', tile: 1.9, tint: '#dac0b4' },
  plaster: { material: 'plaster', tile: 2.6, tint: '#edbd91' },
  dado: { material: 'plaster', tile: 2.1, tint: '#c4553c' },
  recess: { tile: 1.8, tint: '#7a5570' },
  cut: { tile: 1.4, tint: '#d99b78' },
  roof: { material: 'clay', tile: 1.7, tint: '#d67d58' },
  gold: { material: 'bronze', tile: 0.6, tint: '#eca236' },
  bronze: { material: 'bronze', tile: 0.7, tint: '#8d6a4a' },
  ground: { material: 'clay', tile: 3.6, tint: '#d2a385' },
  lawn: { tile: 3, tint: '#aab061' },
  oak: { material: 'oak', grain: 'v', tile: 1.15, tint: '#9b5836' },
} satisfies Record<string, SurfaceLook>

type HallKit = Kit<keyof typeof LOOKS>

export const LEFT = -9
export const RIGHT = 9
export const BACK = -6
const BAYS = 7
const BAY_WIDTH = (RIGHT - LEFT - 0.5) / BAYS
const bayCentre = (i: number) => (i + 0.5 - BAYS / 2) * BAY_WIDTH
export const WINDOW = { centres: [0, 2, 4].map(bayCentre), y: 3.7, width: 1.15, height: 2.1, depth: 0.4, crossbar: 0.43 }
const FRONT = 5.6
const HEIGHT = 6.6
/** Half the width of the door, which is centred on z = 0. */
const DOOR = 1.75

const TIERS = 4
const TIER = { first: -2.5, depth: 0.85, height: 0.42 }

/** Where each row of the far seats begins, from the floor up. */
export const rowZ = (row: number) => TIER.first - row * TIER.depth + 0.08
export const NEAR_ROW = 4.25

/** How high someone stands at this depth of the hall: on the floor, or on one of the steps. */
export const floorAt = (x: number, z: number) =>
  x < LEFT || x > 8 ? 0 : Math.min(TIERS - 1, Math.max(0, (TIER.first - z) / TIER.depth + 0.09)) * TIER.height

export const STATUE = { x: -7.75, z: 0, half: 0.75, top: 1.25 }
export const CHAIR = { x: -5.85, z: 0 }
export const DAIS = { offset: 0.14, width: 1.65, depth: 1.4, height: 0.1 }

function column(kit: HallKit, x: number, z: number, height: number, radius = 0.3) {
  kit.box('marble', [radius * 2.9, 0.16, radius * 2.9], { at: [x, 0.08, z] })
  kit.lathe('marble', [[0, 0.16], [radius * 1.3, 0.16], [radius * 1.34, 0.26], [radius * 1.05, 0.34], [radius, 0.42], [radius * 0.84, height - 0.4], [radius * 1.2, height - 0.2], [0, height - 0.2]], { at: [x, 0, z], segments: 14 })
  kit.box('marble', [radius * 2.8, 0.2, radius * 2.8], { at: [x, height - 0.1, z] })
}

/** Pilasters, panels and a cornice along a wall that runs in x and faces +z. */
function wallFace(kit: HallKit, length: number) {
  kit.box('dado', [length, 1.5, 0.07], { at: [0, 0.75, 0.03], bevel: 0 })
  kit.box('marble', [length, 0.13, 0.16], { at: [0, 1.55, 0.06], bevel: 0.02 })
  kit.box('marble', [length, 0.3, 0.42], { at: [0, HEIGHT - 0.42, 0.14] })
  kit.box('dado', [length, 0.34, 0.05], { at: [0, HEIGHT - 0.95, 0.02], bevel: 0 })
  for (let i = 0; i <= BAYS; i++) {
    const x = bayCentre(i) - BAY_WIDTH / 2
    kit.box('marble', [0.42, HEIGHT - 0.6, 0.17], { at: [x, (HEIGHT - 0.6) / 2, 0.07] })
    kit.box('marble', [0.58, 0.22, 0.26], { at: [x, HEIGHT - 0.7, 0.1] })
    if (i === BAYS) continue
    const middle = bayCentre(i)
    if (WINDOW.centres.includes(middle)) {
      kit.box('marble', [0.07, WINDOW.height, 0.14], { at: [middle, WINDOW.y, 0] })
      kit.box('marble', [WINDOW.width, 0.07, 0.14], { at: [middle, WINDOW.y + WINDOW.crossbar, 0] })
    } else {
      kit.box('recess', [WINDOW.width, WINDOW.height, 0.05], { at: [middle, WINDOW.y, 0.02], bevel: 0 })
    }
    for (const side of [-1, 1]) kit.box('marble', [0.11, 2.2, 0.14], { at: [middle + side * 0.62, 3.7, 0.04], bevel: 0.015 })
    kit.box('marble', [1.55, 0.14, 0.24], { at: [middle, 4.86, 0.06], bevel: 0.02 })
    kit.box('marble', [1.45, 0.1, 0.2], { at: [middle, 2.6, 0.06], bevel: 0.02 })
  }
}

export function hall() {
  return build(LOOKS, (kit) => {
    const depth = FRONT - BACK
    const middle = (FRONT + BACK) / 2
    const length = RIGHT - LEFT
    // The floor lies on a plinth, so the cut edge at the front reads as a model.
    kit.box('cut', [length + 0.9, 0.5, depth + 0.5], { at: [0, -0.31, middle], bevel: 0.02 })
    kit.box('floor', [length, 0.12, depth], { at: [0, -0.06, middle], bevel: 0 })
    for (const z of [-1.55, 1.55]) kit.box('inlay', [length - 1, 0.02, 0.16], { at: [0, 0.006, z], bevel: 0 })
    for (let i = 0; i < 6; i++) {
      kit.within({ at: [-4.2 + i * 2.25, 0.006, 0], turn: [0, Math.PI / 4, 0] }, () => {
        kit.box('inlay', [1.15, 0.02, 1.15], { bevel: 0 })
        kit.box('marble', [0.62, 0.03, 0.62], { bevel: 0 })
      })
    }

    // Build the far wall around the openings so the reveals and the window bars cast real shadows.
    const bottom = WINDOW.y - WINDOW.height / 2
    const top = WINDOW.y + WINDOW.height / 2
    const wall = (left: number, right: number, low: number, high: number) =>
      kit.box('plaster', [right - left, high - low, WINDOW.depth], { at: [(left + right) / 2, (low + high) / 2, BACK - WINDOW.depth / 2], bevel: 0 })
    wall(LEFT - 0.4, RIGHT + 0.4, 0, bottom)
    wall(LEFT - 0.4, RIGHT + 0.4, top, HEIGHT)
    let start = LEFT - 0.4
    for (const x of WINDOW.centres) {
      wall(start, x - WINDOW.width / 2, bottom, top)
      start = x + WINDOW.width / 2
    }
    wall(start, RIGHT + 0.4, bottom, top)
    kit.within({ at: [0, 0, BACK] }, () => wallFace(kit, length))
    // Behind the statue
    kit.box('plaster', [0.4, HEIGHT, depth], { at: [LEFT - 0.2, HEIGHT / 2, middle] })
    kit.within({ at: [LEFT, 0, middle], turn: [0, Math.PI / 2, 0] }, () => {
      kit.box('dado', [depth, 1.5, 0.07], { at: [0, 0.75, 0.03], bevel: 0 })
      kit.box('marble', [depth, 0.13, 0.16], { at: [0, 1.55, 0.06], bevel: 0.02 })
      kit.box('marble', [depth, 0.3, 0.42], { at: [0, HEIGHT - 0.42, 0.14] })
      for (const x of [-5.4, -2.3, 1.9, 5.3]) kit.box('marble', [0.42, HEIGHT - 0.6, 0.17], { at: [x, (HEIGHT - 0.6) / 2, 0.07] })
    })
    // The niche that frames the statue
    kit.box('recess', [0.06, 4.1, 2.5], { at: [LEFT + 0.03, 2.05, 0], bevel: 0 })
    kit.drum('recess', 1.25, 1.25, 0.06, { at: [LEFT + 0.03, 4.1, 0], turn: [0, 0, Math.PI / 2], bevel: 0 })
    kit.ring('marble', 1.34, 0.12, { at: [LEFT + 0.08, 4.1, 0], turn: [0, Math.PI / 2, 0], arc: Math.PI })
    for (const side of [-1, 1]) kit.box('marble', [0.24, 4.1, 0.24], { at: [LEFT + 0.08, 2.05, side * 1.34] })
    // Door wall
    for (const [from, to] of [[BACK, -DOOR], [DOOR, FRONT]]) {
      kit.box('plaster', [0.4, HEIGHT, to - from], { at: [RIGHT + 0.2, HEIGHT / 2, (from + to) / 2] })
      kit.box('dado', [0.07, 1.5, to - from], { at: [RIGHT - 0.03, 0.75, (from + to) / 2], bevel: 0 })
      kit.box('marble', [0.16, 0.13, to - from], { at: [RIGHT - 0.06, 1.55, (from + to) / 2], bevel: 0.02 })
    }
    kit.box('plaster', [0.4, HEIGHT - 4.3, DOOR * 2], { at: [RIGHT + 0.2, (HEIGHT + 4.3) / 2, 0] })
    kit.box('marble', [0.42, 0.3, depth], { at: [RIGHT - 0.14, HEIGHT - 0.42, middle] })
    for (const side of [-1, 1]) kit.box('marble', [0.62, 4.3, 0.32], { at: [RIGHT + 0.2, 2.15, side * (DOOR + 0.1)] })
    kit.box('marble', [0.7, 0.4, DOOR * 2 + 0.9], { at: [RIGHT + 0.2, 4.46, 0] })
    // Doors, folded back against the outside
    for (const side of [-1, 1]) {
      kit.box('oak', [0.1, 4.05, 1.6], { at: [RIGHT + 0.52, 2.05, side * (DOOR + 1.02)] })
      for (const y of [0.7, 2.05, 3.4]) kit.box('bronze', [0.05, 0.12, 1.5], { at: [RIGHT + 0.59, y, side * (DOOR + 1.02)], bevel: 0.01 })
    }
    // The walls are cut open at the top as well
    kit.box('cut', [length + 0.8, 0.07, 0.42], { at: [0, HEIGHT + 0.03, BACK - 0.2], bevel: 0 })
    for (const x of [LEFT - 0.2, RIGHT + 0.2]) {
      kit.box('cut', [0.42, 0.07, depth], { at: [x, HEIGHT + 0.03, middle], bevel: 0 })
      kit.box('cut', [0.42, HEIGHT, 0.05], { at: [x, HEIGHT / 2, FRONT + 0.01], bevel: 0 })
    }

    // Seats: each step is the bench for the row in front of it
    for (let row = 0; row < TIERS; row++) {
      const front = TIER.first - row * TIER.depth
      const h = TIER.height * (row + 1)
      kit.box('bench', [14.2, h, front - BACK], { at: [0.9, h / 2, (front + BACK) / 2], bevel: 0.03, shade: 0.94 + row * 0.03 })
      kit.box('marble', [14.26, 0.07, 0.2], { at: [0.9, h - 0.03, front - 0.06], bevel: 0.02 })
    }
    kit.box('bench', [8.4, TIER.height, 0.55], { at: [3.5, TIER.height / 2, NEAR_ROW + 0.36], bevel: 0.03 })
    kit.box('marble', [8.5, 0.07, 0.65], { at: [3.5, TIER.height, NEAR_ROW + 0.36], bevel: 0.02 })

    // Caesar's chair
    kit.within({ at: [CHAIR.x, 0, CHAIR.z] }, () => {
      kit.box('marble', [DAIS.width, DAIS.height, DAIS.depth], { at: [DAIS.offset, DAIS.height / 2, 0] })
      kit.box('gold', [0.72, 0.1, 0.84], { at: [0, 0.5, 0] })
      kit.box('dado', [0.62, 0.07, 0.72], { at: [0.02, 0.57, 0] })
      for (const x of [-0.29, 0.29]) for (const z of [-0.35, 0.35]) kit.lathe('gold', [[0, 0.1], [0.07, 0.1], [0.035, 0.2], [0.055, 0.32], [0.035, 0.46], [0, 0.46]], { at: [x, 0, z], segments: 8 })
      kit.box('gold', [0.09, 0.48, 0.8], { at: [-0.36, 0.75, 0] })
      kit.drum('gold', 0.4, 0.4, 0.09, { at: [-0.36, 0.99, 0], turn: [0, 0, Math.PI / 2] })
      for (const z of [-0.38, 0.38]) {
        kit.box('gold', [0.68, 0.07, 0.08], { at: [-0.015, 0.84, z] })
        kit.drum('gold', 0.036, 0.044, 0.31, { at: [0.268, 0.681, z], segments: 8 })
      }
    })
  }, 44)
}

export function pedestal() {
  return build(LOOKS, (kit) => {
    const size = STATUE.half * 2
    kit.within({ at: [STATUE.x, 0, STATUE.z] }, () => {
      kit.box('marble', [size, 0.2, size], { at: [0, 0.1, 0] })
      kit.box('bench', [size - 0.25, STATUE.top - 0.3, size - 0.25], { at: [0, STATUE.top / 2, 0] })
      kit.box('marble', [size - 0.05, 0.16, size - 0.05], { at: [0, STATUE.top - 0.08, 0] })
      kit.box('bronze', [0.03, 0.42, 0.85], { at: [STATUE.half - 0.12, 0.68, 0], bevel: 0.01 })
      // Support behind the leg, as marble statues need
      kit.drum('bench', 0.14, 0.2, 1.1, { at: [-0.12, STATUE.top + 0.5, -0.36], segments: 9 })
    })
  }, 48)
}

/** Portico, garden and the theatre at its far end. */
export function outside() {
  return build(LOOKS, (kit) => {
    const ground = new PlaneGeometry(260, 220).rotateX(-Math.PI / 2)
    const uv = ground.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 260, uv.getY(i) * 220)
    kit.shape('ground', ground, { at: [20, -0.55, -20], shade: 1 })
    // Covered walk in front of the hall
    kit.box('marble', [5.4, 0.5, 26], { at: [RIGHT + 3.1, -0.27, -2.5] })
    kit.box('floor', [5, 0.04, 25.6], { at: [RIGHT + 3, 0.0, -2.5], bevel: 0 })
    for (const step of [1, 2]) kit.box('marble', [0.45, 0.5 - step * 0.15, 26], { at: [RIGHT + 5.6 + step * 0.42, -0.3 - step * 0.07, -2.5] })
    for (const z of [-14.2, -11.2, -8.2, -5.2, -2.2, 2.2, 5.2]) column(kit, RIGHT + 4.7, z, 4.6)
    kit.box('marble', [0.8, 0.42, 20.6], { at: [RIGHT + 4.7, 4.8, -4.5] })
    kit.box('roof', [5, 0.16, 9.2], { at: [RIGHT + 2.75, 5.3, -10.2], turn: [0, 0, -0.1] })
    // The far side of the garden colonnade
    for (let i = 0; i < 12; i++) column(kit, 18 + i * 3.1, -15.5, 4.2, 0.27)
    kit.box('marble', [36, 0.4, 0.8], { at: [35, 4.4, -15.5] })
    kit.box('roof', [36.5, 0.16, 3.8], { at: [35, 5, -17], turn: [0.16, 0, 0] })
    kit.box('plaster', [36, 4.4, 0.3], { at: [35, 1.9, -18.7], bevel: 0 })
    kit.box('lawn', [32, 0.08, 8], { at: [34, -0.52, -8.6], bevel: 0 })
    kit.box('lawn', [32, 0.08, 8], { at: [34, -0.52, 6.5], bevel: 0 })

    // Theatre of Pompey, seen from behind its stage
    kit.within({ at: [66, -0.6, -10] }, () => {
      kit.box('plaster', [6, 13, 44], { at: [0, 6.5, 0], bevel: 0 })
      for (let floor = 0; floor < 3; floor++) {
        kit.box('marble', [6.8, 0.6, 45], { at: [0, 4.2 * (floor + 1), 0], bevel: 0 })
        for (let i = -8; i <= 8; i++) kit.box('recess', [0.3, 2.7, 1.3], { at: [-3, 4.2 * floor + 2, i * 2.5], bevel: 0 })
      }
      kit.shape('plaster', new CylinderGeometry(24, 24, 16, 40, 1, false, 0, Math.PI), { at: [3, 8, 0], shade: 0.95 })
      kit.box('marble', [7, 5, 6], { at: [22, 18.5, 0], bevel: 0 })
      kit.box('roof', [8, 0.8, 7], { at: [22, 21.3, 0], bevel: 0 })
    })

    // The round temple that stands behind the hall
    kit.within({ at: [-19, -0.6, -15] }, () => {
      kit.drum('marble', 5.1, 5.4, 1.4, { at: [0, 0.7, 0] })
      kit.drum('plaster', 3.1, 3.1, 6, { at: [0, 4.4, 0] })
      for (let i = 0; i < 16; i++) {
        const turn = (i / 16) * Math.PI * 2
        kit.drum('marble', 0.26, 0.32, 6, { at: [Math.sin(turn) * 4.4, 4.4, Math.cos(turn) * 4.4], segments: 10 })
      }
      kit.drum('marble', 4.9, 4.9, 0.7, { at: [0, 7.7, 0] })
      kit.lathe('roof', [[5.1, 8.05], [2.6, 9.4], [0.4, 10.1], [0, 10.2]], { segments: 32 })
    })
    // Roofs of the city, small enough to disappear in the haze
    for (const [x, z, w, h, d] of [
      [-33, -26, 11, 7, 8], [-20, -38, 13, 9, 9], [-6, -30, 9, 6, 7], [5, -40, 14, 10, 9], [-46, -14, 9, 8, 13],
      [-40, 4, 8, 6, 9], [20, -47, 12, 8, 9], [-34, 16, 9, 5, 8], [38, -44, 15, 9, 8], [-58, -34, 14, 11, 12],
    ]) {
      kit.box('plaster', [w, h, d], { at: [x, h / 2 - 0.6, z], bevel: 0 })
      for (const side of [-1, 1]) kit.box('roof', [w + 0.7, 0.3, d * 0.58], { at: [x, h - 0.6 + d * 0.13, z + side * d * 0.26], turn: [side * 0.48, 0, 0], bevel: 0 })
      for (let i = 0; i < Math.floor(w / 2.4); i++) kit.box('recess', [0.8, 1.3, 0.1], { at: [x - w / 2 + 1.5 + i * 2.4, h - 3, z + d / 2 + 0.04], bevel: 0 })
    }
  }, 49)
}
