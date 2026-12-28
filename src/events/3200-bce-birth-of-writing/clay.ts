import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three'
import { cachedModel } from '../../scene/model'
import { clamp01, ramp, seeded } from '../../scene/motion'

// All coordinates are on the face of the tablet, with y up and the reed pointing out along z.
type Stroke = [number, number, number, number]
export const barley: Stroke[] = [[1.12, -1.47, 1.06, 1.5]]
for (let i = 0; i < 5; i++) {
  const y = -0.75 + i * 0.42
  barley.push([1.09, y, 0.38 + i * 0.036, y + 0.47], [1.09, y + 0.04, 1.88 - i * 0.054, y + 0.49])
}
// Later ŠE. A long horizontal stem with three pairs of short diagonal wedges.
export const wedges: Stroke[] = [[0.21, 0, 2.13, 0]]
for (let i = 0; i < 3; i++) {
  const x = 0.44 + i * 0.55
  wedges.push([x, 0.76, x + 0.46, 0.02], [x, -0.76, x + 0.46, -0.02])
}
export const hollows = [[-1.6, 0.65], [-0.86, 0.68], [-1.57, -0.52], [-0.84, -0.49], [-0.15, 0.12]]

// Keep the comparison reversible. The same clock drives the clay, reed and captions.
export function changeAt(t: number) {
  const turn = ramp(t, 0.16, 0.32)
  const simplify = ramp(t, 0.38, 0.49)
  const stamp = clamp01((t - 0.54) / 0.28) * wedges.length
  const pressed = Math.floor(stamp) + clamp01((stamp % 1 - 0.28) / 0.34)
  return { turn, simplify, stamp, pressed }
}

type Change = ReturnType<typeof changeAt>

// Rotate the right-hand copy about its stalk, shrinking it to fit its half of the tablet.
// The outer pairs of grains converge on their neighbours. Reverse the endpoints so the
// broad end of each later wedge lands at the outside of the ear.
function changingStroke([x, y, a, b]: Stroke, index: number, { turn, simplify }: Change): Stroke {
  const angle = turn * Math.PI / 2
  const scale = 1 - 0.36 * ramp(turn, 0, 0.52)
  const c = Math.cos(angle) * scale
  const s = Math.sin(angle) * scale
  const pair = Math.floor((index - 1) / 2)
  const row = pair < 2 ? 2 : pair === 2 ? 1 : 0
  const target = index === 0 ? 0 : 1 + row * 2 + index % 2
  const [ax, ay, bx, by] = wedges[target]
  const mix = (from: number, to: number) => from + (to - from) * simplify
  return [
    mix(1.2 + c * (a - 1.09) - s * b, ax), mix(s * (a - 1.09) + c * b, ay),
    mix(1.2 + c * (x - 1.09) - s * y, bx), mix(s * (x - 1.09) + c * y, by),
  ]
}

const nx = 248
const ny = 200
const dx = 5.2 / nx
const dy = 4.2 / ny

export function face(x: number, y: number) {
  return 0.22 - 0.013 * x * x - 0.018 * y * y + 0.012 * Math.sin(4 * x + 2 * y) + 0.009 * Math.cos(5 * y - x)
}

/** A continuous skin over a domed face, rounded shoulders and a closed back. */
const cushion = cachedModel(() => {
  const positions: number[] = []
  const uv: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const rim: number[] = []
  const rand = seeded(153)
  function vertex(x: number, y: number, z: number, brightness: number) {
    positions.push(x, y, z)
    uv.push((x + z) / 2, (y + z) / 2)
    colors.push(brightness, brightness, brightness)
  }
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = i * dx - 2.6
      const y = j * dy - 2.1
      const edge = Math.max(0, Math.hypot(Math.max(0, Math.abs(x) - 1.98), Math.max(0, Math.abs(y) - 1.48)) / 0.62)
      const round = Math.max(0, edge - 0.55) ** 2
      const px = x - (x / 2.6) * 0.27 * round + 0.028 * Math.sin(4 * y + x) * edge
      const py = y - (y / 2.1) * 0.29 * round + 0.026 * Math.cos(3 * x - y) * edge
      vertex(px, py, face(px, py) - 0.31 * round + 0.003 * rand(), 0.92 + rand() * 0.085 + 0.028 * Math.cos(7 * x - y))
      const a = i + j * (nx + 1)
      if (i && j) indices.push(a - nx - 2, a - nx - 1, a, a, a - 1, a - nx - 2)
    }
  }
  const last = ny * (nx + 1) + nx
  for (let i = 0; i < nx; i++) rim.push(i)
  for (let j = 0; j < ny; j++) rim.push(nx + j * (nx + 1))
  for (let i = 0; i < nx; i++) rim.push(last - i)
  for (let j = ny; j > 0; j--) rim.push(j * (nx + 1))

  let prev = rim
  for (const [scale, depth, shade] of [[1.016, 0.061, 0.95], [1.021, 0.15, 0.93], [1.001, 0.37, 0.9], [0.965, 0.52, 0.85], [0.89, 0.61, 0.78]]) {
    const next = rim.map(a => {
      const index = positions.length / 3
      vertex(positions[a * 3] * scale, positions[a * 3 + 1] * scale, positions[a * 3 + 2] * (1 - depth) - depth, shade)
      return index
    })
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length
      indices.push(prev[i], next[i], next[j], next[j], prev[j], prev[i])
    }
    prev = next
  }
  const middle = positions.length / 3
  vertex(0, 0, -0.69, 0.8)
  prev.forEach((v, i) => indices.push(v, middle, prev[(i + 1) % prev.length]))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
})

// Mutable per visit. Rebuild only the writing area, and only when a mark changes.
export function makeTablet() {
  const geometry = cushion().clone()
  const position = geometry.getAttribute('position') as BufferAttribute
  const color = geometry.getAttribute('color') as BufferAttribute
  const normal = geometry.getAttribute('normal') as BufferAttribute
  const base = position.array.slice()
  const tint = color.array.slice()
  let previous = ''

  function cut([ax, ay, bx, by]: Stroke, kind: 'oval' | 'line' | 'wedge', amount: number) {
    if (amount <= 0 && kind !== 'wedge') return
    // At zero pressure a full groove is still visible under the cut end of the reed.
    const pressure = kind === 'wedge' ? ramp(amount, 0, 1) : 0
    const radius = kind === 'oval' ? 0.257 : 0.083 + 0.127 * pressure
    const margin = radius * 2
    const start = Math.floor((Math.min(ax, bx) - margin + 2.6) / dx)
    const end = Math.ceil((Math.max(ax, bx) + margin + 2.6) / dx)
    const bottom = Math.floor((Math.min(ay, by) - margin + 2.1) / dy)
    const top = Math.ceil((Math.max(ay, by) + margin + 2.1) / dy)
    const length = Math.hypot(bx - ax, by - ay)
    const ux = (bx - ax) / length
    const uy = (by - ay) / length
    for (let j = bottom; j <= top; j++) {
      for (let i = start; i <= end; i++) {
        const index = (j * (nx + 1) + i) * 3
        const x = base[index] - ax
        const y = base[index + 1] - ay
        const u = x * ux + y * uy
        const v = x * uy - y * ux
        const dist = Math.max(-u, u - length * (kind === 'line' ? amount : 1), 0)
        let r = Math.hypot(v, dist) / radius
        if (kind === 'oval') r = Math.hypot(v / radius, u / length)
        if (kind === 'wedge') {
          const wedge = Math.max(Math.abs(v) / radius + u / length, -u / radius * 2.4)
          r += pressure * (wedge - r)
        }
        if (r > 1.42) continue
        const strength = kind === 'oval' ? amount : 1
        const depth = kind === 'oval' ? 0.205 * (1 - r * r) : (0.104 + 0.126 * pressure) * (1 - r)
        const lip = Math.max(0, 1 - Math.abs(r - 1.04) * 3) * 0.014
        const z = base[index + 2] + strength * (lip - Math.max(0, depth))
        if (position.array[index + 2] < base[index + 2] && z >= position.array[index + 2]) continue
        position.array[index + 2] = z
        const shade = tint[index] * (1 - strength * 0.82 * (1 - ramp(r, 0.22, 1)))
        color.array[index] = color.array[index + 1] = color.array[index + 2] = shade
      }
    }
  }

  function write(count: number, drawing: number, change: Change | null) {
    const key = [count, drawing, change?.turn, change?.simplify, change?.pressed].join('/')
    if (key === previous) return
    previous = key
    position.array.set(base)
    color.array.set(tint)
    if (!change) {
      hollows.forEach(([x, y], i) => cut([x, y, x + 0.1, y + 0.38], 'oval', ramp(count - i, 0, 1)))
    } else {
      cut([0, -1.58, 0, 1.59], 'line', 1)
      if (change.simplify < 1) {
        barley.forEach((stroke, i) => cut(changingStroke(stroke, i, change), 'line', 1))
      } else {
        wedges.forEach((stroke, i) => cut(stroke, 'wedge', change.pressed - i))
      }
    }
    barley.forEach(([x, y, a, b], i) => {
      const shift = change ? -2.35 : 0
      cut([x + shift, y, a + shift, b], 'line', ramp(drawing - i, 0, 1))
    })
    // Central differences give the hollow its own highlights, even at grazing angles.
    const row = (nx + 1) * 3
    const p = position.array
    for (let j = 15; j <= ny - 15; j++) {
      for (let i = 15; i <= nx - 15; i++) {
        const a = (j * (nx + 1) + i) * 3 + 2
        const x = (p[a - 3] - p[a + 3]) / (2 * dx)
        const y = (p[a - row] - p[a + row]) / (2 * dy)
        const inv = 1 / Math.sqrt(x * x + y * y + 1)
        normal.setXYZ((a - 2) / 3, x * inv, y * inv, inv)
      }
    }
    position.needsUpdate = normal.needsUpdate = color.needsUpdate = true
  }
  return { geometry, write }
}
