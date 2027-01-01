import { CatmullRomCurve3, DoubleSide, Euler, PlaneGeometry, Vector3 } from 'three'
import { chest, reach, sculptParts, stance, wrapSkirt } from '../../scene/sculpt'
import { carve, carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import type { SurfaceLook } from '../../scene/Surface'

const wood = (tint: string): SurfaceLook => ({ tint, tile: 1.8, material: 'oak', grain: 'v', side: DoubleSide })
const matte = (tint: string): SurfaceLook => ({ tint, tile: 1, side: DoubleSide })
export const looks = {
  keel: wood('#60312a'), cedar: wood('#ac5632'), rail: wood('#ec994d'), deck: wood('#c78245'),
  rope: matte('#f3c683'), cord: matte('#693926'), flax: { material: 'matting' as const, ...matte('#ffdaa0'), tile: 2 }, straw: { material: 'matting' as const, ...matte('#f8ba65'), tile: 2 },
  red: matte('#c03f24'), ink: matte('#572527'), teal: matte('#1e736f'), gourd: matte('#df843b'),
  bark: { material: 'linen' as const, tint: '#ffe3b2', tile: 0.3 },
  ochre: { material: 'linen' as const, tint: '#c83e23', tile: 0.3 },
  lagoon: { material: 'linen' as const, tint: '#247d76', tile: 0.3 },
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
    for (const sign of [-1, 1]) line(k, 'cord', 0.024, sail(u, 0.985), [u ? -3.035 : 3.035, 0.93, sign * 1.65])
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

const grip: Vec = [-2.44, 2.06, 1.52]
const blade: Vec = [-5.65, -0.42, 2.45]

function crew(k: Tools) {
  type Role = 'lookout' | 'helm' | 'haul' | 'watch' | 'lash'
  function person(x: number, z: number, angle: number, role: Role, cloth: Name, size: number,
    step: number, bend: number, spine: Vec, gaze: Vec) {
    const skin = role === 'helm' || role === 'watch' ? 'bronze' : 'skin'
    const trim = cloth === 'bark' ? 'ochre' : 'bark'
    // Work in the figure's frame so both grips land on the same sloping shaft.
    const shaft = (t: number): Vec => {
      const point = new Vector3(...grip).lerp(new Vector3(...blade), t)
      point.sub(new Vector3(x, 0.95, z)).applyAxisAngle(new Vector3(0, 1, 0), -angle).divideScalar(size)
      return [point.x, point.y + bend, point.z]
    }
    const shoulder = (side: number): Vec => {
      const p = new Vector3(side * 0.234, 0.342, 0).applyEuler(new Euler(...spine))
      return [p.x, p.y + 0.74, p.z]
    }
    k.within({ at: [x, 0.95, z], turn: [0, angle, 0], scale: size }, () => {
      stance(k, skin, 0.175 + bend * 0.25, step, bend)
      k.within({ at: [0, -bend, 0] }, () => {
        wrapSkirt(k, cloth, trim, step, 0.315 + bend * 0.48, 'ink')
        k.within({ at: [0, 0.74, 0], turn: spine }, () => {
          k.within({ at: [0, -0.74, 0] }, () => {
            k.shape(skin, chest(), { shade: 1 })
            const band = (h: number, puff: number): Vec[] => Array.from({ length: 32 }, (_, i) => {
              const a = i * Math.PI / 16
              const u = Math.sin(a)
              const r = 0.268 + puff + 0.024 * u
              return [u * r, 0.975 + 0.154 * u + h, Math.cos(a) * (0.188 + puff)]
            })
            k.shape(cloth, carve([band(-0.08, 0), band(-0.063, 0.014), band(-0.039, 0.001),
              band(0.033, 0.014), band(0.06, 0.006)], { closed: false }))
            k.within({ at: [0, 1.392, 0.045], turn: gaze }, () => {
              carvedHead(k, skin, 'hair', role === 'helm' ? 'square' : role === 'lookout' ? 'long' : 'round', { fringe: false })
              if (cloth !== 'lagoon') {
                k.ball('hair', 0.117, { at: [0, 0.25, -0.107], scale: [1.11, 1, 1.09], segments: 18 })
                k.ring('red', 0.099, 0.025, { at: [0, 0.2, -0.09], turn: [1.16, 0, 0], segments: 20 })
              }
            })
          })
        })
        const arm = (side: number, elbow: Vec, palm: Vec, open = false, roll = 0) =>
          reach(k, skin, side, shoulder(side), elbow, palm, open, roll)
        switch (role) {
          case 'helm':
            arm(-1, [-0.411, 0.864, 0.285], shaft(0.108), false, 0.8)
            arm(1, [0.377, 0.955, 0.238], shaft(0.005), false, -0.76)
            break
          case 'lookout':
            arm(-1, [-0.398, 1.204, 0.333], [-0.409, 1.422, 0.626], true, 1.41)
            arm(1, [0.429, 0.878, -0.147], [0.245, 0.78, 0.116])
            break
          case 'haul':
            arm(-1, [-0.302, 1.226, 0.211], [-0.084, 1.45, 0.399])
            arm(1, [0.363, 0.881, 0.16], [0.057, 1.047, 0.347])
            line(k, 'rope', 0.031, [0.32, 0.052, 0.24], [0.057, 1.047, 0.347], [-0.084, 1.45, 0.399], [0.4125, 4.277, 1.4])
            break
          case 'watch':
            arm(-1, [-0.399, 0.838, -0.014], [-0.223, 0.759, 0.243])
            arm(1, [0.465, 1.278, 0.191], [0.149, 1.548, 0.269], true, 1.46)
            break
          case 'lash':
            arm(-1, [-0.292, 0.675, 0.391], [-0.11, 0.38, 0.572], true)
            arm(1, [0.281, 0.647, 0.363], [0.132, 0.429, 0.621])
            line(k, 'rope', 0.026, [-0.28, bend, 0.42], [-0.11, 0.38, 0.572], [0.132, 0.429, 0.621], [0.083, 0.44, 1.03])
        }
      })
    })
  }
  person(2.31, 1.04, 1.24, 'lookout', 'ochre', 0.94, -0.19, 0.035, [0.12, 0.2, 0.08], [-0.29, -0.27, 0.03])
  person(-2.31, 1.1, -0.8, 'helm', 'lagoon', 0.93, 0.15, 0.081, [0.14, 0.29, 0.09], [-0.14, 0.97, -0.08])
  person(1.35, -1.12, 0, 'haul', 'bark', 0.8, -0.176, 0.052, [-0.12, 0.17, 0.09], [-0.34, -0.43, 0.06])
  person(-2.24, -0.883, 0.83, 'watch', 'bark', 0.87, 0.1, 0.018, [-0.045, -0.15, -0.07], [-0.22, 0.265, -0.045])
  person(0.95, 0.75, 2.61, 'lash', 'lagoon', 0.76, 0.18, 0.223, [0.635, -0.18, 0.074], [0.298, 0.19, -0.065])
}

function paddle(k: Tools) {
  line(k, 'rail', 0.052, grip, blade)
  k.ball('cedar', 0.21, { at: [-5.27, -0.13, 2.34], scale: [4.1, 1.15, 0.29], turn: [0, 0.29, 0.65] })
}

export const canoe = cachedModel(() => ({
  hulls: build(looks, platform), sail: build(looks, rig), crew: sculptParts(build(looks, crew)),
  stores: build(looks, stores), paddle: build(looks, paddle),
}))
