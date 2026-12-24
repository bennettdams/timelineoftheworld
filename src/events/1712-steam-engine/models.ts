import { CatmullRomCurve3, ExtrudeGeometry, IcosahedronGeometry, Shape, Vector3, type BufferGeometry } from 'three'
import { build, type Kit, type Vec } from '../../scene/kit'
import { seeded } from '../../scene/motion'
import { LOOKS } from './looks'

export const ARM = 2.7 // half the length of the beam
export const PIVOT_Y = 6.9
export const CYLINDER = { bottom: 3.1, height: 2.3, radius: 0.72 }
/** The cylinder is cut open towards the viewer. Angle 0 points to +z. */
const CUT: [number, number] = [1.25, Math.PI * 2 - 1.9]

type K = Kit<keyof typeof LOOKS>
const make = (draw: (kit: K) => void, seed?: number) => build(LOOKS, draw, seed)
const curve = (...points: Vec[]) => new CatmullRomCurve3(points.map((point) => new Vector3(...point)), false, 'catmullrom', 0.3)

/** Bolt heads or rivets around a circle. */
function studs(kit: K, name: keyof typeof LOOKS, count: number, radius: number, y: number, size: number, arc: [number, number] = [0, Math.PI * 2]) {
  for (let i = 0; i < count; i++) {
    const turn = arc[0] + ((i + 0.5) / count) * arc[1]
    kit.ball(name, size, { at: [Math.sin(turn) * radius, y, Math.cos(turn) * radius], segments: 6 })
  }
}

const bolt = (kit: K, at: Vec, size = 0.04, turn: Vec = [Math.PI / 2, 0, 0]) => {
  kit.box('iron', [size * 2.4, size * 0.5, size * 2.4], { at, turn, bevel: 0.005 })
  kit.drum('iron', size * 0.8, size, size * 1.4, { at, turn, segments: 6, bevel: 0.006 })
}

export const wall = () => make((kit) => {
  kit.box('brick', [1.5, 0.45, 2.5], { at: [0, 0.2, 0], bevel: 0.03 })
  kit.box('brick', [1.2, 0.5, 2.2], { at: [0, 0.65, 0], bevel: 0.03 })
  for (let course = 0; course < 5; course++) {
    kit.box('brick', [1.32 - course * 0.078, 1.12, 1.98 - course * 0.045], { at: [0, 1.45 + course * 1.1, 0], bevel: 0.045 })
  }
  kit.box('stone', [1.14, 0.18, 2.08], { at: [0, PIVOT_Y - 0.45, 0], bevel: 0.03 })
  // Timbers tie the wall together and carry the bearings of the beam.
  for (const z of [-0.62, 0.62]) {
    kit.box('darkOak', [1.5, 0.2, 0.3], { at: [0, PIVOT_Y - 0.27, z], bevel: 0.02 })
    kit.box('iron', [0.5, 0.12, 0.26], { at: [0, PIVOT_Y - 0.13, z], bevel: 0.02 })
    for (const x of [-0.19, 0.19]) bolt(kit, [x, PIVOT_Y - 0.05, z], 0.035, [0, 0, 0])
    kit.lathe('iron', [[0.18, -0.1], [0.27, -0.1], [0.27, 0.1], [0.18, 0.1]], { at: [0, PIVOT_Y, z], turn: [Math.PI / 2, 0, 0] })
  }
}, 2)

export const boiler = () => make((kit) => {
  // The brick setting, with an opening for the fire at the front.
  kit.box('sootyBrick', [2.7, 1, 1.7], { at: [0, 0.5, -0.45], bevel: 0.03 })
  for (const side of [-1, 1]) kit.box('sootyBrick', [0.86, 1, 0.92], { at: [side * 0.92, 0.5, 0.86], bevel: 0.03 })
  kit.box('sootyBrick', [1, 0.27, 0.9], { at: [0, 0.865, 0.86], bevel: 0.02 })
  kit.box('dark', [0.99, 0.74, 0.02], { at: [0, 0.37, 0.42] })
  kit.box('stone', [1.1, 0.07, 1.1], { at: [0, 0.03, 1.02], bevel: 0.02 })
  for (const side of [-1, 1]) kit.box('iron', [0.07, 0.78, 0.07], { at: [side * 0.5, 0.39, 1.33], bevel: 0.012 })
  kit.box('iron', [1.16, 0.09, 0.08], { at: [0, 0.77, 1.33], bevel: 0.012 })
  for (let i = 0; i < 9; i++) kit.box('iron', [0.035, 0.035, 0.8], { at: [-0.4 + i * 0.1, 0.17, 0.86], bevel: 0.008 })
  // Splayed bricks around the arched mouth of the firebox.
  for (let i = 0; i < 11; i++) {
    const angle = (i + 0.5) * Math.PI / 11
    kit.box('brick', [0.225, 0.134, 0.17], {
      at: [Math.cos(angle) * 0.54, 0.33 + Math.sin(angle) * 0.54, 1.385],
      turn: [0, 0, angle], bevel: 0.017,
    })
  }
  // Hammered copper sheets, joined with rivets
  kit.lathe('copper', [[0.9, 1], [1.13, 1], [1.17, 1.04], [1.2, 1.3], [1.19, 1.55], [1.15, 1.72], [1.05, 1.92], [0.88, 2.12], [0.66, 2.28], [0.42, 2.38], [0.22, 2.43], [0, 2.44]], { segments: 64 })
  kit.lathe('copper', [[1.19, 1.5], [1.225, 1.505], [1.225, 1.62], [1.18, 1.63]], { segments: 64, shade: 0.8 })
  studs(kit, 'copper', 56, 1.225, 1.565, 0.02)
  // Two taps to check the water level
  for (const [x, y] of [[0.55, 1.36], [0.75, 1.18]]) {
    const z = Math.sqrt(1.2 ** 2 - x ** 2)
    kit.drum('brass', 0.022, 0.022, 0.3, { at: [x * 1.08, y, z * 1.08], turn: [Math.PI / 2, 0, -Math.atan2(x, z)], segments: 10 })
    kit.ball('brass', 0.045, { at: [x * 1.2, y, z * 1.2], segments: 10 })
    kit.box('brass', [0.016, 0.14, 0.03], { at: [x * 1.2, y + 0.07, z * 1.2], bevel: 0.006 })
  }
  // Flue at the back
  kit.box('sootyBrick', [0.8, 2.2, 0.8], { at: [-0.9, 1.1, -1.1], bevel: 0.03 })
  kit.box('stone', [0.96, 0.12, 0.96], { at: [-0.9, 2.22, -1.1], bevel: 0.03 })
  kit.drum('sootyBrick', 0.2, 0.25, 0.4, { at: [-0.9, 2.46, -1.1] })
}, 3)

/** Lumps of coal: one glowing set for the grate, one cold set for the heap. */
export function lumps(count: number, place: (random: () => number) => { at: Vec; size: number }, seed: number) {
  const random = seeded(seed)
  return make((kit) => {
    for (let i = 0; i < count; i++) {
      const { at, size } = place(random)
      const rock: BufferGeometry = new IcosahedronGeometry(size, 0)
      const position = rock.getAttribute('position')
      const [a, b, c] = [random() * 9, random() * 9, random() * 9]
      for (let v = 0; v < position.count; v++) {
        const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)]
        const push = 1 + 0.28 * Math.sin((x / size) * 2.7 + a) * Math.cos((y / size) * 3.1 + b) + 0.14 * Math.sin((z / size) * 5 + c)
        position.setXYZ(v, x * push, y * push * 0.75, z * push)
      }
      rock.computeVertexNormals()
      kit.shape('coal', rock, { at, turn: [random() * 6, random() * 6, random() * 6], shade: 0.6 + random() * 0.8 })
    }
  }, seed)
}

export const valveBody = () => make((kit) => {
  kit.drum('iron', 0.2, 0.2, 0.7, { at: [0, 2.72, 0] })
  for (const y of [2.46, 2.98]) {
    kit.drum('iron', 0.31, 0.31, 0.06, { at: [0, y, 0], bevel: 0.01 })
    studs(kit, 'iron', 8, 0.26, y + 0.04, 0.022)
  }
  kit.drum('brass', 0.26, 0.26, 0.5, { at: [0, 2.75, 0], turn: [Math.PI / 2, 0, 0], bevel: 0.03 })
  kit.drum('brass', 0.3, 0.3, 0.05, { at: [0, 2.75, 0.24], turn: [Math.PI / 2, 0, 0], bevel: 0.012 })
  kit.drum('steel', 0.045, 0.045, 1.1, { at: [0, 2.75, 0.8], turn: [Math.PI / 2, 0, 0], bevel: 0.01 })
}, 4)

export const valveHandle = () => make((kit) => {
  kit.box('iron', [0.07, 0.82, 0.045], { bevel: 0.015 })
  kit.drum('iron', 0.09, 0.09, 0.1, { turn: [Math.PI / 2, 0, 0], bevel: 0.015 })
  kit.lathe('oak', [[0, -0.02], [0.035, 0], [0.055, 0.06], [0.045, 0.16], [0.055, 0.24], [0.03, 0.28], [0, 0.285]], { at: [0, 0.4, 0] })
}, 5)

export const cylinder = () => make((kit) => {
  const { height, radius } = CYLINDER
  const middle = height / 2
  kit.lathe('brass', [[radius + 0.06, 0], [radius + 0.06, height]], { arc: CUT, segments: 64 })
  kit.drum('brassInside', radius, radius, height, { at: [0, middle, 0], open: true, arc: CUT, segments: 64 })
  // The cut edges are painted red, the usual sign for "this was cut open to look inside".
  for (const turn of [CUT[0], CUT[0] + CUT[1]]) {
    kit.box('cut', [0.066, height, 0.014], { at: [Math.sin(turn) * (radius + 0.03), middle, Math.cos(turn) * (radius + 0.03)], turn: [0, turn - Math.PI / 2, 0], bevel: 0.003 })
  }
  for (const y of [0.55, 1.15, 1.75]) kit.lathe('brass', [[radius + 0.055, y - 0.05], [radius + 0.1, y - 0.035], [radius + 0.1, y + 0.035], [radius + 0.055, y + 0.05]], { arc: CUT, segments: 64 })
  kit.lathe('brass', [[radius, height - 0.02], [radius + 0.19, height - 0.02], [radius + 0.19, height + 0.06], [radius, height + 0.06]], { arc: CUT, segments: 64 })
  studs(kit, 'iron', 14, radius + 0.13, height + 0.07, 0.028, CUT)
  kit.drum('brass', radius + 0.2, radius + 0.2, 0.09, { at: [0, 0, 0], segments: 64, bevel: 0.015 })
  studs(kit, 'iron', 20, radius + 0.14, 0.055, 0.028)
  // The frame that carries it, resting in the brick wall
  for (const z of [-1.05, 1.05]) {
    kit.box('darkOak', [3.3, 0.26, 0.28], { at: [0.55, -0.24, z], bevel: 0.025 })
    for (const x of [-0.8, 0.8]) bolt(kit, [x, -0.24, z + Math.sign(z) * 0.15], 0.035)
  }
  for (let i = 0; i < 9; i++) if (i !== 4) kit.box('planks', [0.21, 0.06, 2.42], { at: [-0.9 + i * 0.225, -0.08, 0], bevel: 0.012 })
}, 6)

export const posts = () => make((kit) => {
  const top = CYLINDER.bottom - 0.37
  for (const z of [-1.05, 1.05]) {
    kit.box('darkOak', [0.28, top, 0.28], { at: [-1.3, top / 2, z], bevel: 0.03 })
    kit.box('stone', [0.5, 0.16, 0.5], { at: [-1.3, 0.05, z], bevel: 0.03 })
    kit.box('darkOak', [0.14, 1.05, 0.16], { at: [-0.97, top - 0.42, z], turn: [0, 0, -0.75], bevel: 0.02 })
  }
  kit.box('darkOak', [0.16, 0.18, 2.3], { at: [-1.3, 1.75, 0], bevel: 0.02 })
  // Post under the water tank
  kit.box('darkOak', [0.26, 5.24, 0.26], { at: [-2.4, 2.62, -0.36], bevel: 0.03 })
  kit.box('stone', [0.5, 0.16, 0.5], { at: [-2.4, 0.05, -0.36], bevel: 0.03 })
  kit.box('darkOak', [0.12, 1, 0.14], { at: [-2.1, 4.8, -0.36], turn: [0, 0, -0.6], bevel: 0.02 })
}, 7)

export const piston = () => make((kit) => {
  const r = CYLINDER.radius - 0.03
  kit.drum('iron', r - 0.03, r - 0.03, 0.2, { segments: 48, bevel: 0.02 })
  // A leather seal, kept wet from above
  kit.lathe('leather', [[r - 0.12, 0.09], [r, 0.1], [r + 0.005, 0.15], [r - 0.02, 0.17], [r - 0.12, 0.15]], { segments: 48 })
  kit.drum('iron', 0.2, 0.26, 0.12, { at: [0, 0.14, 0], bevel: 0.02 })
  studs(kit, 'iron', 8, 0.45, 0.11, 0.03)
  kit.drum('steel', 0.055, 0.055, 0.62, { at: [0, 0.44, 0], segments: 16 })
  kit.ring('steel', 0.07, 0.025, { at: [0, 0.79, 0], segments: 18 })
}, 8)

export const tank = () => make((kit) => {
  const staves = 22
  for (let i = 0; i < staves; i++) {
    const turn = (i / staves) * Math.PI * 2
    kit.box('oak', [0.166, 0.98, 0.05], { at: [Math.sin(turn) * 0.58, 0.48, Math.cos(turn) * 0.58], turn: [0.075 * Math.cos(turn), turn, -0.075 * Math.sin(turn)], bevel: 0.01 })
  }
  kit.drum('oak', 0.52, 0.52, 0.05, { at: [0, 0.03, 0] })
  for (const [y, r] of [[0.14, 0.585], [0.5, 0.61], [0.85, 0.635]]) kit.lathe('iron', [[r - 0.01, y - 0.035], [r + 0.012, y - 0.035], [r + 0.016, y + 0.035], [r - 0.01, y + 0.035]], { segments: 44 })
  kit.box('darkOak', [1.2, 0.12, 0.16], { at: [0, -0.06, -0.3], bevel: 0.02 })
  kit.box('darkOak', [1.2, 0.12, 0.16], { at: [0, -0.06, 0.3], bevel: 0.02 })
  kit.box('darkOak', [0.16, 0.12, 1], { at: [0, -0.16, 0], bevel: 0.02 })
  // Lead pipe from the tank to the bottom of the cylinder
  kit.tube('lead', curve([0, 0, 0], [0, -1, 0], [0, -1.75, 0], [0.06, -1.9, 0], [0.22, -1.96, 0], [0.9, -1.96, 0], [1.72, -1.96, 0]), 0.075, { segments: 60, sides: 14 })
  for (const y of [-0.5, -1.35]) kit.drum('lead', 0.115, 0.115, 0.05, { at: [0, y, 0], bevel: 0.01 })
  for (const x of [0.65, 1.55]) kit.drum('lead', 0.115, 0.115, 0.05, { at: [x, -1.96, 0], turn: [0, 0, Math.PI / 2], bevel: 0.01 })
  kit.drum('brass', 0.1, 0.1, 0.24, { at: [0, -0.92, 0], bevel: 0.02 })
  kit.box('brass', [0.24, 0.04, 0.05], { at: [0, -0.92, 0.14], bevel: 0.012 })
}, 9)

export const beam = () => make((kit) => {
  const length = ARM * 2 - 0.7
  kit.box('oak', [length, 0.36, 0.5], { at: [0, -0.06, 0], bevel: 0.035 })
  kit.box('oak', [length * 0.72, 0.24, 0.42], { at: [0, 0.23, 0], bevel: 0.035 })
  const arch = new Shape()
  arch.absarc(0, 0, ARM, -0.4, 0.4, false)
  arch.absarc(0, 0, ARM - 0.42, 0.4, -0.4, true)
  for (const turn of [0, Math.PI]) {
    kit.within({ turn: [0, turn, 0] }, () => {
      const head = new ExtrudeGeometry(arch, { depth: 0.46, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 24 })
      kit.shape('darkOak', head, { at: [-0.015, 0, -0.23] })
      for (const y of [-0.7, 0, 0.7]) bolt(kit, [ARM - 0.24 - y * y * 0.19, y, 0.26], 0.045)
      // Iron straps with bolts
      for (const x of [0.85, 1.55, 2.1]) {
        const tall = x < 1.8
        kit.box('iron', [0.09, tall ? 0.68 : 0.42, 0.55], { at: [x, tall ? 0.06 : -0.06, 0], bevel: 0.012 })
        for (const z of [-0.29, 0.29]) for (const y of tall ? [-0.1, 0.2] : [-0.06]) bolt(kit, [x, y, z], 0.03)
      }
      kit.tube('iron', curve([0, 0.62, 0.18], [1.1, 0.42, 0.18], [2.2, 0.16, 0.18]), 0.022, { segments: 12, sides: 7 })
      kit.tube('iron', curve([0, 0.62, -0.18], [1.1, 0.42, -0.18], [2.2, 0.16, -0.18]), 0.022, { segments: 12, sides: 7 })
    })
  }
  kit.box('oak', [0.26, 0.42, 0.46], { at: [0, 0.48, 0], bevel: 0.03 })
  kit.drum('steel', 0.15, 0.15, 1.56, { turn: [Math.PI / 2, 0, 0], bevel: 0.02 })
  for (const z of [-0.3, 0.3]) kit.drum('iron', 0.27, 0.27, 0.07, { at: [0, 0, z], turn: [Math.PI / 2, 0, 0], bevel: 0.015 })
}, 10)

export const link = () => make((kit) => {
  kit.ring('iron', 0.045, 0.014, { scale: [0.8, 1.55, 1], segments: 16 })
}, 11)

export const pumpRod = () => make((kit) => {
  kit.box('oak', [0.24, 5.1, 0.24], { at: [0, -0.7, 0], bevel: 0.025 })
  kit.ring('steel', 0.08, 0.026, { at: [0, 1.88, 0], segments: 18 })
  for (const y of [-1.1, 0, 1.6]) {
    kit.box('iron', [0.28, 0.12, 0.28], { at: [0, y, 0], bevel: 0.012 })
    bolt(kit, [0, y, 0.15], 0.03)
  }
  // Iron weights
  for (const [y, size] of [[0.45, 0.76], [0.66, 0.74], [0.87, 0.7]]) kit.box('iron', [size, 0.19, size], { at: [0, y, 0], bevel: 0.03 })
  for (const x of [-0.24, 0.24]) kit.drum('steel', 0.025, 0.025, 0.78, { at: [x, 0.66, 0.24] })
}, 12)

export const shaft = () => make((kit) => {
  // A hollow trunk with iron hoops carries the water up from the mine.
  const staves = 14
  for (let i = 0; i < staves; i++) {
    const turn = (i / staves) * Math.PI * 2
    kit.box('darkOak', [0.2, 1.44, 0.06], { at: [Math.sin(turn) * 0.44, 0.72, Math.cos(turn) * 0.44], turn: [0, turn, 0], bevel: 0.012 })
  }
  for (const y of [0.25, 0.8, 1.32]) kit.lathe('iron', [[0.46, y - 0.04], [0.485, y - 0.04], [0.485, y + 0.04], [0.46, y + 0.04]], { segments: 36 })
  // Timber frame around the shaft
  kit.box('dark', [1.9, 0.02, 1.9], { at: [0, 0.045, 0] })
  for (const side of [-1, 1]) {
    kit.box('darkOak', [2.3, 0.26, 0.26], { at: [0, 0.1, side * 1.02], bevel: 0.03 })
    kit.box('darkOak', [0.26, 0.24, 1.9], { at: [side * 1.02, 0.08, 0], bevel: 0.03 })
  }
  for (const z of [-0.72, 0.72]) kit.box('planks', [1.9, 0.05, 0.32], { at: [0, 0.23, z], bevel: 0.012 })
  // Spout
  kit.within({ at: [0.72, 1.08, 0], turn: [0, 0, -0.14] }, () => {
    kit.box('oak', [0.75, 0.045, 0.34], { bevel: 0.01 })
    for (const z of [-0.17, 0.17]) kit.box('oak', [0.75, 0.16, 0.04], { at: [0, 0.07, z], bevel: 0.01 })
  })
  // Trough
  kit.within({ at: [1.72, 0, 0] }, () => {
    kit.box('planks', [0.95, 0.05, 1.5], { at: [0, 0.05, 0], bevel: 0.01 })
    for (const x of [-0.47, 0.47]) kit.box('planks', [0.06, 0.42, 1.5], { at: [x, 0.23, 0], bevel: 0.012 })
    for (const z of [-0.74, 0.74]) kit.box('planks', [0.95, 0.42, 0.06], { at: [0, 0.23, z], bevel: 0.012 })
    for (const z of [-0.45, 0.45]) kit.box('iron', [1.02, 0.05, 0.05], { at: [0, 0.12, z], bevel: 0.01 })
  })
}, 13)

/** What lies around a pithead. */
export const yard = () => make((kit) => {
  kit.box('paving', [7.4, 0.3, 4.6], { at: [-1.9, -0.12, 0.2], bevel: 0.08 })
  // Stacked timber
  for (const [x, y] of [[0, 0.12], [0.3, 0.12], [0.6, 0.12], [0.15, 0.36], [0.45, 0.36]]) kit.box('oak', [0.25, 0.23, 2.9], { at: [5.2 + x, y, -2.9], turn: [0, 0.32 + y * 0.12, 0], bevel: 0.02 })
  // Shovel against the wall
  kit.within({ at: [-1, 0.03, 1.9], turn: [-0.24, 0.3, 0.12] }, () => {
    kit.drum('oak', 0.022, 0.026, 1.35, { at: [0, 0.95, 0], segments: 8 })
    kit.box('oak', [0.2, 0.035, 0.035], { at: [0, 1.62, 0], bevel: 0.012 })
    kit.box('iron', [0.27, 0.36, 0.02], { at: [0, 0.17, 0], bevel: 0.008 })
  })
  // Buckets
  for (const [x, z, tilt] of [[1.35, 1.7, 0], [1.85, 2.05, 1.4]]) {
    kit.within({ at: [x, tilt ? 0.17 : 0.03, z], turn: [tilt, 0.5, 0] }, () => {
      kit.lathe('oak', [[0, 0.02], [0.15, 0.02], [0.17, 0], [0.21, 0.38], [0.185, 0.38], [0.15, 0.06], [0, 0.05]], { segments: 18 })
      for (const y of [0.08, 0.3]) kit.lathe('iron', [[0.17 + y * 0.09, y - 0.018], [0.185 + y * 0.09, y - 0.018], [0.185 + y * 0.09, y + 0.018], [0.17 + y * 0.09, y + 0.018]], { segments: 18 })
      kit.ring('iron', 0.2, 0.01, { at: [0, 0.38, 0], arc: Math.PI, segments: 14 })
    })
  }
  // Wheelbarrow with coal
  kit.within({ at: [-6.2, 0, 2.6], turn: [0, 0.9, 0] }, () => {
    for (const z of [-0.26, 0.26]) {
      kit.box('oak', [1.9, 0.07, 0.07], { at: [0, 0.4, z], turn: [0, 0, 0.09], bevel: 0.012 })
      kit.box('oak', [0.07, 0.42, 0.07], { at: [-0.35, 0.2, z], bevel: 0.012 })
      kit.box('planks', [0.95, 0.32, 0.04], { at: [0.05, 0.6, z], bevel: 0.01 })
    }
    kit.box('planks', [0.95, 0.04, 0.52], { at: [0.05, 0.45, 0], bevel: 0.01 })
    for (const x of [-0.42, 0.52]) kit.box('planks', [0.04, 0.32, 0.52], { at: [x, 0.6, 0], bevel: 0.01 })
    kit.ring('iron', 0.24, 0.022, { at: [0.86, 0.26, 0], segments: 26 })
    for (let i = 0; i < 4; i++) kit.box('oak', [0.05, 0.46, 0.04], { at: [0.86, 0.26, 0], turn: [0, 0, (i * Math.PI) / 4], bevel: 0.008 })
  })
  kit.within({ at: [-11.4, 0, -5.8], turn: [0, 0.64, 0], scale: 1.22 }, () => storehouse(kit))
  // Timber headframe and the dark mouth of an adit.
  kit.within({ at: [9.6, 0, -6.5], turn: [0, -0.5, 0] }, () => {
    kit.box('stone', [5.4, 2.85, 3.5], { at: [0, 1.26, -1.6], bevel: 0.78 })
    kit.box('dark', [1.57, 2.04, 0.19], { at: [0, 1.0, 0.18] })
    for (const x of [-1, 1]) {
      kit.box('oak', [0.26, 2.25, 0.37], { at: [x * 0.89, 1.07, 0.33], turn: [0, 0, x * 0.08] })
      kit.box('darkOak', [0.17, 2.61, 0.17], { at: [x * 0.67, 3.71, -1.28], turn: [0, 0, x * 0.26] })
      kit.box('oak', [0.15, 2.71, 0.15], { at: [x * 0.4, 3.62, -0.98], turn: [-0.32, 0, 0] })
    }
    kit.box('oak', [2.56, 0.28, 0.4], { at: [0, 2.11, 0.33] })
    kit.box('oak', [1.62, 0.2, 0.58], { at: [0, 4.91, -1.32] })
    kit.ring('iron', 0.33, 0.055, { at: [0, 5.24, -1.31] })
    for (let i = 0; i < 4; i++) kit.box('oak', [1.16, 0.076, 0.1], { at: [0, 3 + i * 0.45, -1.27] })
  })
  // Tufts of tapered blades along the verge.
  const random = seeded(212)
  for (let i = 0; i < 72; i++) {
    const x = (random() - 0.5) * 29
    const z = -3.4 - random() * 5.3
    for (let j = -1; j <= 1; j++) {
      const height = 0.18 + random() * 0.33
      kit.drum('grass', 0, 0.074, height, { at: [x + j * 0.107, height * 0.4 - 0.09, z], turn: [0, 0, -j * 0.41], segments: 4, bevel: 0 })
    }
  }
  // Fence in the distance
  for (let i = 0; i < 26; i++) {
    const x = -20 + i * 1.7
    kit.box('oak', [0.12, 1.15, 0.12], { at: [x, 0.5, -9 - Math.sin(i * 0.3) * 0.6], turn: [0.04 * Math.sin(i * 3), i, 0.05 * Math.cos(i * 2)], bevel: 0.02 })
    for (const y of [0.45, 0.85]) kit.box('oak', [1.8, 0.09, 0.05], { at: [x + 0.85, y, -9 - Math.sin(i * 0.3 + 0.15) * 0.6], turn: [0, 0.1 * Math.cos(i * 0.3), 0.03 * Math.sin(i * 5)], bevel: 0.015 })
  }
}, 14)

/** Open-fronted timber stores on the edge of the yard. */
function storehouse(kit: K) {
  kit.box('stone', [5.4, 0.44, 3.5], { at: [0, -0.16, 0] })
  for (const x of [-2.5, 0, 2.5]) {
    for (const z of [-1.5, 1.5]) {
      kit.box('darkOak', [0.18, 2.5, 0.18], { at: [x, 1.24, z] })
      if (x !== 0) kit.box('oak', [0.13, 1.07, 0.14], { at: [x * 0.85, 2.02, z], turn: [0, 0, Math.sign(x) * 0.79] })
    }
    kit.box('oak', [0.18, 0.16, 3.4], { at: [x, 2.45, 0] })
  }
  for (let i = 0; i < 11; i++) {
    kit.box('planks', [5.14, 0.215, 0.075], { at: [0, 0.16 + i * 0.214, -1.58], bevel: 0.009 })
    for (const x of [-2.59, 2.59]) kit.box('planks', [0.075, 0.215, 3.2], { at: [x, 0.16 + i * 0.214, 0], bevel: 0.009 })
  }
  for (const side of [-1, 1]) {
    kit.box('darkOak', [5.4, 0.2, 0.22], { at: [0, 2.44, side * 1.5] })
    kit.box('slate', [5.86, 0.14, 2.24], { at: [0, 3.02, side * 0.96], turn: [side * 0.55, 0, 0] })
    for (const x of [-2.85, 2.85]) kit.box('oak', [0.12, 0.2, 2.25], { at: [x, 3, side * 0.96], turn: [side * 0.55, 0, 0] })
  }
  kit.box('darkOak', [5.94, 0.18, 0.18], { at: [0, 3.61, 0] })
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5 - i; j++) {
      kit.drum('oak', 0.145, 0.145, 2.45, { at: [-2 + j * 0.31 + i * 0.155, 0.21 + i * 0.26, Math.sin(i + j) * 0.14], turn: [Math.PI / 2, 0, 0], segments: 9 })
    }
  }
}
