import { BoxGeometry, CurvePath, LineCurve3, Vector3 } from 'three'
import { build, type Kit } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'
import type { SurfaceLook } from '../../scene/Surface'

export const looks = {
  casing: { material: 'limestone', tint: '#fff3d4', tile: 1.8 },
  core: { material: 'plaster', tint: '#d99c57', tile: 1 },
  sand: { material: 'sand', tint: '#e8b477', tile: 3 },
  rock: { material: 'plaster', tint: '#b37454', tile: 1 },
  wood: { tint: '#543026', tile: 2, grain: 'v', material: 'oak' },
  brass: { material: 'bronze', tint: '#e9a549', tile: 1 },
  passage: { tint: '#172239', tile: 1, glow: '#6fd8ff' },
  granite: { material: 'granite', tint: '#a94f3c', tile: 1 },
} satisfies Record<string, SurfaceLook>

type Point = [number, number]
type Builder = Kit<keyof typeof looks>

// North is on the left. One model unit is 25 metres. The openings are exaggerated.
const entrance: Point = [-4.06, 0.69]
const fork: Point = [-2.94, 0.13]
const junction: Point = [-1.46, 0.87]
const landing: Point = [0.26, 1.73]
const paths: Point[][] = [
  [entrance, fork, [-0.36, -1.16], [0.28, -1.16]],
  [fork, junction, [0, 0.87]],
  [junction, landing, [0.91, 1.73]],
]

export const routes = paths.map((points) => {
  const route = new CurvePath<Vector3>()
  const stops = points.map(([x, y]) => new Vector3(x, y, 0.17))
  stops.slice(1).forEach((end, i) => route.add(new LineCurve3(stops[i], end)))
  return route
})

export const floor = -2.04

export const pyramid = cachedModel(() => {
  const random = seeded(156)
  const base = build(looks, (kit) => {
    kit.box('wood', [11.5, 0.28, 5.75], { at: [0, floor + 0.14, -2.875], bevel: 0.08 })
    kit.box('brass', [11.38, 0.05, 5.69], { at: [0, -1.77, -2.845] })
    let y = -1.75
    for (const height of [0.25, 0.09, 0.48, 0.18, 0.37, 0.13, 0.25]) {
      kit.box(height < 0.16 || y > -0.3 ? 'sand' : 'rock', [11.18, height, 5.59], {
        at: [0, y + height / 2, -2.795], bevel: 0.025, shade: 0.68 + random() * 0.44,
      })
      y += height
    }
    // Chips of stone on the plateau around the foot of the pyramid.
    for (let i = 0; i < 80; i++) {
      const x = random() * 10.9 - 5.45
      const z = -random() * 5.45
      if (Math.max(Math.abs(x), -z) < 4.7) continue
      kit.box('core', [0.05 + random() * 0.2, 0.04 + random() * 0.09, 0.11], {
        at: [x, 0, z], turn: [0.3, random() * Math.PI, 0.1],
      })
    }
  })

  // Taper a half-block to the apex. A second copy closes the model for the exterior view.
  const casing = build(looks, (kit) => {
    const half = new BoxGeometry(9.2, 5.86, 4.6).translate(0, 2.93, -2.3)
    const p = half.getAttribute('position')
    const uv = half.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      const scale = 1 - p.getY(i) / 5.86
      p.setXYZ(i, p.getX(i) * scale, p.getY(i), p.getZ(i) * scale)
      const side = Math.abs(half.getAttribute('normal').getX(i)) > 0
      uv.setXY(i, side ? p.getZ(i) : p.getX(i), p.getY(i))
    }
    half.computeVertexNormals()
    kit.shape('casing', half, { shade: 1 })
  })

  const core = build(looks, (kit) => {
    const rows = 30
    const height = 5.86 / rows
    for (let row = 0; row < rows - 1; row++) {
      const edge = 4.6 * (1 - (row + 1) / rows) - 0.11
      let x = -edge
      while (edge - x > 0.001) {
        const width = edge - x > 0.79 ? 0.31 + random() * 0.26 : edge - x
        kit.box('core', [width, height, 0.07], {
          at: [x + width / 2, (row + 0.5) * height, 0.006], bevel: 0.012, shade: 0.78 + random() * 0.34,
        })
        x += width
      }
    }
  })

  const lower = build(looks, (kit) => {
    corridor(kit, paths[0])
    kit.box('passage', [0.78, 0.4, 0.14], { at: [0.29, -1.13, 0.062], bevel: 0.05 })
    for (let i = 0; i < 7; i++) {
      kit.box('rock', [0.12, random() * 0.09 + 0.035, 0.12], { at: [i * 0.11 - 0.04, -1.32, 0.085] })
    }
  })
  const middle = build(looks, (kit) => {
    corridor(kit, paths[1])
    kit.box('passage', [0.54, 0.36, 0.14], { at: [0, 0.93, 0.062] })
    for (const sign of [-1, 1]) {
      kit.box('sand', [0.39, 0.1, 0.16], { at: [sign * 0.151, 1.14, 0.09], turn: [0, 0, -sign * 0.43] })
    }
  })
  const gallery = build(looks, (kit) => {
    corridor(kit, [junction, landing], 0.34)
    corridor(kit, [landing, paths[2][2]])
  })
  const upper = build(looks, (kit) => {
    kit.box('passage', [0.75, 0.45, 0.14], { at: [0.91, 1.84, 0.062] })
    kit.box('granite', [0.86, 0.1, 0.14], { at: [0.91, 1.58, 0.08] })
    kit.box('granite', [0.33, 0.13, 0.12], { at: [1.08, 1.695, 0.15] })
    // Stacked spaces and a pitched roof above the King's Chamber.
    kit.box('passage', [0.71, 0.55, 0.08], { at: [0.91, 2.31, 0.06] })
    for (let i = 0; i < 5; i++) {
      kit.box('granite', [0.86, 0.068, 0.14], { at: [0.91, 2.05 + i * 0.113, 0.086] })
    }
    for (const sign of [-1, 1]) {
      kit.box('sand', [0.54, 0.105, 0.16], { at: [0.91 + sign * 0.218, 2.62, 0.1], turn: [0, 0, -sign * 0.43] })
    }
  })
  return { base, casing, core, lower, middle, gallery, upper }
})

// Reuse the light's waypoints so that the trace stays inside each passage.
function corridor(kit: Builder, points: Point[], height = 0.17) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]
    const [dx, dy] = [points[i][0] - x, points[i][1] - y]
    const length = Math.hypot(dx, dy)
    kit.within({ at: [x + dx / 2, y + dy / 2, 0.08], turn: [0, 0, Math.atan2(dy, dx)] }, () => {
      // Keep all the light stone borders behind the passages so each fork stays open.
      kit.box('sand', [length + 0.05, height + 0.075, 0.075], { at: [0, 0, -0.015] })
      kit.box('passage', [length + 0.06, height, 0.055], { at: [0, 0, 0.017] })
    })
  }
}
