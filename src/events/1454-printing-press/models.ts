import { CatmullRomCurve3, PlaneGeometry, Vector3 } from 'three'
import { build, type Kit } from '../../scene/kit'
import type { SurfaceLook } from '../../scene/Surface'
import { BAR, BED, CASE, FORME, LINE, PILE, POT, ROOM, SHEET } from './story'

const oak = { material: 'oak', grain: 'v', tile: 1.25 } as const
export const LOOKS = {
  oak: { ...oak, tint: '#a3582c' },
  walnut: { ...oak, tint: '#955032' },
  sill: { ...oak, tint: '#40696b' },
  darkOak: { ...oak, tint: '#593632' },
  pale: { ...oak, tint: '#d29954' },
  planks: { ...oak, tile: 1.85, tint: '#bf8961' },
  plaster: { material: 'plaster', tile: 2.3, tint: '#e2d9be' },
  dado: { material: 'plaster', tile: 1, tint: '#d99a6c' },
  brick: { material: 'brick', tile: 1.3, tint: '#cf7a5a' },
  slate: { material: 'slate', tile: 3, tint: '#7d7f9f' },
  roof: { material: 'clay', tile: 1, tint: '#c77763' },
  sandstone: { material: 'plaster', tile: 1, tint: '#d99a86' },
  stone: { material: 'plaster', tile: 1, tint: '#cbbba9' },
  pane: { material: 'glass', tile: 1, tint: '#a4d5e6' },
  iron: { material: 'iron', tile: 1, tint: '#3c3640' },
  steel: { material: 'iron', tile: 1, tint: '#b4b6c2' },
  copper: { material: 'bronze', tile: 1, tint: '#d5794c' },
  brass: { material: 'bronze', tile: 1, tint: '#ecaa4a' },
  lead: { material: 'iron', tile: 1, tint: '#9b9caf' },
  ink: { material: 'ink', tile: 1, tint: '#2b2530' },
  leather: { material: 'leather', tile: 1, tint: '#8d5836' },
  paper: { material: 'paper', tile: 1, tint: '#fbedd0' },
  parchment: { material: 'paper', tile: 1, tint: '#e8cb98' },
  rope: { tile: 1, tint: '#c9a673' },
  red: { tile: 1, tint: '#a8433a' },
  green: { tile: 1, tint: '#5f7a55' },
  dark: { tile: 1, tint: '#33222a' },
  ground: { tile: 1, tint: '#9fafa9' },
} satisfies Record<string, SurfaceLook>

type Look = keyof typeof LOOKS
const make = (shape: (kit: Kit<Look>) => void, seed: number) => build(LOOKS, shape, seed)

export const HEAD_BEAM = 2.48

/** Everything on the press that stands still. */
export const pressBody = () => make((kit) => {
  for (const side of [-1, 1]) {
    kit.box('oak', [0.46, 0.26, 2.1], { at: [side * 1.16, 0.13, 0], bevel: 0.04 })
    kit.box('walnut', [0.39, 3.2, 0.56], { at: [side * 1.16, 1.75, 0], bevel: 0.035, shade: 0.98 })
    for (const end of [-1, 1]) kit.box('darkOak', [0.16, 0.86, 0.16], { at: [side * 1.16, 0.55, end * 0.52], turn: [end * -0.72, 0, 0] })
    // Bound feet, iron straps and pin heads pick out the load-bearing joints.
    for (const y of [0.32, 2.48, 3.09]) {
      kit.box('iron', [0.413, 0.14, 0.597], { at: [side * 1.16, y, 0], bevel: 0.016 })
      kit.drum('brass', 0.055, 0.062, 0.055, { at: [side * 1.16, y, 0.304], turn: [Math.PI / 2, 0, 0], segments: 10 })
    }
    kit.box('darkOak', [0.5, 0.15, 0.628], { at: [side * 1.16, 3.254, 0], bevel: 0.025 })
    kit.box('pale', [0.045, 1.61, 0.019], { at: [side * 1.16, 1.48, 0.281], bevel: 0.008 })
    // Rails for the bed
    kit.box('pale', [0.13, 0.11, 3.7], { at: [side * 0.56, 0.75, 1.05] })
    kit.box('darkOak', [0.15, 0.7, 0.15], { at: [side * 0.56, 0.35, 2.72] })
    kit.box('oak', [0.135, 0.148, 1.04], { at: [side * 0.56, 0.388, 2.34], turn: [-0.71, 0, 0] })
    kit.box('iron', [0.162, 0.094, 0.158], { at: [side * 0.56, 0.084, 2.72] })
  }
  kit.box('oak', [2.1, 0.3, 0.44], { at: [0, 0.55, 0] })
  kit.box('darkOak', [1.3, 0.11, 0.13], { at: [0, 0.32, 2.72] })
  // The screw turns in this beam
  kit.box('oak', [2.2, 0.44, 0.5], { at: [0, HEAD_BEAM, 0], bevel: 0.04, shade: 0.92 })
  kit.box('oak', [3.05, 0.34, 0.66], { at: [0, 3.38, 0], bevel: 0.05 })
  kit.box('darkOak', [2.65, 0.1, 0.56], { at: [0, 3.6, 0], bevel: 0.03 })
  kit.box('pale', [2.91, 0.045, 0.684], { at: [0, 3.484, 0] })
  for (const y of [2.236, 2.72]) kit.drum('iron', 0.246, 0.25, 0.086, { at: [0, y, 0], bevel: 0.013 })
  kit.box('darkOak', [1.84, 0.073, 0.062], { at: [0, HEAD_BEAM - 0.121, 0.234] })
  // Two arms that keep the platen level
  for (const side of [-1, 1]) kit.box('darkOak', [0.1, 0.72, 0.1], { at: [side * 0.42, 1.98, -0.16] })
  // A prop for the open frame
  for (const side of [-1, 1]) kit.box('darkOak', [0.1, 0.92, 0.1], { at: [side * 0.6, 0.44, 4.02], turn: [0.1, 0, side * 0.08] })
  kit.box('pale', [1.5, 0.09, 0.12], { at: [0, 0.89, 4.02] })
}, 11)

/** The screw, its box and the bar turn together. The origin is the axis at the height of the bar. */
export const screw = () => make((kit) => {
  kit.drum('pale', 0.138, 0.138, 1.65, { at: [0, 0.843, 0], segments: 18 })
  const thread = new CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => {
    const turn = i * 0.42
    return new Vector3(Math.sin(turn) * 0.147, 0.248 + i * 0.0118, Math.cos(turn) * 0.147)
  }))
  kit.tube('walnut', thread, 0.043, { segments: 260, sides: 6 })
  kit.drum('brass', 0.206, 0.206, 0.08, { at: [0, 0.16, 0] })
  kit.drum('oak', 0.19, 0.17, 0.27, { bevel: 0.03 })
  kit.drum('iron', 0.18, 0.18, 0.06, { at: [0, -0.15, 0] })
  kit.drum('iron', 0.08, 0.08, 0.3, { at: [0, 0, 0.298], turn: [Math.PI / 2, 0, 0] })
  kit.lathe('pale', [[0, 0], [0.061, 0], [0.061, 0.5], [0.066, BAR.length - 0.4], [0.075, BAR.length - 0.3], [0.066, BAR.length - 0.05], [0, BAR.length]], { turn: [Math.PI / 2, 0, 0], segments: 12 })
}, 12)

/** The flat block that presses. The origin is its underside. */
export const platen = () => make((kit) => {
  kit.box('iron', [1.53, 0.054, 1.39], { at: [0, 0.027, 0], bevel: 0.01 })
  kit.box('darkOak', [1.5, 0.17, 1.36], { at: [0, 0.085, 0], bevel: 0.03, shade: 1.12 })
  kit.box('oak', [0.62, 0.09, 0.62], { at: [0, 0.21, 0] })
  kit.drum('iron', 0.11, 0.15, 0.1, { at: [0, 0.27, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) kit.ring('iron', 0.045, 0.014, { at: [x * 0.6, 0.2, z * 0.52], segments: 14 })
}, 13)

/** The bed: a tray with a flat stone, and wooden blocks that lock the type in place. */
export const bed = () => make((kit) => {
  const x = FORME.width / 2
  const z = FORME.length / 2
  kit.box('oak', [1.86, 0.08, 1.66], { at: [0, 0.85, 0] })
  for (const side of [-1, 1]) {
    kit.box('oak', [0.08, 0.2, 1.66], { at: [side * 0.89, 0.94, 0] })
    kit.box('oak', [1.86, 0.2, 0.08], { at: [0, 0.94, side * 0.79] })
    kit.box('pale', [0.13, 0.13, 1.5], { at: [side * (x + 0.075), 1.03, 0], bevel: 0.012 })
    kit.box('pale', [FORME.width, 0.13, 0.11], { at: [0, 1.03, side * (z + 0.065)], bevel: 0.012 })
    kit.box('iron', [0.04, 0.05, 0.5], { at: [side * 0.95, 0.97, 0.1] })
    for (const end of [-1, 1]) kit.box('iron', [0.12, 0.05, 0.1], { at: [side * 0.6, BED.hingeY - 0.05, end * 0.82] })
  }
  kit.box('stone', [1.72, 0.08, 1.52], { at: [0, 0.93, 0], bevel: 0.01, shade: 0.9 })
}, 14)

/** Lies flat over the type when closed. It turns on the origin and reaches to -z. */
export const frame = () => make((kit) => {
  const length = SHEET.length + 0.16
  for (const side of [-1, 1]) kit.box('pale', [0.08, 0.06, length], { at: [side * (SHEET.width / 2 + 0.05), 0.035, -length / 2] })
  for (const z of [-0.04, -length + 0.04]) kit.box('pale', [SHEET.width + 0.18, 0.06, 0.08], { at: [0, 0.035, z] })
  kit.box('parchment', [SHEET.width + 0.04, 0.02, length - 0.1], { at: [0, 0.03, -length / 2], bevel: 0 })
  kit.box('iron', [0.1, 0.04, 0.16], { at: [0.62, 0.05, -length - 0.04] })
}, 15)

/** Sloping drawers for the type, open towards the press. */
export const typeCase = () => make((kit) => {
  kit.within({ at: CASE }, () => {
    for (const z of [-1.1, 1.1]) {
      kit.box('darkOak', [0.13, 1.1, 0.13], { at: [0.5, -0.87, z] })
      kit.box('darkOak', [0.13, 1.72, 0.13], { at: [-0.55, -0.56, z] })
      kit.box('darkOak', [1.1, 0.11, 0.1], { at: [0, -1.05, z] })
    }
    kit.box('darkOak', [0.1, 0.11, 2.2], { at: [-0.55, -0.9, 0] })
    kit.within({ turn: [0, 0, -0.52] }, () => {
      kit.box('oak', [1.5, 0.05, 2.6], { at: [0, -0.07, 0] })
      for (const x of [-0.74, 0, 0.74]) kit.box('pale', [0.06, 0.19, 2.6], { at: [x, 0, 0], bevel: 0.012 })
      for (const z of [-1.29, 1.29]) kit.box('pale', [1.5, 0.19, 0.06], { at: [0, 0, z], bevel: 0.012 })
      for (let i = 1; i < 8; i++) kit.box('pale', [1.48, 0.14, 0.03], { at: [0, 0, -1.29 + i * 0.3225], bevel: 0 })
      for (const x of [-0.37, 0.37]) kit.box('pale', [0.03, 0.14, 2.56], { at: [x, 0, 0], bevel: 0 })
      // Pieces of type in every compartment
      for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
        const spread = Math.sin(i * 12.9 + j * 78.2 + row * 37.7)
        kit.box('lead', [0.17, 0.055, 0.06], { at: [-0.555 + row * 0.37 + spread * 0.06, -0.025 + (j % 3) * 0.022, -1.13 + i * 0.3225 + (j - 2) * 0.045], turn: [0, spread * 1.4, spread * 0.2], bevel: 0.008 })
      }
    })
  })
}, 16)

/** Furnace and bench where letters are cast. */
export const foundry = () => make((kit) => {
  // Bench
  kit.box('pale', [1.75, 0.1, 1], { at: [4.05, 0.96, 0.92], bevel: 0.03 })
  for (const x of [3.32, 4.78]) for (const z of [0.55, 1.3]) kit.box('darkOak', [0.13, 0.92, 0.13], { at: [x, 0.46, z] })
  kit.box('darkOak', [1.5, 0.1, 0.08], { at: [4.05, 0.3, 1.3] })
  // Furnace
  kit.within({ at: [POT[0] + 0.03, 0, POT[2]] }, () => {
    kit.box('brick', [1, 0.94, 0.95], { at: [0, 0.47, 0], bevel: 0.03 })
    kit.box('stone', [1.1, 0.1, 1.05], { at: [0, 0.97, 0], bevel: 0.03 })
    // Wedge-shaped surround and a narrow grate frame the coals.
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI / 8
      kit.box('sandstone', [0.108, 0.108, 0.092], { at: [0.28 * Math.cos(a), 0.52 + 0.28 * Math.sin(a), 0.49], turn: [0, 0, a], bevel: 0.012 })
    }
    for (const side of [-1, 1]) kit.box('sandstone', [0.11, 0.39, 0.09], { at: [side * 0.28, 0.32, 0.49] })
    kit.box('iron', [0.61, 0.058, 0.166], { at: [0, 0.166, 0.544] })
    for (let i = -2; i <= 2; i++) kit.box('iron', [0.022, 0.164, 0.03], { at: [i * 0.092, 0.245, 0.56], bevel: 0.008 })
    kit.box('dark', [0.46, 0.36, 0.03], { at: [0, 0.34, 0.475], bevel: 0 })
    kit.drum('dark', 0.23, 0.23, 0.03, { at: [0, 0.52, 0.475], turn: [Math.PI / 2, 0, 0], bevel: 0 })
    kit.lathe('iron', [[0, 0], [0.22, 0.02], [0.3, 0.12], [0.31, 0.27], [0.35, 0.29], [0.35, 0.32], [0.27, 0.32], [0.26, 0.2]], { at: [0, 1, 0] })
  })
  // Three stages of one letter: the slabs that carry them lean on a rail.
  kit.box('oak', [0.98, 0.05, 0.16], { at: [3.72, 1.035, 1.25], bevel: 0.01 })
  for (const [name, x] of [['steel', 3.42], ['copper', 3.74]] as const) kit.box(name, [0.25, 0.32, 0.1], { at: [x, 1.2, 1.22], turn: [-0.2, 0, 0], bevel: 0.02, shade: 1 })
  // Cast letters, waiting to go in the case
  for (let i = 0; i < 7; i++) kit.box('lead', [0.075, 0.2, 0.075], { at: [4.74 - (i % 4) * 0.11, 1.11, 1.12 + Math.floor(i / 4) * 0.13], turn: [0, i * 0.4, 0], bevel: 0.012 })
}, 17)

/** The tool letters are cast in, in two halves. `side` is -1 or 1. */
export const mould = (side: number) => make((kit) => {
  kit.box('oak', [0.19, 0.25, 0.34], { at: [side * 0.15, 0.125, 0], bevel: 0.025 })
  kit.box('iron', [0.05, 0.27, 0.3], { at: [side * 0.055, 0.135, 0], bevel: 0.01 })
}, 18 + side)

/** The bowl is at the origin. The handle reaches back to the caster. */
export const ladle = () => make((kit) => {
  kit.lathe('iron', [[0, -0.07], [0.06, -0.06], [0.1, 0], [0.11, 0.03], [0.09, 0.03], [0.07, -0.02]], { segments: 14 })
  kit.tube('iron', new CatmullRomCurve3([new Vector3(0.06, 0.02, -0.07), new Vector3(0.14, 0.055, -0.2), new Vector3(0.226, 0.074, -0.34)]), 0.018, { segments: 12, sides: 6 })
  kit.tube('oak', new CatmullRomCurve3([new Vector3(0.211, 0.072, -0.32), new Vector3(0.344, 0.088, -0.52)]), 0.034, { segments: 4, sides: 8 })
}, 20)

/** A wool-filled leather ball on a handle. The origin is where the hand holds it. */
export const inkBall = () => make((kit) => {
  kit.lathe('oak', [[0, -0.12], [0.075, -0.12], [0.045, -0.04], [0.04, 0.06], [0.052, 0.1], [0, 0.12]], { segments: 12 })
  kit.lathe('leather', [[0.1, -0.24], [0.17, -0.21], [0.15, -0.14], [0.07, -0.11], [0, -0.1]], { segments: 18 })
  kit.lathe('ink', [[0, -0.33], [0.09, -0.32], [0.15, -0.28], [0.172, -0.215]], { segments: 18, shade: 1 })
}, 21)

export const composingStick = () => make((kit) => {
  kit.box('pale', [0.1, 0.035, 0.52], { at: [0.03, 0.04, 0] })
  kit.box('pale', [0.03, 0.11, 0.52], { at: [0.08, 0.08, 0], bevel: 0.008 })
  for (let i = 0; i < 6; i++) kit.box('lead', [0.06, 0.1, 0.05], { at: [0.03, 0.1, -0.2 + i * 0.056], bevel: 0.008 })
}, 22)

export const furniture = () => make((kit) => {
  // Table with ink
  kit.within({ at: [-2.75, 0, 2.95] }, () => {
    kit.box('oak', [0.95, 0.09, 0.85], { at: [0, 0.86, 0], bevel: 0.025 })
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box('darkOak', [0.1, 0.84, 0.1], { at: [x * 0.37, 0.42, z * 0.32] })
    kit.box('stone', [0.62, 0.06, 0.6], { at: [0.1, 0.93, 0] })
    kit.drum('ink', 0.21, 0.23, 0.02, { at: [0.12, 0.965, 0], bevel: 0.006, scale: [1, 1, 0.86] })
    kit.lathe('red', [[0, 0], [0.1, 0], [0.13, 0.1], [0.09, 0.2], [0.11, 0.24], [0.08, 0.24], [0, 0.16]], { at: [-0.34, 0.905, -0.18], segments: 16 })
  })
  // Table with clean paper
  kit.within({ at: [PILE[0], 0, PILE[2]] }, () => {
    kit.box('oak', [1.3, 0.09, 1.2], { at: [0, 0.75, 0], bevel: 0.025 })
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box('darkOak', [0.11, 0.74, 0.11], { at: [x * 0.53, 0.37, z * 0.48] })
    for (let i = 0; i < 8; i++) kit.box('paper', [1.08, 0.026, 1.02], { at: [Math.sin(i * 4) * 0.012, 0.81 + i * 0.028, Math.cos(i * 7) * 0.012], turn: [0, Math.sin(i * 9) * 0.02, 0], bevel: 0, shade: i % 2 ? 0.9 : 1 })
  })
  // Shelf with bound books
  kit.within({ at: [-0.39, 0.486, 0] }, () => {
    kit.box('oak', [2.3, 0.09, 0.42], { at: [4.6, 2.02, ROOM.back + 0.24] })
    for (const x of [3.7, 5.5]) kit.box('darkOak', [0.09, 0.3, 0.3], { at: [x, 1.84, ROOM.back + 0.18], turn: [0.5, 0, 0] })
    const books: [Look, number, number][] = [['red', 0.16, 0.5], ['leather', 0.2, 0.56], ['green', 0.13, 0.46], ['leather', 0.17, 0.52], ['parchment', 0.14, 0.49]]
    let x = 3.7
    for (const [name, width, height] of books) {
      kit.box(name, [width, height, 0.36], { at: [x + width / 2, 2.07 + height / 2, ROOM.back + 0.26], bevel: 0.02 })
      for (const y of [0.13, 0.36]) kit.box('brass', [width + 0.008, 0.02, 0.03], { at: [x + width / 2, 2.07 + y, ROOM.back + 0.43], bevel: 0 })
      x += width + 0.015
    }
    for (let i = 0; i < 3; i++) kit.box((['green', 'red', 'leather'] as const)[i], [0.56 - i * 0.05, 0.12, 0.36], { at: [5.25, 2.13 + i * 0.12, ROOM.back + 0.26], turn: [0, i * 0.12 - 0.1, 0], bevel: 0.02 })
  })
  // Barrel and firewood by the furnace
  kit.lathe('oak', [[0, 0], [0.3, 0], [0.37, 0.38], [0.31, 0.78], [0.27, 0.78], [0.26, 0.7], [0, 0.7]], { at: [5.95, 0, -2.3] })
  for (const [y, r] of [[0.16, 0.342], [0.6, 0.35]]) kit.drum('iron', r, r, 0.06, { at: [5.95, y, -2.3] })
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) kit.drum('darkOak', 0.1, 0.1, 0.85, { at: [4.2 + i * 0.21 + row * 0.105, 0.1 + row * 0.18, -2.45], turn: [Math.PI / 2, 0, 0], segments: 9 })
  // Line for drying sheets
  kit.tube('rope', new CatmullRomCurve3([ROOM.left, ROOM.left / 2, 0, ROOM.right / 2, ROOM.right].map((at, i) => new Vector3(at, LINE.y + [0.12, 0.01, -0.02, 0.01, 0.12][i], LINE.z))), 0.022, { segments: 40, sides: 6 })
}, 23)

const centreX = (ROOM.left + ROOM.right) / 2
const backWindows = [-2.9, 2.15]
export const WINDOWS = { centres: backWindows.map(x => centreX + x), y: 2.21, width: 1.36, height: 1.36, depth: 0.3, crossbar: 0 }

/** The room is cut open towards the viewer and has no ceiling. */
export const room = () => make((kit) => {
  const { left, right, back, front, height } = ROOM
  const width = right - left
  const middle = (left + right) / 2
  const depth = front - back
  const centre = (front + back) / 2
  kit.box('dado', [width + 0.6, 0.35, depth + 0.3], { at: [middle, -0.2, centre], bevel: 0.03, shade: 0.8 })
  const boards = 21
  for (let i = 0; i < boards; i++) kit.box('planks', [width / boards - 0.014, 0.07, depth + 0.24], { at: [left + (i + 0.5) * (width / boards), -0.025, centre], bevel: 0.012 })

  const panel = (from: number, to: number, low: number, high: number) =>
    kit.box('plaster', [to - from, high - low, WINDOWS.depth], { at: [(from + to) / 2, (low + high) / 2, back - WINDOWS.depth / 2], bevel: 0, shade: 1 })
  const bottom = WINDOWS.y - WINDOWS.height / 2
  const top = bottom + WINDOWS.height
  panel(left - 0.3, right + 0.3, 0, bottom)
  panel(left - 0.3, right + 0.3, top, height)
  let start = left - 0.3
  for (const x of WINDOWS.centres) {
    panel(start, x - WINDOWS.width / 2, bottom, top)
    start = x + WINDOWS.width / 2
  }
  panel(start, right + 0.3, bottom, top)
  /** Beams on a wall along x, seen from +z. */
  const timber = (length: number, posts: number[], windows: number[], braces: [number, number][], glazed = true) => {
    for (const y of [0.12, 1.42, 3, height - 0.13]) kit.box('darkOak', [length, y === 0.12 ? 0.24 : 0.12, 0.12], { at: [0, y, 0.05], bevel: 0.015 })
    for (const x of posts) kit.box('darkOak', [0.22, height - 0.1, 0.15], { at: [x, height / 2, 0.055], bevel: 0.02 })
    for (const [x, lean] of braces) kit.box('darkOak', [0.15, 1.52, 0.09], { at: [x, 0.78, 0.05], turn: [0, 0, lean], bevel: 0.012 })
    for (const x of windows) {
      kit.box('sill', [1.68, 0.118, 0.29], { at: [x, 1.477, 0.128] })
      kit.box('sill', [1.62, 0.12, 0.212], { at: [x, 2.964, 0.1] })
      // Leaded diamonds under the centre crossbars.
      for (const sign of [-1, 1]) for (let i = -3; i <= 3; i++) {
        const offset = i * 0.34
        const diagonal = Math.SQRT2 * (1.36 - Math.abs(offset))
        kit.box('iron', [0.014, diagonal, 0.014], { at: [x + offset / 2, 2.21 + sign * offset / 2, 0.065], turn: [0, 0, sign * Math.PI / 4], bevel: 0 })
      }
      if (glazed) kit.box('pane', [1.36, 1.36, 0.04], { at: [x, 2.21, 0.03], bevel: 0, shade: 1.05 })
      for (const side of [-1, 1]) {
        kit.box('oak', [1.5, 0.1, 0.15], { at: [x, 2.21 + side * 0.7, 0.07] })
        kit.box('sill', [0.098, 1.46, 0.182], { at: [x + side * 0.714, 2.21, 0.074] })
      }
      kit.box('oak', [0.08, 1.4, 0.1], { at: [x, 2.21, 0.07] })
      kit.box('oak', [1.4, 0.08, 0.1], { at: [x, 2.21, 0.07] })
    }
  }
  kit.within({ at: [middle, 0, back] }, () => timber(width, [-width / 2 + 0.12, -4.15, -1.65, 0.95, 3.35, width / 2 - 0.12], backWindows, [[-5.2, -0.72], [-0.35, 0.72], [4.5, 0.72]], false))
  kit.box('plaster', [0.3, height, depth], { at: [left - 0.15, height / 2, centre], bevel: 0.01, shade: 0.97 })
  kit.within({ at: [left, 0, centre], turn: [0, Math.PI / 2, 0] }, () => timber(depth, [-depth / 2 + 0.12, -1.55, 1.75, depth / 2 - 0.12], [0.1], [[-2.7, 0.72], [2.85, -0.72]]))
  kit.box('plaster', [0.3, height, depth], { at: [right + 0.15, height / 2, centre], bevel: 0.01, shade: 0.97 })
  kit.within({ at: [right, 0, centre], turn: [0, -Math.PI / 2, 0] }, () => timber(depth, [-depth / 2 + 0.12, -1.6, 1.6, depth / 2 - 0.12], [], [[-2.7, 0.72], [2.7, -0.72]]))
  // Cut edges
  kit.box('dado', [width + 0.62, 0.06, 0.32], { at: [middle, height + 0.03, back - 0.15], bevel: 0 })
  for (const x of [left - 0.15, right + 0.15]) {
    kit.box('dado', [0.32, 0.06, depth], { at: [x, height + 0.03, centre], bevel: 0 })
    kit.box('dado', [0.32, height, 0.04], { at: [x, height / 2, front + 0.01], bevel: 0 })
  }
}, 24)

/** Mainz in the haze: gabled houses and the red sandstone cathedral. */
export const town = () => make((kit) => {
  const ground = new PlaneGeometry(260, 220).rotateX(-Math.PI / 2)
  const uv = ground.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 260, uv.getY(i) * 220)
  kit.shape('ground', ground, { at: [0, -0.4, -20], shade: 1 })
  for (const [x, z, w, h, d] of [
    [-25, -30, 6, 4.8, 7], [-32, -26, 6, 4.2, 7], [-40, -30, 7, 5.6, 8], [1, -33, 5.5, 4.4, 7], [8, -29, 5.5, 3.8, 7], [15, -32, 6.5, 5, 8],
    [22, -28, 6, 4.2, 7], [30, -32, 7, 5.4, 8], [-23, -13, 6, 4, 6], [-33, -9, 6, 4.8, 7], [23, -14, 6, 4.2, 6], [33, -9, 6, 4.8, 7], [-49, -24, 9, 6, 9], [40, -26, 9, 6, 9],
  ]) {
    kit.within({ at: [x, -0.4, z] }, () => {
      kit.box('plaster', [w, h, d], { at: [0, h / 2, 0], bevel: 0 })
      // The gable faces the street
      const slope = 1.02
      for (const side of [-1, 1]) kit.box(x % 2 ? 'roof' : 'slate', [w * 0.99, 0.22, d + 0.7], { at: [side * w * 0.255, h + w * 0.4, 0], turn: [0, 0, -side * slope], bevel: 0 })
      kit.drum('plaster', 0, w * 0.55, w * 0.8, { at: [0, h + w * 0.4, 0], segments: 4, bevel: 0, turn: [0, Math.PI / 4, 0], scale: [1.25, 1, 1.25] })
      for (const y of [0.35, 0.72]) for (const side of [-1, 1]) kit.box('slate', [0.8, 1.05, 0.1], { at: [side * w * 0.24, h * y, d / 2 + 0.03], bevel: 0 })
      for (const y of [0.53, 0.98]) kit.box('darkOak', [w + 0.04, 0.2, 0.1], { at: [0, h * y, d / 2 + 0.04], bevel: 0 })
    })
  }
  kit.within({ at: [-11, -0.4, -47], scale: 0.56 }, () => {
    kit.box('sandstone', [25, 11, 9], { at: [3, 5.5, 0], bevel: 0 })
    for (const side of [-1, 1]) kit.box('slate', [25.5, 0.4, 6.6], { at: [3, 12.9, side * 2.4], turn: [side * 0.72, 0, 0], bevel: 0 })
    // The great western tower and its companions
    kit.drum('sandstone', 4, 4, 9, { at: [-9, 15, 0], segments: 8, bevel: 0 })
    kit.box('sandstone', [9, 11, 11], { at: [-9, 5.5, 0], bevel: 0 })
    kit.lathe('slate', [[4.3, 19.5], [3.3, 22], [1.4, 23.6], [1.3, 25.4], [0, 29]], { at: [-9, 0, 0], segments: 8 })
    kit.drum('sandstone', 3.3, 3.3, 6, { at: [14, 13.5, 0], segments: 8, bevel: 0 })
    kit.lathe('slate', [[3.6, 16.5], [0, 22]], { at: [14, 0, 0], segments: 8 })
    for (const [x, z] of [[-14.5, 5], [-3.5, 5], [10, 5], [18, 5]]) {
      kit.drum('sandstone', 1.3, 1.3, 17, { at: [x, 8.5, z], segments: 8, bevel: 0 })
      kit.lathe('slate', [[1.55, 17], [0, 21.5]], { at: [x, 0, z], segments: 8 })
    }
  })
}, 25)
