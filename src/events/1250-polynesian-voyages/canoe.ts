import { CatmullRomCurve3, DoubleSide, PlaneGeometry, Vector3 } from 'three'
import { carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import type { SurfaceLook } from '../../scene/Surface'

const wood = (tint: string): SurfaceLook => ({ tint, tile: 1.8, finish: 'wood', grain: 'v', side: DoubleSide })
const matte = (tint: string): SurfaceLook => ({ tint, tile: 1, side: DoubleSide })
export const looks = {
  keel: wood('#60312a'), cedar: wood('#ac5632'), rail: wood('#ec994d'), deck: wood('#c78245'),
  rope: matte('#f3c683'), cord: matte('#693926'), flax: { ...matte('#ffdaa0'), finish: 'cloth' as const, tile: 2 }, straw: { ...matte('#f8ba65'), finish: 'cloth' as const, tile: 2 },
  red: matte('#c03f24'), ink: matte('#572527'), teal: matte('#1e736f'), gourd: matte('#df843b'),
  hair: matte('#301d22'), skin: matte('#b9633a'), bronze: matte('#90472b'),
}
type Name = keyof typeof looks
type Tools = Kit<Name>

function line(k: Tools, name: Name, r: number, ...points: Vec[]) {
  k.tube(name, new CatmullRomCurve3(points.map(p => new Vector3(...p))), r, { segments: points.length === 2 ? 1 : points.length * 3, sides: 8 })
}

function sheet(cols: number, rows: number, point: (u: number, v: number) => Vec) {
  const shape = new PlaneGeometry(1, 1, cols, rows)
  const { position, uv } = shape.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = point(uv.getX(i), uv.getY(i))
    position.setXYZ(i, x, y, z)
    uv.setXY(i, z + x, y)
  }
  shape.computeVertexNormals()
  return shape
}

export const OFFSET = 1.43
const beams = [-2.7, -1.35, 0, 1.35, 2.7]

// Bow towards +x. The sides sweep up more sharply at the stern.
function hull(k: Tools) {
  const edge = (t: number, h: number, side: number): Vec => {
    const x = t * 11.6 - 5.8
    const lift = 1.18 * (1 - t) ** 9 + 0.53 * t ** 7
    const width = 0.055 + 0.46 * (1 - Math.abs(t * 2 - 1) ** 2.5)
    return [x, h + lift, side * width]
  }
  for (const side of [-1, 1]) {
    const strip = (name: Name, lo: number, hi: number, inner: number, outer: number) => {
      k.shape(name, sheet(48, 1, (u, v) => edge(u, lo + (hi - lo) * v, side * (inner + (outer - inner) * v))))
    }
    strip('keel', -0.5, 0.04, 0, 0.89)
    strip('cedar', 0.04, 0.33, 0.89, 1)
    strip('ink', 0.33, 0.49, 1, 1)
    strip('red', 0.49, 0.58, 1, 1)
    strip('keel', 0.18, 0.58, 0.7, 0.91)
    for (const h of [0.32, 0.58]) {
      line(k, 'rail', h > 0.5 ? 0.052 : 0.021, ...Array.from({ length: 19 }, (_, i) => edge(i / 18, h, side)))
    }
    for (let i = 1; i < 36; i++) {
      const t = i / 36
      line(k, 'rope', 0.018, edge(t - 0.004, 0.36, side * 1.01), edge(t + 0.004, 0.47, side * 1.01))
    }
    for (const t of [0, 1]) line(k, 'keel', 0.07, edge(t, -0.45, 0), edge(t, 0.58, side))
  }
  k.shape('keel', sheet(40, 1, (u, v) => edge(u, 0.23, (v * 2 - 1) * 0.94)))
  for (let i = -10; i <= 10; i++) {
    const t = 0.5 + i * 0.042
    line(k, 'deck', 0.032, edge(t, 0.52, -0.91), edge(t, 0.23, -0.69), edge(t, 0.23, 0.69), edge(t, 0.52, 0.91))
  }
  line(k, 'cedar', 0.12, [-5.62, 1.03, 0], [-5.82, 1.7, 0], [-6.03, 2.12, 0], [-6.33, 2.24, 0])
  for (let i = 0; i < 4; i++) k.ring('rope', 0.122, 0.022, { at: [-5.83 - i * 0.018, 1.74 + i * 0.048, 0], turn: [Math.PI / 2, 0, 0.34], segments: 12 })
}

function platform(k: Tools) {
  for (const side of [-1, 1]) k.within({ at: [0, 0, side * OFFSET] }, () => hull(k))
  for (const x of beams) {
    line(k, 'cedar', 0.123, [x, 0.73, -2.15], [x, 0.73, 2.15])
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const z = side * (1.86 + j * 0.05)
        k.ring('rope', 0.126, 0.027, { at: [x, 0.73, z], segments: 12 })
        line(k, 'cord', 0.023, [x - 0.15, 0.46, side * 1.93], [x - 0.11, 0.75, z], [x, 0.86, z], [x + 0.14, 0.46, side * 1.93])
      }
    }
  }
  for (let i = -8; i <= 8; i++) k.box('deck', [6.15, 0.105, 0.19], { at: [0, 0.89, i * 0.2] })
  for (const x of [-2.72, 0, 2.72]) k.box('rail', [0.13, 0.075, 3.48], { at: [x, 0.96, 0] })
}

function rig(k: Tools) {
  // A billowed mat between two spars. The seam bands follow the same curved surface.
  const sail = (u: number, v: number): Vec => {
    const bow = Math.sin(Math.PI * u)
    return [1.32 + v * (0.32 - u * 4.65) + Math.sin(v * Math.PI) * (0.2 - 0.85 * u),
      1.23 + v * (6.2 - u * 0.75 - bow * 0.92), v * (-0.75 * u + bow * 0.86)]
  }
  for (let i = 0; i < 24; i++) {
    const name = i === 1 || i === 22 ? 'red' : i % 4 === 0 ? 'straw' : 'flax'
    k.shape(name, sheet(1, 20, (u, v) => sail((i + u) / 24, v)), { shade: i % 2 ? 1 : 0.95 })
  }
  for (const v of [0.56, 0.62, 0.9, 0.96]) {
    line(k, 'red', 0.024, ...Array.from({ length: 17 }, (_, i) => sail(i / 16, v)))
  }
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      k.shape('red', sheet(2, 1, (u, v) => sail((i + u) / 12, 0.9 - (1 - Math.abs(u * 2 - 1)) * v * 0.084)), { at: [0, 0, side * 0.012] })
    }
  }
  for (const u of [0, 1]) {
    line(k, 'cedar', 0.073, ...Array.from({ length: 14 }, (_, i) => sail(u, i * 0.08)))
    for (let i = 1; i <= 11; i++) {
      k.ring('rope', 0.086, 0.026, { at: sail(u, i / 11), turn: [Math.PI / 2, 0, u ? 0.65 : -0.06], segments: 12 })
    }
    for (const sign of [-1, 1]) line(k, 'cord', 0.024, sail(u, 0.985), [u ? -2.7 : 2.7, 0.86, sign * 1.7])
  }
  line(k, 'cord', 0.026, sail(0, 1), [5.65, 1.07, 1.42])
  line(k, 'keel', 0.12, [1.32, 0.93, 0], [1.32, 1.61, 0])
  for (let i = 0; i < 4; i++) k.ring('rope', 0.15, 0.036, { at: [1.3, 1.11 + 0.07 * i, 0], turn: [Math.PI / 2, 0, 0] })
}

function stores(k: Tools) {
  for (const z of [-1.03, 0.62]) {
    k.within({ at: [-0.55, 0.94, z] }, () => {
      k.drum('cedar', 0.42, 0.34, 0.47, { at: [0, 0.24, 0], scale: [1.46, 1, 1] })
      for (let i = 0; i < 6; i++) k.ring('straw', 0.35 + i * 0.015, 0.027, { at: [0, 0.08 + i * 0.079, 0], turn: [Math.PI / 2, 0, 0], scale: [1.46, 1, 1], segments: 16 })
      for (let i = -1; i <= 1; i++) {
        k.lathe('gourd', [[0, 0.36], [0.16, 0.44], [0.17, 0.59], [0.08, 0.73], [0.06, 0.84], [0.083, 0.89], [0, 0.89]], { at: [i * 0.23, 0, i === 0 ? 0.13 : -0.07], turn: [0, 0, -i * 0.18], segments: 12 })
      }
    })
  }
  for (let i = 0; i < 3; i++) {
    const z = (i - 1) * 0.34
    k.ball('straw', 0.23, { at: [-1.76, 1.14, z], scale: [1.9, 0.9, 1] })
    for (const x of [-1.95, -1.57]) k.ring('cord', 0.208, 0.025, { at: [x, 1.14, z], turn: [0, Math.PI / 2, 0], segments: 12 })
  }
}

function crew(k: Tools) {
  // The lookout points along the star path. The helmsman reaches aft for the paddle.
  function person(x: number, z: number, angle: number, role: 'lookout' | 'helm' | 'sailor', cloth: Name, size: number) {
    const skin = cloth === 'teal' || cloth === 'straw' ? 'bronze' : 'skin'
    const helm = role === 'helm'
    const lookout = role === 'lookout'
    k.within({ at: [x, 0.95, z], turn: [0, angle, 0], scale: size }, () => {
      for (const s of [-1, 1]) {
        line(k, skin, 0.087, [s * 0.12, 0.55, 0], [s * 0.17, 0.08, s * 0.11])
        k.box(skin, [0.17, 0.11, 0.29], { at: [s * 0.17, 0.055, s * 0.11 + 0.07], bevel: 0.049 })
      }
      k.lathe(cloth, [[0, 0.31], [0.3, 0.31], [0.32, 0.35], [0.216, 0.77], [0, 0.78]], { scale: [1, 1, 0.75], segments: 10 })
      k.drum('flax', 0.31, 0.316, 0.056, { at: [0, 0.39, 0], scale: [1, 1, 0.75], segments: 10 })
      k.lathe(skin, [[0, 0.65], [0.22, 0.65], [0.28, 1.08], [0.25, 1.13], [0.1, 1.19], [0.1, 1.29]], { scale: [1, 1, 0.68], segments: 12 })
      k.drum('ink', 0.24, 0.24, 0.104, { at: [0, 0.75, 0], scale: [1, 1, 0.76], segments: 12 })
      k.box(cloth, [0.145, 0.56, 0.374], { at: [-0.035, 0.96, 0], turn: [0, 0, 0.71], bevel: 0.05 })
      for (const s of [-1, 1]) {
        const point = lookout && s === -1
        const reach = helm || point
        const palm: Vec = point ? [-0.32, 1.31, 0.66] : helm ? [s * 0.12, 1.01 - s * 0.12, 0.48] : [s * 0.25, 0.72, 0.18]
        line(k, skin, 0.081, [s * 0.19, 1.07, 0], [s * 0.334, point ? 1.18 : 0.85, reach ? 0.24 : 0.03], palm)
        k.ball(skin, 0.093, { at: palm, scale: [0.84, 1, point ? 1.6 : 1] })
        k.ball(skin, 0.045, { at: [palm[0] - s * 0.056, palm[1] + 0.066, palm[2]] })
      }
      k.within({ at: [0, 1.39, 0.045], turn: [lookout ? -0.14 : 0, helm ? -0.9 : 0.08, 0] }, () => {
        carvedHead(k, skin, 'hair', helm ? 'square' : lookout ? 'long' : 'round', { fringe: false })
        if (cloth !== 'teal') {
          k.ball('hair', 0.117, { at: [0, 0.25, -0.107], scale: [1.11, 1, 1.09] })
          k.ring('red', 0.099, 0.025, { at: [0, 0.2, -0.09], turn: [1.16, 0, 0], segments: 12 })
        }
      })
    })
  }
  person(2.45, 1.13, 1.24, 'lookout', 'red', 0.94)
  person(-2.39, 1.23, -0.88, 'helm', 'teal', 0.93)
  person(0.52, -1.02, 1.68, 'sailor', 'flax', 0.8)
  person(-2.34, -1.05, 0.83, 'sailor', 'straw', 0.87)
  person(0.67, 1.05, 1.85, 'sailor', 'teal', 0.76)
}

function paddle(k: Tools) {
  line(k, 'rail', 0.052, [-2.44, 2.06, 1.52], [-5.65, -0.42, 2.45])
  k.ball('cedar', 0.21, { at: [-5.27, -0.13, 2.34], scale: [4.1, 1.15, 0.29], turn: [0, 0.29, 0.65] })
}

export const canoe = cachedModel(() => ({
  hulls: build(looks, platform), sail: build(looks, rig), crew: build(looks, crew),
  stores: build(looks, stores), paddle: build(looks, paddle),
}))
