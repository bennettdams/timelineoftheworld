import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three'

const SIZE = 32
const CELLS = 8 // The pattern repeats after this many units.

/** Irregular patterns, computed once and looked up by all shaders. Much faster than computing them for every pixel. */
let texture: Data3DTexture | undefined
export function noiseTexture() {
  if (texture) return texture
  const random = (x: number, y: number, z: number, salt: number) => {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647 + salt * 1274126177) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
  }
  const sum = new Float32Array(SIZE ** 3)
  ;[0.54, 0.28, 0.18].forEach((strength, octave) => {
    const cells = CELLS * 2 ** octave
    const grid = Float32Array.from({ length: cells ** 3 }, (_, i) => random(i % cells, Math.floor(i / cells) % cells, Math.floor(i / cells ** 2), octave))
    const steps = Array.from({ length: SIZE }, (_, i) => {
      const at = (i / SIZE) * cells
      const from = Math.floor(at)
      const t = at - from
      return { from, to: (from + 1) % cells, t: t * t * (3 - 2 * t) }
    })
    const mix = (a: number, b: number, t: number) => a + (b - a) * t
    const row = (x: (typeof steps)[number], y: number, z: number) => mix(grid[x.from + (y + z * cells) * cells], grid[x.to + (y + z * cells) * cells], x.t)
    let i = 0
    for (const z of steps) for (const y of steps) for (const x of steps) {
      sum[i++] += strength * mix(mix(row(x, y.from, z.from), row(x, y.to, z.from), y.t), mix(row(x, y.from, z.to), row(x, y.to, z.to), y.t), z.t)
    }
  })
  texture = new Data3DTexture(Uint8Array.from(sum, (value) => value * 255), SIZE, SIZE, SIZE)
  texture.format = RedFormat
  texture.minFilter = texture.magFilter = LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

/** Shader functions for irregular patterns. Needs a `uNoise` uniform with the texture above. */
export const NOISE = /* glsl */ `
uniform sampler3D uNoise;
float fbm(vec3 p) { return texture(uNoise, p / ${CELLS}.0).r; }
`
