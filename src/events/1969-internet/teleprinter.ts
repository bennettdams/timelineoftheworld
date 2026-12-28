import { CatmullRomCurve3, PlaneGeometry, Vector3 } from 'three'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import type { SurfaceLook } from '../../scene/Surface'

export const finishes = {
  shell: { finish: 'metal', tint: '#ffe6bc', tile: 1, gloss: 0.22 },
  enamel: { finish: 'metal', tint: '#218b96', tile: 1, gloss: 0.32 },
  rim: { finish: 'metal', tint: '#a88057', tile: 1, gloss: 0.38 },
  rubber: { tint: '#202137', tile: 1, gloss: 0.04 },
  keys: { tint: '#38405a', tile: 1, gloss: 0.22 },
  amber: { tint: '#ffa82d', tile: 1, gloss: 0.2 },
} satisfies Record<string, SurfaceLook>

export const orange = { ...finishes, enamel: { finish: 'metal' as const, tint: '#d95630', tile: 1, gloss: 0.29 } }
const axle: [number, number, number] = [0, 0, Math.PI / 2]

export const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
export const keyX = (row: number, col: number) => (col - (rows[row].length - 1) / 2) * 0.293
export const keyZ = (row: number) => -0.427 + row * 0.284

/** A tabletop teleprinter with a sloping keyboard, paper guide and platen knobs. */
export const teleprinter = cachedModel(() => build(finishes, (kit) => {
  kit.box('rubber', [3.69, 0.19, 3.08], { at: [0, 0.12, 0], bevel: 0.08 })
  kit.box('enamel', [3.95, 0.56, 3.36], { at: [0, 0.44, 0], bevel: 0.19 })
  kit.box('rim', [3.85, 0.062, 3.26], { at: [0, 0.66, 0], bevel: 0.03 })
  kit.box('shell', [3.9, 0.32, 3.29], { at: [0, 0.81, 0], bevel: 0.14 })
  kit.box('shell', [3.91, 1.21, 1.74], { at: [0, 1.28, -0.75], bevel: 0.24 })
  kit.box('enamel', [3.65, 0.7, 0.4], { at: [0, 1.395, -0.022], bevel: 0.12 })
  kit.box('rubber', [3.28, 0.42, 0.12], { at: [0, 1.42, 0.16], bevel: 0.059 })
  kit.box('keys', [3.12, 0.26, 0.1], { at: [0, 1.44, 0.19], bevel: 0.04 })
  for (let i = 0; i < 13; i++) {
    kit.box('rubber', [0.062, 0.139, 0.02], { at: [-1.4 + i * 0.11, 1.44, 0.24], bevel: 0 })
  }
  for (let i = 0; i < 3; i++) {
    kit.box(i === 0 ? 'amber' : 'shell', [0.214, 0.13, 0.062], { at: [0.46 + i * 0.29, 1.44, 0.26] })
  }

  kit.box('rubber', [3.43, 0.11, 0.81], { at: [0, 1.87, -0.79], bevel: 0.05 })
  kit.drum('rubber', 0.185, 0.185, 3.26, { at: [0, 1.93, -0.99], turn: axle })
  kit.drum('rim', 0.104, 0.104, 3.42, { at: [0, 1.94, -0.476], turn: axle })
  for (const sign of [-1, 1]) {
    kit.box('shell', [0.22, 0.46, 0.93], { at: [1.71 * sign, 1.85, -0.77], bevel: 0.088 })
    kit.drum('rubber', 0.235, 0.235, 0.18, { at: [1.907 * sign, 1.84, -0.83], turn: axle })
    kit.drum('rim', 0.13, 0.13, 0.03, { at: [2 * sign, 1.84, -0.83], turn: axle })
    kit.drum('rubber', 0.139, 0.139, 0.189, { at: [1.3 * sign, 1.94, -0.476], turn: axle })
    for (let i = 0; i < 7; i++) {
      kit.box('rim', [0.02, 0.278, 0.044], { at: [1.957 * sign, 1.296, -1.31 + i * 0.106], bevel: 0 })
    }
  }

  kit.within({ at: [0, 1, 0.83], turn: [0.18, 0, 0] }, () => {
    kit.box('enamel', [3.55, 0.23, 1.4], { at: [0, -0.059, 0], bevel: 0.085 })
    kit.box('rubber', [3.3, 0.08, 1.209], { at: [0, 0.04, 0] })
    rows.forEach((letters, row) => {
      for (let col = 0; col < letters.length; col++) {
        kit.box('keys', [0.245, 0.15, 0.23], { at: [keyX(row, col), 0.136, keyZ(row)], bevel: 0.048 })
      }
    })
    for (const sign of [-1, 1]) {
      kit.box('shell', [0.226, 0.15, 0.23], { at: [1.46 * sign, 0.136, keyZ(1)], bevel: 0.05 })
      kit.box('shell', [0.463, 0.15, 0.23], { at: [1.297 * sign, 0.136, keyZ(2)], bevel: 0.05 })
    }
    kit.box('shell', [1.74, 0.15, 0.223], { at: [0, 0.136, 0.433], bevel: 0.05 })
    kit.box('amber', [0.46, 0.15, 0.223], { at: [1.21, 0.136, 0.433], bevel: 0.05 })
  })
}))

/** Continuous stationery rolls back over the platen. Preserve its UVs for the printed text. */
export const sheet = cachedModel(() => {
  const page = new PlaneGeometry(3.13, 2.64, 1, 32)
  const points = page.attributes.position
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i) + 1.32
    points.setXYZ(i, points.getX(i), 1.87 + y, -0.66 - 0.29 * y - 0.34 * (y / 2.64) ** 8)
  }
  page.computeVertexNormals()
  return page
})

export const cable = new CatmullRomCurve3([
  new Vector3(-1.28, 1.21, -2.32),
  new Vector3(-0.69, 1.2, -2.14),
  new Vector3(-0.96, 0.46, 1.18),
  new Vector3(0, 0.43, 1.9),
  new Vector3(0.96, 0.46, 1.18),
  new Vector3(0.69, 1.2, -2.14),
  new Vector3(1.28, 1.21, -2.32),
])
