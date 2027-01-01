import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import { seeded } from './motion'

export type Pattern = 'limestone' | 'setts' | 'slate' | 'oak' | 'linen' | 'plaster' | 'bronze' | 'iron'
  | 'brick' | 'marble' | 'sand' | 'clay' | 'granite' | 'concrete' | 'asphalt' | 'regolith'
  | 'foil' | 'paper' | 'matting'
const tau = Math.PI * 2
const fract = (x: number) => x - Math.floor(x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

// Periodic value noise. Each frequency wraps exactly once around the tile.
const random = seeded(1789)
const values = Float32Array.from({ length: 256 * 256 }, random)
const sample = (x: number, y: number) => values[(x & 255) + (y & 255) * 256]
function noise(u: number, v: number, w: number, h = w) {
  const x = u * w, y = v * h
  const i = Math.floor(x), j = Math.floor(y)
  const l = (i % w + w) % w, r = (l + 1) % w
  const b = (j % h + h) % h, t = (b + 1) % h
  const f = smooth(x - i)
  return mix(mix(sample(l, b), sample(r, b), f), mix(sample(l, t), sample(r, t), f), smooth(y - j))
}

// Return linear reflectance, height and roughness. The relief and albedo
// share the exact same edges, including around the corners of worn stones.
function surface(kind: Pattern, u: number, v: number) {
  const pores = noise(u, v, 124) - 0.5
  const variation = noise(u, v, 9) - 0.5
  if (kind === 'marble') {
    // Meandering mineral veins, quiet enough to leave carved features legible.
    const warp = noise(u, v, 4) + 0.19 * noise(u, v, 13) + 0.022 * pores
    const vein = smooth(1 - 7 * Math.abs(Math.sin(tau * (u + v + 0.54 * warp))))
    return [0.96 - vein * 0.054 + variation * 0.037, 0.014 * pores, 0.48 + 0.13 * variation]
  }
  if (kind === 'clay') {
    const grain = 0.6 * noise(u, v, 24) + 0.4 * noise(u, v, 48) - 0.5
    return [0.95 + 0.08 * variation + 0.07 * grain, 0.12 * grain + 0.075 * pores, 0.84 + 0.12 * grain]
  }
  if (kind === 'sand' || kind === 'regolith') {
    const wind = kind === 'sand' ? Math.sin(tau * (v * 8 + noise(u, v, 4))) : 0
    const relief = 0.33 * variation + 0.11 * wind + 0.34 * pores
    return [0.93 + 0.23 * relief, relief * 0.62, 0.95]
  }
  if (kind === 'granite' || kind === 'asphalt' || kind === 'concrete') {
    const chips = noise(u, v, 62) - 0.5
    const aggregate = (chips + pores) * (kind === 'concrete' ? 0.12 : 0.3)
    return [0.93 + 0.12 * variation + aggregate, 0.16 * pores + aggregate, kind === 'granite' ? 0.61 : 0.89]
  }
  if (kind === 'foil') {
    const crease = Math.abs(noise(u, v, 11) - 0.5) + 0.45 * Math.abs(noise(u, v, 29) - 0.5)
    return [0.97 - 0.11 * crease, 1.7 * crease, 0.3 + crease * 0.33]
  }
  if (kind === 'paper') {
    const fibre = noise(u, v, 32, 113) - 0.5
    return [0.97 + 0.048 * fibre, 0.04 * fibre, 0.93]
  }
  if (kind === 'matting') {
    const strips = Math.cos(tau * 16 * u) * Math.cos(tau * 16 * v)
    return [0.92 + 0.09 * strips + 0.07 * variation, 0.15 * strips + 0.05 * pores, 0.84]
  }
  if (kind === 'linen') {
    const warp = Math.cos(tau * u * 40), weft = Math.cos(tau * v * 40)
    const over = Math.cos(tau * u * 20) * Math.cos(tau * v * 20)
    const thread = mix(warp, weft, 0.5 + 0.5 * over)
    return [0.915 + 0.018 * thread, 0.039 * thread, 0.95]
  }
  if (kind === 'oak') {
    const across = u + 0.029 * noise(u, v, 5, 2) + 0.009 * noise(u, v, 14, 3)
    const ring = Math.sin(tau * 19 * across)
    const grain = noise(across, v, 84, 5) - 0.5
    const latewood = smooth((ring - 0.4) * 1.8)
    return [0.91 - 0.14 * latewood + 0.2 * grain + 0.14 * variation, 0.11 * grain - 0.06 * latewood, 0.68 + 0.13 * grain]
  }
  if (kind === 'plaster') return [0.94 + variation * 0.06 + pores * 0.04, 0.07 * pores, 0.92]
  if (kind === 'bronze' || kind === 'iron') {
    const age = smooth(0.35 + variation + 0.3 * pores)
    return [0.98 - 0.19 * age, 0.025 * pores, (kind === 'bronze' ? 0.29 : 0.42) + age * 0.27]
  }

  const slate = kind === 'slate', paving = kind === 'setts', brick = kind === 'brick'
  const columns = slate ? 12 : paving ? 8 : brick ? 6 : 5
  const rows = slate ? 16 : paving ? 12 : brick ? 14 : 10
  const drift = paving ? 0.064 : slate || brick ? 0 : 0.023
  const y = (v + drift * variation * 0.23) * rows
  const row = (Math.floor(y) + rows) % rows
  // Offset each joint independently, sharing it between both neighbours.
  // Repeat the first joint at the far end of each course.
  const shift = (i: number) => (sample((i + columns) % columns, row + 31) - 0.5) * (slate || brick ? 0 : paving ? 0.46 : 0.26)
  const x = (u + drift * (noise(u, v, 6) - 0.5) * 0.3) * columns + (row & 1) * 0.5
  let col = Math.floor(x)
  if (x < col + shift(col)) col--
  else if (x >= col + 1 + shift(col + 1)) col++
  const tone = sample((col + columns) % columns, row)
  const radius = paving ? 0.22 : slate ? 0.055 : 0.1
  const joint = Math.min(x - col - shift(col), col + 1 + shift(col + 1) - x)
  const dx = radius - joint * rows / columns
  const dy = Math.abs(fract(y) - 0.5) - 0.5 + radius
  const edge = radius - Math.hypot(Math.max(0, dx), Math.max(0, dy)) - Math.min(0, Math.max(dx, dy))
  const bevel = smooth((edge + drift * pores) / (paving ? 0.118 : 0.078))
  const face = 0.79 + 0.2 * tone + 0.09 * variation + 0.05 * pores
  const height = slate ? fract(y) * 0.68 + bevel * 0.22 : bevel * (0.75 + 0.14 * tone) + 0.13 * variation
  return [mix(brick ? 0.52 : paving ? 0.59 : 0.61, face, bevel), height + 0.045 * pores, 0.96 - bevel * (paving ? 0.25 : 0.12)]
}

function tile(bytes: Uint8Array, size: number) {
  const texture = new DataTexture(bytes, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function generate(kind: Pattern) {
  const size = kind === 'setts' ? 512 : 256
  const height = new Float32Array(size * size)
  const color = new Uint8Array(height.length * 4)
  const normals = new Uint8Array(color.length)
  const rough = new Uint8Array(color.length)
  for (let i = 0; i < height.length; i++) {
    const [value, h, r] = surface(kind, (i % size) / size, Math.floor(i / size) / size)
    height[i] = h
    color.fill(Math.min(255, value * 255), i * 4, i * 4 + 3)
    color[4 * i + 3] = 255
    rough[4 * i + 1] = r * 255
  }
  const at = (x: number, y: number) => height[(x & (size - 1)) + (y & (size - 1)) * size]
  const strength = kind === 'setts' ? 0.84 : kind === 'slate' ? 0.48 : 0.68
  for (let i = 0; i < height.length; i++) {
    const x = i % size, y = Math.floor(i / size)
    const dx = strength * (at(x - 1, y) - at(x + 1, y))
    const dy = strength * (at(x, y - 1) - at(x, y + 1))
    const k = 127.5 / Math.hypot(dx, dy, 1)
    normals.set([128 + dx * k, 128 + dy * k, 128 + k, 255], i * 4)
  }
  return { map: tile(color, size), normalMap: tile(normals, size), roughnessMap: tile(rough, size) }
}

const maps = new Map<Pattern, ReturnType<typeof generate>>()
export function textureSet(kind: Pattern) {
  let textures = maps.get(kind)
  if (!textures) {
    textures = generate(kind)
    maps.set(kind, textures)
  }
  return textures
}
