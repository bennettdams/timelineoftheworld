import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import type { Kit, Vec } from './kit'

/** Join horizontal outlines, starting at the front and going towards +x. */
export function carve(rows: Vec[][], { smooth = true, closed = true, occlusion }: {
  smooth?: boolean
  closed?: boolean
  occlusion?: number[][]
} = {}) {
  const shape = new BufferGeometry()
  const n = rows[0].length
  const indices: number[] = []
  for (let row = 1; row < rows.length; row++) {
    for (let i = 0; i < n; i++) {
      const a = (row - 1) * n + i
      const b = (row - 1) * n + (i + 1) % n
      indices.push(a, b, a + n, a + n, b, b + n)
    }
  }
  const last = (rows.length - 1) * n
  if (closed) {
    for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  }
  shape.setIndex(indices)
  shape.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3))
  if (occlusion) shape.setAttribute('occlusion', new Float32BufferAttribute(occlusion.flat(), 1))
  // Keep the broad planes of each cut, softening just the transition at a ridge.
  shape.computeVertexNormals()
  const result = shape.toNonIndexed()
  const positions = result.getAttribute('position')
  const normals = result.getAttribute('normal')
  const uv = new Float32BufferAttribute(new Float32Array(positions.count * 2), 2)
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i)
    b.fromBufferAttribute(positions, i + 1).sub(a)
    c.fromBufferAttribute(positions, i + 2).sub(a)
    const face = b.cross(c).normalize()
    // Project on the broadest plane so cloth keeps its grain around the sides.
    const side = Math.abs(face.x) > Math.abs(face.z)
    const top = Math.abs(face.y) > Math.max(Math.abs(face.x), Math.abs(face.z))
    for (let j = i; j < i + 3; j++) {
      a.fromBufferAttribute(positions, j)
      uv.setXY(j, side && !top ? a.z : a.x, top ? a.z : a.y)
      a.fromBufferAttribute(normals, j).lerp(face, smooth ? 0.48 : 1).normalize()
      normals.setXYZ(j, a.x, a.y, a.z)
    }
  }
  return result.setAttribute('uv', uv)
}

type Profile = 'square' | 'round' | 'long' | 'laurel' | 'high'

/** Origin at ear height. The eyes and mouth are dark inlays in the skin mesh, so the marks
 * stay attached to every instance, even when the hair is white. Faces look towards +z. */
export function carvedHead<Name extends string>(kit: Kit<Name>, skin: Name, hair: Name, profile: Profile, { fringe = true } = {}) {
  const caesar = profile === 'laurel'
  const round = profile === 'round'
  const long = profile === 'long'
  const high = profile === 'high'
  const chin = round ? -0.176 : long ? -0.239 : -0.211
  const jaw = round ? 0.134 : long ? 0.084 : 0.131
  const width = round ? 0.181 : long ? 0.132 : 0.152
  const point = caesar ? 0.228 : round ? 0.179 : 0.209

  // The cut under the jaw runs up and back to the ear. Leave a long, flat
  // cheek between the temple and the projecting corner of the chin.
  const section = (y: number, w: number, z: number, back: number, rise = 0): Vec[] => [
    [0, y, z], [w * 0.62, y, z - 0.012], [w, y + rise * 0.35, z - 0.098],
    [w * 0.95, y + rise, back + 0.049], [w * 0.59, y + rise, back],
    [-w * 0.59, y + rise, back], [-w * 0.95, y + rise, back + 0.049],
    [-w, y + rise * 0.35, z - 0.098], [-w * 0.62, y, z - 0.012],
  ]
  kit.shape(skin, carve([
    section(chin, jaw * 0.91, point - 0.012, -0.043, 0.104),
    section(chin + 0.012, jaw, point, -0.076, 0.107),
    section(-0.027, width, 0.181, -0.152),
    section(0.082, width, 0.181, -0.155),
    section(0.153, width * 0.92, 0.15, -0.14),
    section(0.191, width * 0.65, 0.081, -0.1),
  ], { smooth: false }), { shade: 1 })

  const nose = (y: number, w: number, z: number): Vec[] => [[0, y, z], [w, y, 0.161], [-w, y, 0.161]]
  kit.shape(skin, carve([
    nose(-0.065, 0.038, 0.193), nose(-0.052, 0.046, round ? 0.244 : 0.278), nose(0.065, 0.018, 0.181),
  ], { smooth: false }), { shade: 0.98 })
  for (const side of [-1, 1]) {
    kit.drum(skin, 0.047, 0.05, 0.044, { at: [side * width, -0.007, 0.006], turn: [0, 0, -side * Math.PI / 2], segments: 9, bevel: 0.012, shade: 0.94 })
    // Bend the stroke at the cheekbone. Its outside tip all but vanishes
    // towards the ear, leaving a black wedge in profile.
    const tilt = long ? -0.019 : caesar ? 0.017 : round ? -0.004 : high ? -0.012 : 0.012
    const stroke = (x: number, y: number, z: number, h: number): Vec[] => {
      const row: Vec[] = [[x, y - h, z], [x, y - h, z - 0.018], [x, y + h, z - 0.018], [x, y + h, z]]
      return side === 1 ? row : row.reverse()
    }
    const eye = carve([
      stroke(0.025, 0.041, 0.185, 0.016),
      stroke(width * 0.62, 0.041 + tilt * 0.48, 0.175, 0.012),
      stroke(width * 1.01, 0.041 + tilt, 0.091, 0.001),
    ], { smooth: false })
    kit.shape(skin, eye, { scale: [side, 1, 1], shade: 0.023 })
  }
  const mouth = 0.181 + (point - 0.181) * (0.082 / (-chin - 0.039))
  kit.box(skin, [0.086, 0.009, 0.012], { at: [0, -0.109, mouth], turn: [0, 0, round ? 0.07 : -0.055], bevel: 0, shade: 0.08 })

  // A low nape and an offset part, cut as one swept silhouette. Pull the
  // leading edge back for a receding hairline and forward for a loose curl.
  const sweep = long ? 1 : -1
  const cap = (w: number, depth: number, y: number, rise: number, offset: number): Vec[] =>
    Array.from({ length: 14 }, (_, i) => {
      const angle = i * Math.PI / 7
      const x = Math.sin(angle), z = Math.cos(angle)
      return [x * w + offset * sweep, y + z * rise - sweep * x * 0.025, z * depth - 0.035]
    })
  if (high) {
    kit.shape(hair, carve([
      section(-0.114, width * 0.84, 0.034, -0.138),
      section(-0.044, width + 0.014, 0.067, -0.193),
      section(0.061, width + 0.024, 0.11, -0.19),
      section(0.124, width + 0.008, 0.094, -0.162),
      section(0.173, width * 0.75, 0.055, -0.116),
    ]), { shade: 0.86 })
    return
  }
  kit.shape(hair, carve([
    cap(width * 0.95, 0.192, -0.011, 0.137, 0),
    cap(width + 0.028, 0.217, 0.022, 0.124, 0),
    cap(width + (round ? 0.044 : 0.033), 0.228, 0.109, 0.065, 0.005),
    cap(width * 0.91, 0.174, 0.195, 0.017, 0.021),
    cap(width * 0.48, 0.087, 0.229, 0, 0.027),
  ]), { shade: 0.87 })
  if (!fringe) return
  if (!caesar) {
    // One turned-under lock breaks the crest at the temple.
    kit.ball(hair, 0.079, { at: [sweep * (width - 0.011), 0.087, 0.078], turn: [0.61, 0, sweep * 0.36], scale: [0.87, 1, 1.21], segments: 8, shade: 0.96 })
  }
  const lock = (y: number, w: number, d: number, x: number, z: number): Vec[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = i * Math.PI / 4
      return [sweep * x + w * Math.sin(a), y + sweep * 0.026 * Math.sin(a), z + d * Math.cos(a)]
    })
  kit.shape(hair, carve([
    lock(round ? 0.076 : 0.094, 0.041, 0.035, -0.064, 0.152),
    lock(0.126, 0.108, 0.064, -0.027, 0.146),
    lock(0.176, 0.125, 0.082, 0.014, 0.119),
    lock(0.226, 0.077, 0.069, 0.037, 0.061),
  ]), { shade: 1.08 })
}

/** A garment from hem to shoulder. Shift the centre forwards at each cut
 * for a bent elbow or backwards for a billowing skirt. */
export function drape(rows: [y: number, width: number, depth: number, pleat: number, z?: number, shade?: number][], folds = 5) {
  // For gathered cloth, carry the shade inside a pleat around the arm
  // with the cloth. Leave bare limbs and smooth fabric untouched.
  const shaded = rows.some(row => row[5] !== undefined)
  const occlusion = shaded ? rows.map(() => [] as number[]) : undefined
  return carve(rows.map(([y, w, d, pleat, z = 0, shade = 1], row) =>
    Array.from({ length: folds * 4 }, (_, i): Vec => {
      const a = i * Math.PI / (folds * 2)
      const ripple = Math.cos(folds * a + y * 1.7)
      const r = 1 + pleat * ripple
      occlusion?.[row].push(shade * (1 + Math.min(0, ripple) * Math.min(0.39, pleat * 3.6)))
      return [w * r * Math.sin(a), y + w * pleat * (Math.sin(a) + 0.32 * ripple), z + d * r * Math.cos(a)]
    }),
  ), { occlusion })
}
