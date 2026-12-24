import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Kit, Vec } from './kit'

/** Join horizontal outlines, starting at the front and going towards +x. */
export function carve(rows: Vec[][], { smooth = true, closed = true } = {}) {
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
  shape.setAttribute('uv', new Float32BufferAttribute(rows.flatMap(row => row.flatMap(([x, y]) => [x, y])), 2))
  const result = smooth ? shape : shape.toNonIndexed()
  result.computeVertexNormals()
  return result
}

type Profile = 'square' | 'round' | 'long' | 'laurel' | 'high'

/** Origin at ear height. The eyes and mouth are dark inlays in the skin mesh, so the marks
 * stay attached to every instance, even when the hair is white. Faces look towards +z. */
export function carvedHead<Name extends string>(kit: Kit<Name>, skin: Name, hair: Name, profile: Profile, { fringe = true } = {}) {
  const caesar = profile === 'laurel'
  const round = profile === 'round'
  const long = profile === 'long'
  const high = profile === 'high'
  const chin = round ? -0.175 : long ? -0.223 : -0.205
  const jaw = round ? 0.138 : long ? 0.079 : 0.145
  const width = round ? 0.193 : long ? 0.144 : 0.165
  // A broad flat cheek on either side of the nose, cut back at the temples.
  const section = (y: number, w: number, front: number, back: number): Vec[] => [
    [0, y, front], [w * 0.72, y, front - 0.021], [w, y, front - 0.086],
    [w, y, back + 0.066], [w * 0.64, y, back], [-w * 0.64, y, back],
    [-w, y, back + 0.066], [-w, y, front - 0.086], [-w * 0.72, y, front - 0.021],
  ]
  kit.shape(skin, carve([
    section(chin, jaw * 0.83, 0.164, -0.003),
    section(chin + 0.019, jaw, 0.181, -0.02),
    section(-0.085, width * 0.96, 0.171, -0.118),
    section(0.083, width, 0.171, -0.157),
    section(0.159, width * 0.91, 0.135, -0.145),
    section(0.191, width * 0.69, 0.083, -0.1),
  ]), { shade: 1 })
  const nose = (y: number, w: number, z: number): Vec[] => [[0, y, z], [w, y, 0.159], [-w, y, 0.159]]
  kit.shape(skin, carve([nose(-0.068, 0.033, 0.18), nose(-0.046, 0.044, round ? 0.228 : 0.263), nose(0.06, 0.016, 0.173)], { smooth: false }), { shade: 0.97 })
  for (const side of [-1, 1]) {
    kit.ball(skin, 0.049, { at: [side * width, -0.013, 0.012], scale: [0.59, 1, 0.83], segments: 7, shade: 0.94 })
    const angle = long ? -0.009 : caesar ? 0.016 : round ? 0.002 : high ? -0.002 : 0.01
    // A solid tapered stroke that wraps onto the side plane of the face.
    const stroke = (x: number, y: number, z: number, h: number): Vec[] => {
      const row: Vec[] = [[x, y - h, z], [x, y - h, z - 0.028], [x, y + h, z - 0.028], [x, y + h, z]]
      return side === 1 ? row : row.reverse()
    }
    const eye = carve([
      stroke(0.023, 0.028, 0.174, 0.015),
      stroke(width * 0.7, 0.025 + angle, 0.158, 0.007),
      stroke(width * 0.89, 0.029 + angle, 0.116, 0.001),
    ], { smooth: false })
    kit.shape(skin, eye, { scale: [side, 1, 1], shade: 0.032 })
  }
  kit.box(skin, [0.089, 0.009, 0.009], { at: [0, -0.109, 0.174], turn: [0, 0, round ? 0.06 : -0.045], bevel: 0, shade: 0.1 })

  // The hairline climbs from a low nape to a swept crest above the forehead.
  const cap = (w: number, depth: number, y: number, rise: number, sweep: number): Vec[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI / 6
      const front = Math.cos(a)
      return [Math.sin(a) * w + sweep, y + front * rise + Math.sin(a) * 0.022, front * depth - 0.03]
    })
  if (high) {
    kit.shape(hair, carve([
      section(-0.1, width * 0.84, 0.02, -0.128),
      section(-0.053, width + 0.009, 0.086, -0.167),
      section(0.086, width + 0.018, 0.123, -0.178),
      section(0.136, width + 0.005, 0.12, -0.169),
      section(0.165, width * 0.83, 0.104, -0.128),
    ]), { shade: 0.88 })
    return
  }
  kit.shape(hair, carve([
    cap(width * 0.92, 0.19, 0.006, 0.138, 0),
    cap(width + 0.023, 0.21, 0.052, 0.106, 0),
    cap(width + 0.028, 0.21, 0.125, 0.065, -0.011),
    cap(width * 0.85, 0.158, 0.208, 0.021, -0.02),
    cap(width * 0.52, 0.088, 0.233, 0, -0.015),
  ]), { shade: 0.9 })
  if (!fringe) return
  if (caesar) {
    kit.ball(hair, 0.083, { at: [-0.032, 0.19, 0.111], scale: [1.53, 0.79, 0.98], turn: [0, -0.36, 0.22], segments: 9, shade: 1.08 })
  } else if (long) {
    kit.ball(hair, 0.095, { at: [0.053, 0.169, 0.112], scale: [1.48, 0.92, 0.84], turn: [0, 0.18, 0.45], segments: 8, shade: 1.1 })
  } else {
    kit.ball(hair, 0.094, { at: [-0.045, round ? 0.13 : 0.166, 0.127], scale: [1.57, 0.72, 0.84], turn: [0, -0.24, 0.21], segments: 8, shade: 1.08 })
    kit.ball(hair, 0.074, { at: [0.114, 0.127, 0.095], scale: [1.06, 0.85, 1.1], turn: [0, 0, -0.48], segments: 7 })
  }
}
