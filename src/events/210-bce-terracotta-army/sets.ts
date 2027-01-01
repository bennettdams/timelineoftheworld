import { BufferAttribute, BufferGeometry, Matrix4, PlaneGeometry } from 'three'
import { carvedHead, drape } from '../../scene/character'
import { build, type Kit, type Parts, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { clamp01, ramp, seeded } from '../../scene/motion'
import { sculptParts } from '../../scene/sculpt'
import type { SurfaceLook } from '../../scene/Surface'
import { bumps } from '../../scene/terrain'

export const LOOKS = {
  earth: { tint: '#cf9a5c', tile: 1.7, material: 'sand' },
  rammed: { tint: '#c08a54', tile: 1.4, material: 'clay' },
  brick: { tint: '#a39a94', tile: 1.5, material: 'brick' },
  grass: { tint: '#a9a457', tile: 5, material: 'sand' },
  timber: { tint: '#9a6b42', tile: 1.3, material: 'oak' },
  mat: { tint: '#c9a765', tile: 0.8, material: 'matting' },
  thatch: { tint: '#c4a05a', tile: 0.6, material: 'matting' },
  mudbrick: { tint: '#b9794c', tile: 1, material: 'clay' },
  damp: { tint: '#8f5f43', tile: 0.7, material: 'clay' },
  pottery: { tint: '#c0916c', tile: 0.7, material: 'clay' },
  soot: { tint: '#3a2723', tile: 1 },
  hill: { tint: '#8d9a55', tile: 30, material: 'sand' },
  ridge: { tint: '#7f8fa0', tile: 60, material: 'sand' },
} satisfies Record<string, SurfaceLook>
type Name = keyof typeof LOOKS
type Tools = Kit<Name>

// The corridors of Pit 1 run from east to west. The soldiers face east, towards +z.
// The visitor's soldier stands at the origin, second from the left in his row of four.
export const CORRIDORS = 9
export const PITCH = 6.2
export const MIDDLE = 0.5
export const FILES = [-1, 0, 1, 2]
export const RANK = 1.35
export const WALL = { width: 2.1, height: 3.2 }
export const LENGTH = 198
const HALF = PITCH * CORRIDORS / 2
/** One narrow gallery on either side holds soldiers who look outwards. */
export const FLANK = HALF + 2.1
export const EDGE = HALF + WALL.width / 2 + 2.9
const GROUND = 5

/** Any height field over a grid whose lines can lie closer together where the land is steep. */
function field(xs: number[], zs: number[], height: (x: number, z: number) => number, tile: number) {
  const geometry = new BufferGeometry()
  const position: number[] = [], uv: number[] = [], index: number[] = []
  for (const z of zs) for (const x of xs) {
    position.push(x, height(x, z), z)
    uv.push(x / tile, -z / tile)
  }
  const n = xs.length
  for (let j = 1; j < zs.length; j++) for (let i = 1; i < n; i++) {
    const a = (j - 1) * n + i - 1, b = j * n + i - 1
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(position.length).fill(1), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const steps = (from: number, to: number, size: number) => {
  const count = Math.round((to - from) / size)
  return Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count)
}

// The trench of 1974: three corridors have been opened. Their walls have slumped and the earth lies deeper towards the back.
const PATCH = { left: MIDDLE - PITCH / 2 + WALL.width / 2, right: MIDDLE + PITCH / 2 - WALL.width / 2, back: -1.05, front: 3.3 }
const rough = (x: number, z: number) => 0.09 * bumps(x * 5, z * 5) + 0.035 * Math.sin(x * 9.1 + z * 4) * Math.cos(z * 7.7 - x * 3)

function fill(x: number, z: number) {
  return 0.93 + 0.115 * Math.min(12, Math.max(0, -z - 1)) + rough(x, z) - 0.75 * ramp(z, 1.35, 3.3)
}

function trench(x: number, z: number) {
  const across = (((x - MIDDLE + PITCH / 2) % PITCH) + PITCH) % PITCH
  const fromWall = Math.min(across, PITCH - across) - WALL.width / 2
  const worn = 0.1 * bumps(x * 2.2, z * 1.7)
  const wall = 2.35 + 0.34 * bumps(z * 1.3, x * 0.4) + rough(x, z) - 1.9 * ramp(z, 1.6, 3.4)
  const level = fill(x, z)
  const slope = 1 - ramp(fromWall + worn, -0.13, 0.12)
  const inside = level + Math.max(0, wall - level) * slope
  // Beyond the trench the untouched field
  const rim = Math.max(ramp(Math.abs(x - MIDDLE) + worn, 9.2, 10.6), ramp(-z + worn * 2, 15, 17.5))
  const land = 3.5 + 0.2 * bumps(x * 0.6, z * 0.6)
  return inside + (land - inside) * rim * (1 - ramp(z, 1.6, 4.2))
}

const buildTrench = cachedModel(() => {
  const near = (x: number) => [-0.15, -0.09, -0.03, 0.03, 0.09, 0.15].map(d => x + d)
  const walls = [-1, 0, 1, 2].flatMap(i => {
    const x = MIDDLE + (i - 0.5) * PITCH
    return [...near(x - WALL.width / 2), ...near(x + WALL.width / 2)]
  })
  const xs = [...new Set([-190, -90, -40, -22, ...steps(-13, 14, 0.27), 23, 41, 91, 191, ...walls].map(x => Math.round(x * 1000) / 1000))].sort((a, b) => a - b)
  const zs = [-230, -120, -60, -34, -24, ...steps(-19, 5, 0.26), 8, 14, 30, 70]
  // The patch around the soldier is dug away on its own.
  const geometry = field(xs, zs, (x, z) =>
    x > PATCH.left - 0.02 && x < PATCH.right + 0.02 && z > PATCH.back + 0.02 && z < PATCH.front ? -0.4 : trench(x, z), LOOKS.earth.tile)
  return geometry
})
export const trenchGround = buildTrench

/** The earth in front of the visitor. It sinks as the story digs, and wherever a brush has passed. */
export function makeEarth() {
  const xs = steps(PATCH.left - 0.25, PATCH.right + 0.25, 0.075), zs = steps(PATCH.back - 0.16, PATCH.front + 0.14, 0.075)
  const full = field(xs, zs, trench, LOOKS.earth.tile)
  const position = full.getAttribute('position') as BufferAttribute
  const color = full.getAttribute('color') as BufferAttribute
  const start = Float32Array.from({ length: position.count }, (_, i) => position.getY(i))
  const swept = new Float32Array(position.count)
  // A bank stays where the excavator is crouching. Everything else goes, from the front to the back.
  const depth = Float32Array.from({ length: position.count }, (_, i) => {
    const x = position.getX(i), z = position.getZ(i)
    const bank = 1 - ramp(x + 0.05 * Math.sin(z * 8), -0.74, -0.42) * 1
    const behind = ramp(z + 0.06 * Math.sin(x * 7), -0.98, -0.5)
    const beside = ramp(Math.min(x - PATCH.left, PATCH.right - x), 0, 0.16)
    return Math.max(0, start[i] - 0.05 - 0.045 * Math.abs(rough(x, z)) * 6) * behind * beside * (1 - bank * ramp(-z, -2.3, -1.6))
  })
  let last = -1
  let dirty = true
  function write(dug: number) {
    if (dug === last && !dirty) return
    last = dug
    dirty = false
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i)
      // Work down beside the soldier first and spread out from there.
      const far = Math.hypot(x, z * 0.8) * 0.17 + 0.06 * Math.sin(x * 5 + z * 7)
      const gone = Math.max(ramp(dug * 1.62 - far, 0, 1), Math.min(1, swept[i]))
      position.setY(i, start[i] - depth[i] * gone)
      // Freshly opened earth is still damp.
      const shade = 1 - 0.17 * gone * (1 - 0.5 * ramp(dug, 0.8, 1))
      color.setXYZ(i, shade, shade * 0.985, shade * 0.96)
    }
    position.needsUpdate = color.needsUpdate = true
    full.computeVertexNormals()
  }
  function sweep(x: number, z: number, amount: number) {
    for (let i = 0; i < position.count; i++) {
      const d = Math.hypot(position.getX(i) - x, position.getZ(i) - z) / 0.42
      if (d < 1) swept[i] += amount * (1 - d * d)
    }
    dirty = true
  }
  function reset() {
    swept.fill(0)
    dirty = true
  }
  write(0)
  return { geometry: full, write, sweep, reset }
}

/** The pit as the builders left it. The roof is drawn over the far end only, layer by layer. */
function pit(k: Tools) {
  const back = -LENGTH
  k.box('brick', [EDGE * 2 + 1, 0.3, LENGTH + 13], { at: [0.5, -0.15, back + (LENGTH + 13) / 2], bevel: 0 })
  for (let i = 0; i <= CORRIDORS; i++) {
    const x = MIDDLE + (i - CORRIDORS / 2) * PITCH
    k.box('rammed', [WALL.width, WALL.height, LENGTH], { at: [x, WALL.height / 2, back / 2 + 1.2], bevel: 0.05, shade: 1 })
    // Timber posts carry the roof along the first part of each wall.
    for (let j = 0; j < 14; j++) for (const side of [-1, 1]) k.box('timber', [0.13, WALL.height, 0.17], { at: [x + side * WALL.width / 2, WALL.height / 2, 0.9 - j * 2.7], bevel: 0 })
  }
  for (const side of [-1, 1]) k.box('earth', [460, GROUND + 1, 330], { at: [MIDDLE + side * (EDGE + 230), GROUND / 2 - 0.5, back / 2 - 40], bevel: 0.4, shade: 1 })
  k.box('earth', [EDGE * 2 + 2, GROUND + 1, 110], { at: [MIDDLE, GROUND / 2 - 0.5, back - 55], bevel: 0.2, shade: 1 })
  k.box('earth', [400, GROUND + 1, 90], { at: [MIDDLE, GROUND / 2 - 0.5, 57], bevel: 0.4, shade: 1 })
  k.box('grass', [1400, 0.2, 700], { at: [0, GROUND - 0.25, back - 460], bevel: 0, shade: 1 })
}

function roof(k: Tools) {
  const width = EDGE * 2
  for (let i = 0; i < 74; i++) k.drum('timber', 0.21, 0.23, width, { at: [MIDDLE, WALL.height + 0.2, -92 - i * 0.62], turn: [0, 0, Math.PI / 2], segments: 7, bevel: 0 })
  k.box('mat', [width, 0.14, LENGTH - 110], { at: [MIDDLE, WALL.height + 0.48, -110 - (LENGTH - 110) / 2], bevel: 0, shade: 1 })
  k.box('earth', [width + 1, 1.6, LENGTH - 126], { at: [MIDDLE, WALL.height + 1.3, -126 - (LENGTH - 126) / 2], bevel: 0.3, shade: 1 })
}

/** The burial mound, drawn far closer than it is. Mount Li closes off the south. */
function horizon(k: Tools) {
  k.drum('hill', 42, 88, 24, { at: [0, GROUND + 7, -430], turn: [0, Math.PI / 4, 0], segments: 4, bevel: 3, shade: 1 })
  k.drum('hill', 14, 36, 13, { at: [0, GROUND + 23, -430], turn: [0, Math.PI / 4, 0], segments: 4, bevel: 2.5, shade: 1 })
  const random = seeded(210)
  for (let i = 0; i < 16; i++) {
    const high = 34 + random() * 40
    k.drum('ridge', 4, high * 1.5, high, { at: [-560 + i * 42, high / 2 - 4, -560 + 40 * random() - i * 5 + Math.max(0, i - 9) * -8], segments: 7, bevel: 2 })
  }
}

export const pitModel = cachedModel(() => ({ pit: build(LOOKS, pit), roof: build(LOOKS, roof), mound: build(LOOKS, horizon) }))

/** A yard beside the kilns. */
function yard(k: Tools) {
  k.box('earth', [260, 0.4, 200], { at: [0, -0.2, -40], bevel: 0, shade: 1 })
  // The board under the figure
  k.drum('timber', 0.74, 0.78, 0.05, { at: [0, -0.012, 0.02], segments: 32, bevel: 0.012 })
  // A shelter where finished figures dry in the shade
  k.within({ at: [3.9, 0, -4.6], turn: [0, -0.24, 0] }, () => {
    for (const x of [-2.9, 0, 2.9]) for (const z of [-1.2, 1.2]) k.drum('timber', 0.09, 0.11, 2.9, { at: [x, 1.45, z], segments: 10 })
    for (const z of [-1.2, 1.2]) k.box('timber', [6.4, 0.16, 0.16], { at: [0, 2.94, z] })
    k.box('timber', [6.4, 0.18, 0.18], { at: [0, 3.86, 0] })
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) k.box('thatch', [6.8, 0.16, 0.62], { at: [0, 3.78 - i * 0.29, side * (0.24 + i * 0.44)], turn: [side * 0.58, 0, 0], bevel: 0.05 })
  })
  // The bench for rolling coils, and heads that were fired on their own
  k.within({ at: [-2.1, 0, 0.1], turn: [0, 0.42, 0] }, () => {
    k.box('timber', [1.75, 0.09, 0.78], { at: [0, 0.6, 0] })
    for (const x of [-0.76, 0.76]) for (const z of [-0.29, 0.29]) k.box('timber', [0.1, 0.57, 0.1], { at: [x, 0.285, z] })
    k.drum('damp', 0.036, 0.036, 0.82, { at: [0, 0.683, -0.02], turn: [0, 0, Math.PI / 2], segments: 12 })
    for (let i = 0; i < 3; i++) k.drum('damp', 0.034, 0.034, 0.9 - i * 0.12, { at: [0.12, 0.68 + (i === 1 ? 0.055 : 0), 0.22 + i * 0.04], turn: [0, 0.05 * i, Math.PI / 2], segments: 12 })
    k.ball('damp', 0.19, { at: [-0.62, 0.75, 0.14], scale: [1.15, 0.76, 1], segments: 14 })
  })
  k.within({ at: [-1.5, 0, 1.72], turn: [0, 0.5, 0] }, () => {
    k.box('timber', [1.96, 0.07, 0.46], { at: [0, 0.22, 0] })
    for (const x of [-0.8, 0.8]) k.box('timber', [0.1, 0.2, 0.4], { at: [x, 0.1, 0] })
  })
  // The domed kiln
  k.within({ at: [-5.5, 0, -6.2], turn: [0, 0.6, 0] }, () => {
    k.lathe('mudbrick', [[0, 0], [2.24, 0], [2.3, 0.5], [2.18, 1.3], [1.7, 2.24], [0.92, 2.82], [0.4, 2.94], [0.36, 3.42], [0.24, 3.44], [0.2, 3.1]], { segments: 30, shade: 1 })
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * i / 8
      k.box('mudbrick', [0.26, 0.34, 0.5], { at: [Math.cos(a) * 0.68, 0.74 + Math.sin(a) * 0.68, 2.16], turn: [0, 0, a - Math.PI / 2], bevel: 0.04 })
    }
    for (const side of [-1, 1]) k.box('mudbrick', [0.32, 0.8, 0.5], { at: [side * 0.68, 0.4, 2.16], bevel: 0.04 })
    k.drum('soot', 0.56, 0.56, 0.3, { at: [0, 0.74, 2.14], turn: [Math.PI / 2, 0, 0], segments: 20, bevel: 0 })
    k.box('soot', [1.12, 0.76, 0.3], { at: [0, 0.38, 2.14], bevel: 0 })
    for (let i = 0; i < 11; i++) k.drum('timber', 0.08, 0.09, 1.1, { at: [2.5 + (i % 4) * 0.19 + (i > 7 ? 0.2 : i > 3 ? 0.1 : 0), 0.1 + Math.floor(i / 4) * 0.16, 1.8], turn: [Math.PI / 2, 0, 0], segments: 8 })
  })
  k.box('mudbrick', [60, 1.7, 0.5], { at: [0, 0.85, -11.5], bevel: 0.08 })
  k.box('thatch', [60.4, 0.16, 0.86], { at: [0, 1.76, -11.5], bevel: 0.06 })
}

/** Four fired heads wait on a low bench. */
function spareHeads(k: Tools) {
  ;(['long', 'high', 'round', 'square'] as const).forEach((face, i) => {
    k.within({ at: [-1.5 + (-0.72 + i * 0.48) * Math.cos(0.5), 0.5, 1.72 + (0.72 - i * 0.48) * Math.sin(0.5)], turn: [0, 0.5 + 0.14 * Math.sin(i * 2.3), 0] }, () => {
      k.shape('pottery', drape([[-0.245, 0.092, 0.092, 0], [-0.1, 0.082, 0.082, 0]], 4))
      carvedHead(k as Kit<string>, 'pottery', 'pottery', face, { fringe: false })
      k.ball('pottery', 0.09, { at: [-0.07, 0.27, -0.05], scale: [1, 1.1, 1], segments: 12, shade: 0.95 })
    })
  })
}
/** Carved heads come with dark painted eyes. On bare clay they are only shallow cuts. */
function unpainted<Name extends string>(parts: Parts<Name>) {
  for (const { geometry } of parts) {
    const color = geometry.getAttribute('color')
    for (let i = 0; i < color.count; i++) color.setXYZ(i, Math.max(0.5, color.getX(i)), Math.max(0.5, color.getY(i)), Math.max(0.5, color.getZ(i)))
  }
  return parts
}
export const yardModel = cachedModel(() => ({ yard: build(LOOKS, yard), heads: unpainted(sculptParts(build(LOOKS, spareHeads), 'pottery')) }))
export const DRYING: Matrix4[] = [-2.1, -1.05, 0, 1.05, 2.1].map(x =>
  new Matrix4().makeTranslation(3.9 + x * Math.cos(0.24), 0, -4.6 + x * Math.sin(0.24)).multiply(new Matrix4().makeRotationY(-0.24)))

/** What the collapse left of the soldier beside him. */
function shards(k: Tools) {
  k.within({ at: [1.05, 0.2, 0.62], turn: [1.32, 0.5, 0.25] }, () => {
    k.shape('pottery', drape([[-0.36, 0.33, 0.27, 0.09, 0, 0.4], [-0.35, 0.34, 0.28, 0.1], [-0.1, 0.27, 0.22, 0.05], [0.14, 0.26, 0.2, 0], [0.3, 0.29, 0.21, 0.02], [0.29, 0.25, 0.17, 0.02, 0, 0.3]], 7))
  })
  k.within({ at: [0.62, 0.245, 1.28], turn: [-0.5, 0.35, 1.14] }, () => {
    carvedHead(k as Kit<string>, 'pottery', 'pottery', 'round', { fringe: false })
    k.ball('pottery', 0.09, { at: [-0.07, 0.27, -0.05], segments: 12 })
  })
  const random = seeded(74)
  for (let i = 0; i < 22; i++) {
    const at: Vec = [0.6 + random() * 1.6, 0.09, 0.1 + random() * 1.7]
    k.shape('pottery', drape([[-0.02, 0.07 + random() * 0.07, 0.05 + random() * 0.05, 0.2], [0.02, 0.06 + random() * 0.05, 0.05 + random() * 0.03, 0.2]], 3), { at, turn: [random() * 0.7 - 0.35, random() * 6, random() * 0.7 - 0.35] })
  }
}
export const fragments = cachedModel(() => unpainted(sculptParts(build(LOOKS, shards))))

/** Thin flakes of lacquer that curl off the clay. */
export const flake = cachedModel(() => {
  const geometry = new PlaneGeometry(0.05, 0.042, 4, 1)
  const position = geometry.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / 0.025
    position.setZ(i, 0.013 * u * u)
    position.setY(i, position.getY(i) * (1 - 0.3 * clamp01(Math.abs(u))))
  }
  geometry.computeVertexNormals()
  return geometry
})
