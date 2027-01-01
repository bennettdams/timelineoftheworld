import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide } from 'three'
import { build, type Kit } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import type { SurfaceLook } from '../../scene/Surface'
import { LENGTH } from './geometry'

export const looks = {
  sand: { material: 'sand', tint: '#efbd76', tile: 1 },
  clay: { material: 'clay', tint: '#cf8a52', tile: 1 },
  rock: { material: 'plaster', tint: '#a95f42', tile: 1 },
  deep: { material: 'plaster', tint: '#7d4139', tile: 1 },
  green: { tint: '#8aa845', tile: 1 },
  river: { material: 'water', tint: '#3fa3bf', tile: 1 },
  sea: { material: 'water', tint: '#1f86c4', tile: 1 },
  marble: { material: 'marble', tint: '#fff3de', tile: 1 },
  shaft: { material: 'clay', tint: '#e2b98a', tile: 1, side: DoubleSide },
  roof: { tint: '#cb5a37', tile: 1 },
  mud: { material: 'clay', tint: '#d69a63', tile: 1 },
  dark: { tint: '#4b2f35', tile: 1 },
  bark: { material: 'oak', tint: '#8c5c38', tile: 1 },
  palm: { tint: '#5d8f3c', tile: 1 },
  fire: { tint: '#ffb63d', tile: 1 },
  path: { tint: '#fff5d6', tile: 1 },
  paving: { material: 'limestone', tint: '#dcc8a6', tile: 1 },
} satisfies Record<string, SurfaceLook>

type Builder = Kit<keyof typeof looks>
type Name = keyof typeof looks

export const ROD_HEIGHT = 2.1
/** Rods stand this far behind the cut edge. */
export const ROD_Z = -1.75
const SOUTH = 1.9
const COAST = -LENGTH - 1.55
const NORTH = -LENGTH - 3.1
const DEPTH = 5.2
const WELL = 0.36
/** Beside the rod, so that the morning shadow does not fall into it. */
export const WELL_X = 0.8
export const WELL_DEPTH = 1.12

const riverZ = (x: number) => -3.25 + Math.sin(x * 0.95 + 0.4) * 0.3 + Math.sin(x * 2.1) * 0.08

/** A block with enough divisions along x to follow the bend. */
function bar(kit: Builder, name: Name, [x0, x1]: number[], [y0, y1]: number[], [z0, z1]: number[], shade = 1) {
  const geometry = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0, Math.max(1, Math.ceil((x1 - x0) * 4)), 1, 1)
  const { position, normal, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + (x0 + x1) / 2
    const z = position.getZ(i) + (z0 + z1) / 2
    uv.setXY(i, normal.getX(i) ? z : x, normal.getY(i) ? z : position.getY(i))
  }
  kit.shape(name, geometry, { at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], shade })
}

/** A flat band across the land. */
function ribbon(kit: Builder, name: Name, [x0, x1]: number[], y: number, edges: (x: number) => [number, number], shade = 1) {
  const count = 72
  const points: number[] = []
  const at = (i: number, side: 0 | 1) => {
    const x = x0 + ((x1 - x0) * i) / count
    return [x, y, edges(x)[side]]
  }
  for (let i = 0; i < count; i++) {
    const [back, front, nextBack, nextFront] = [at(i, 0), at(i, 1), at(i + 1, 0), at(i + 1, 1)]
    points.push(...back, ...front, ...nextBack, ...nextBack, ...front, ...nextFront)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(points.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
  kit.shape(name, geometry, { shade })
}

function house(kit: Builder, x: number, z: number, [w, h, d]: [number, number, number], walls: Name, turn = 0) {
  kit.within({ at: [x, 0, z], turn: [0, turn, 0] }, () => {
    kit.box(walls, [w, h, d], { at: [0, h / 2, 0], bevel: 0.025 })
    kit.box('dark', [w * 0.2, h * 0.5, 0.02], { at: [w * 0.12, h * 0.25, d / 2 + 0.005], bevel: 0 })
    kit.box('dark', [w * 0.13, h * 0.17, 0.02], { at: [-w * 0.24, h * 0.62, d / 2 + 0.005], bevel: 0 })
    if (walls === 'marble') kit.drum('roof', 0.02, Math.max(w, d) * 0.78, h * 0.42, { at: [0, h * 1.2, 0], turn: [0, Math.PI / 4, 0], segments: 4, bevel: 0.01 })
    else kit.box(walls, [w * 1.05, 0.05, d * 1.05], { at: [0, h, 0], bevel: 0.015, shade: 1.12 })
  })
}

function palm(kit: Builder, x: number, z: number, size: number, turn: number) {
  kit.within({ at: [x, 0, z], turn: [0, turn, 0], scale: size }, () => {
    kit.drum('bark', 0.032, 0.055, 0.9, { at: [0.05, 0.45, 0], turn: [0, 0, -0.11], segments: 6, bevel: 0 })
    for (let i = 0; i < 7; i++) {
      kit.within({ at: [0.1, 0.89, 0], turn: [0, (i / 7) * Math.PI * 2, 0] }, () => {
        kit.ball('palm', 0.2, { at: [0.17, 0.02, 0], turn: [0, 0, -0.36], scale: [1.15, 0.17, 0.38], segments: 7 })
      })
    }
  })
}

export const land = cachedModel(() => {
  const random = seeded(240)

  const ground = build(looks, (kit) => {
    // Layers of rock, with a slot in the front edge for the well.
    const layers: [Name, number, number][] = [['sand', -0.22, 0], ['clay', -0.6, -0.22], ['rock', -WELL_DEPTH - 0.06, -0.6], ['deep', -1.5, -WELL_DEPTH - 0.06]]
    for (const [name, bottom, top] of layers) {
      const y = [bottom, top]
      const cut = name !== 'deep'
      if (cut) {
        bar(kit, name, [COAST, WELL_X - WELL], y, [-0.72, 0])
        bar(kit, name, [WELL_X + WELL, SOUTH], y, [-0.72, 0])
        bar(kit, name, [COAST, SOUTH], y, [-DEPTH, -0.72])
      } else bar(kit, name, [NORTH, SOUTH], y, [-DEPTH, 0])
    }
    bar(kit, 'rock', [NORTH, COAST], [-1.18, -0.75], [-DEPTH, 0], 0.92)
    bar(kit, 'sea', [NORTH, COAST], [-0.75, -0.07], [-DEPTH, 0])
    bar(kit, 'path', [COAST - 0.09, COAST], [-0.3, -0.055], [-DEPTH, 0.004])

    // The Nile runs north and fans out into its delta.
    const banks = (x: number) => 0.44 + 1.35 * ramp(-x, LENGTH - 2.6, LENGTH + 1.4)
    ribbon(kit, 'green', [COAST, SOUTH], 0.012, (x) => [Math.max(-DEPTH, riverZ(x) - banks(x)), riverZ(x) + banks(x) * 0.8])
    ribbon(kit, 'river', [COAST, SOUTH], 0.024, (x) => [riverZ(x) - 0.15, riverZ(x) + 0.15])
    for (const side of [-1, 1]) {
      const fork = -LENGTH + 1.7
      ribbon(kit, 'river', [COAST, fork], 0.022, (x) => {
        const z = riverZ(x) + side * ramp(-x, -fork, -COAST) * 0.95
        return [z - 0.075, z + 0.075]
      })
    }

    for (let i = 0; i < 22; i++) {
      const x = -LENGTH + 2.2 + random() * (LENGTH - 1.2)
      const side = random() < 0.5 ? -1 : 0.85
      palm(kit, x, riverZ(x) + side * (0.3 + random() * 0.12), 0.62 + random() * 0.36, random() * 6)
    }
    // Low dunes and loose stones in the desert.
    for (let i = 0; i < 9; i++) {
      kit.ball('sand', 0.5, { at: [-1.6 - random() * 5.6, -0.03, -1.5 - random() * 0.55], scale: [1 + random(), 0.16 + random() * 0.14, 0.62], segments: 14, shade: 1.02 })
    }
    for (let i = 0; i < 26; i++) {
      kit.ball('clay', 0.03 + random() * 0.05, { at: [-LENGTH + 1.4 + random() * (LENGTH - 0.4), 0.02, -0.25 - random() * 1.8], scale: [1.3, 0.8, 1], segments: 6 })
    }
    // Pale paving keeps the ground clear where the shadow falls.
    bar(kit, 'paving', [-0.4, 0.34], [0, 0.03], [ROD_Z - 0.68, -0.03])
    // Granite boulders and mudbrick houses at Syene.
    for (let i = 0; i < 8; i++) {
      kit.ball('rock', 0.1 + random() * 0.13, { at: [0.95 + random() * 0.75, 0.04, -4.25 - random() * 0.7], scale: [1.2, 0.8, 1], segments: 8 })
    }
    house(kit, 1.25, -1.45, [0.66, 0.5, 0.56], 'mud', -0.12)
    house(kit, 0.98, -2.12, [0.5, 0.68, 0.48], 'mud', 0.1)
    house(kit, 1.55, -2.2, [0.46, 0.42, 0.5], 'mud', -0.2)
    house(kit, 1.58, -0.7, [0.48, 0.36, 0.42], 'mud', 0.14)
  })

  const well = build(looks, (kit) => kit.within({ at: [WELL_X, 0, 0] }, () => {
    const height = WELL_DEPTH + 0.06
    // Half a shaft, open towards the viewer.
    kit.drum('shaft', WELL, WELL, height, { at: [0, -height / 2, 0], open: true, arc: [Math.PI / 2, Math.PI], segments: 20, shade: 0.8 })
    for (let i = 0; i < 6; i++) {
      kit.ring('dark', WELL - 0.004, 0.008, { at: [0, -0.16 - i * 0.18, 0], turn: [-Math.PI / 2, 0, 0], arc: Math.PI, segments: 20 })
    }
    kit.drum('river', WELL - 0.01, WELL - 0.01, 0.1, { at: [0, -WELL_DEPTH, 0], segments: 24, bevel: 0 })
    kit.ring('marble', WELL + 0.03, 0.065, { at: [0, 0.03, 0], turn: [-Math.PI / 2, 0, 0], arc: Math.PI, segments: 22, shade: 1.05 })
  }))

  const alexandria = build(looks, (kit) => {
    // The library, imagined as a columned hall. No picture of the real building survives.
    kit.within({ at: [-LENGTH + 1.95, 0, -2.3], scale: 0.92 }, () => {
      for (let i = 0; i < 3; i++) kit.box('marble', [1.72 - i * 0.12, 0.07, 1.22 - i * 0.12], { at: [0, 0.035 + i * 0.07, 0] })
      kit.box('marble', [1.06, 0.74, 0.62], { at: [0, 0.58, -0.05], shade: 0.8 })
      kit.box('dark', [0.22, 0.5, 0.02], { at: [0, 0.46, 0.27], bevel: 0 })
      for (let i = 0; i < 6; i++) for (const z of [-0.42, 0.42]) {
        kit.drum('marble', 0.05, 0.062, 0.74, { at: [-0.65 + i * 0.26, 0.58, z], segments: 10, bevel: 0 })
        kit.box('marble', [0.15, 0.045, 0.15], { at: [-0.65 + i * 0.26, 0.95, z], bevel: 0 })
      }
      kit.box('marble', [1.56, 0.13, 1.06], { at: [0, 1.03, 0] })
      for (const side of [-1, 1]) kit.box('roof', [1.68, 0.07, 0.66], { at: [0, 1.25, side * 0.28], turn: [side * 0.48, 0, 0] })
    })
    // The same paving, wide enough for the shadow at noon.
    bar(kit, 'paving', [-LENGTH - 1.32, -LENGTH + 0.6], [0, 0.03], [ROD_Z - 0.68, -0.03])
    const homes: [number, number, number, number, number][] = [
      [-0.98, -2.72, 0.4, 0.36, 0.38], [-0.4, -2.86, 0.46, 0.48, 0.4], [0.24, -2.8, 0.36, 0.34, 0.42],
      [-0.72, -3.42, 0.42, 0.42, 0.36], [1.32, -0.5, 0.4, 0.38, 0.34], [1.92, -0.46, 0.36, 0.3, 0.32],
    ]
    homes.forEach(([x, z, w, h, d], i) => house(kit, -LENGTH + x, z, [w, h, d], 'marble', (i % 3) * 0.12 - 0.12))

    // The lighthouse on its island.
    kit.within({ at: [COAST - 0.78, -0.07, -2.5] }, () => {
      kit.ball('clay', 0.5, { scale: [1, 0.2, 0.8], segments: 14 })
      kit.box('marble', [0.62, 0.12, 0.62], { at: [0, 0.13, 0] })
      kit.drum('marble', 0.23, 0.33, 1, { at: [0, 0.68, 0], turn: [0, Math.PI / 4, 0], segments: 4, bevel: 0.01 })
      kit.box('marble', [0.42, 0.06, 0.42], { at: [0, 1.2, 0] })
      kit.drum('marble', 0.13, 0.17, 0.5, { at: [0, 1.47, 0], segments: 8, bevel: 0.01 })
      kit.drum('marble', 0.08, 0.1, 0.22, { at: [0, 1.82, 0], segments: 12, bevel: 0.01 })
      kit.ball('fire', 0.095, { at: [0, 1.99, 0], scale: [0.8, 1.25, 0.8], segments: 10, shade: 1.25 })
      for (const y of [0.45, 0.72, 0.98]) kit.box('dark', [0.06, 0.1, 0.02], { at: [0, y, 0.24 - (y - 0.45) * 0.07], bevel: 0 })
    })
  })

  // Footsteps from one city to the other.
  const distance = build(looks, (kit) => {
    const count = 34
    for (let i = 0; i < count; i++) {
      const x = -LENGTH + 0.55 + (i / (count - 1)) * (LENGTH - 1.1)
      kit.box('path', [0.15, 0.035, 0.09], { at: [x, 0.012, -0.98 + (i % 2) * 0.11 + Math.sin(i * 0.4) * 0.07], bevel: 0.012, shade: 1.08 })
    }
  })
  return { ground, well, alexandria, distance }
})

export const rodLooks = { bronze: { material: 'bronze', tint: '#7a3f2a', tile: 1 }, gold: { material: 'bronze', tint: '#ffbe45', tile: 1 }, plinth: { material: 'marble', tint: '#fff0d2', tile: 1 } } satisfies Record<string, SurfaceLook>

export const rod = cachedModel(() => build(rodLooks, (kit) => {
  kit.drum('plinth', 0.2, 0.23, 0.06, { at: [0, 0.03, 0], segments: 24 })
  kit.drum('bronze', 0.045, 0.06, ROD_HEIGHT - 0.12, { at: [0, ROD_HEIGHT / 2, 0], segments: 14 })
  kit.drum('gold', 0.008, 0.072, 0.17, { at: [0, ROD_HEIGHT - 0.085, 0], segments: 14, bevel: 0.004 })
}))
