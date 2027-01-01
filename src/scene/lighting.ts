import {
  Box3, Color, Data3DTexture, DataTexture, DataUtils, EquirectangularReflectionMapping,
  HalfFloatType, LinearFilter, Ray, Sphere, SphericalHarmonics3, Vector3,
} from 'three'
import { LightProbeGridWebGL } from 'three/examples/jsm/lighting/LightProbeGridWebGL.js'
import { cachedModel } from './model'
import type { Vec } from './kit'

export function block(min: Vec, max: Vec, tint: string) {
  return { shape: new Box3(new Vector3(...min), new Vector3(...max)), albedo: new Color(tint) }
}

export function globe(center: Vec, radius: number, tint: string) {
  return { shape: new Sphere(new Vector3(...center), radius), albedo: new Color(tint) }
}

export function ground(y: number, tint: string) {
  return block([-50, y - 1, -50], [50, y, 50], tint)
}

/** The same openings admit direct sunlight, reflected light and the window shafts. */
export function windowWall(left: number, right: number, back: number, height: number,
  windows: { centres: number[]; y: number; width: number; height: number; depth: number }, tint: string) {
  const section = (x0: number, x1: number, y0: number, y1: number) =>
    block([x0, y0, back - windows.depth / 2], [x1, y1, back + windows.depth / 2], tint)
  const bottom = windows.y - windows.height / 2, top = windows.y + windows.height / 2
  const wall = [section(left, right, 0, bottom), section(left, right, top, height)]
  let start = left
  for (const x of windows.centres) {
    wall.push(section(start, x - windows.width / 2, bottom, top))
    start = x + windows.width / 2
  }
  return [...wall, section(start, right, bottom, top)]
}

type Sun = { from: Vec; color: string; strength: number }
type Setting = {
  center: Vec
  size: Vec
  resolution?: Vec
  reflectors: ReturnType<typeof block | typeof globe>[]
  capture?: Vec
  sky: string
  skyPower?: number
  sun: Sun
  later?: Sun[]
}

/** Define once per setting. The first visit computes the diffuse field and
 * the small reflection map. Each visit gets its own mutable probe texture. */
export function lighting(setting: Setting) {
  const { center, size, reflectors, sun, later = [] } = setting
  const daylight = [sun, ...later].map(light => ({
    direction: new Vector3(...light.from), color: new Color(light.color), power: light.strength,
  }))
  const sky = new Color(setting.sky).multiplyScalar(setting.skyPower ?? 0.52)
  const sunRays = daylight.map(({ direction }) => new Ray(new Vector3(), direction.clone().normalize()))
  const hit = new Vector3(), normal = new Vector3(), point = new Vector3()
  const bounce = new Color()

  /** First diffuse bounce from the sunlit surroundings. The sky
   * contributes along unblocked directions. Reuse each hit for every phase. */
  function radiance(ray: Ray, results: Color[]) {
    let nearest = Infinity
    let surface
    for (const reflector of reflectors) {
      const { shape } = reflector
      const intersection = shape instanceof Sphere ? ray.intersectSphere(shape, hit) : ray.intersectBox(shape, hit)
      if (!intersection) continue
      const d = ray.origin.distanceToSquared(hit)
      if (d >= nearest) continue
      surface = reflector
      nearest = d
      point.copy(hit)
    }
    if (!surface) {
      for (const result of results) result.copy(sky)
      return
    }
    const { shape, albedo } = surface
    if (shape instanceof Sphere) {
      normal.subVectors(point, shape.center).normalize()
    } else {
      normal.set(0, 0, 0)
      for (const axis of ['x', 'y', 'z'] as const) {
        if (Math.abs(point[axis] - shape.min[axis]) < 1e-5) normal[axis] = -1
        if (Math.abs(point[axis] - shape.max[axis]) < 1e-5) normal[axis] = 1
      }
    }
    point.addScaledVector(normal, 0.002)
    for (let i = 0; i < results.length; i++) {
      const light = daylight[i], shadow = sunRays[i]
      shadow.origin.copy(point)
      const cosine = normal.dot(shadow.direction)
      const lit = cosine > 0 && !reflectors.some(({ shape }) =>
        shape instanceof Sphere ? shadow.intersectsSphere(shape) : shadow.intersectsBox(shape))
      const result = results[i].copy(sky).multiplyScalar(0.24 + 0.22 * normal.y)
      if (lit) result.add(bounce.copy(light.color).multiplyScalar(cosine * light.power / Math.PI))
      result.multiply(albedo).multiplyScalar(0.81)
    }
  }

  // Keep the probe field inside the miniature. At its edges fade into the
  // hemisphere that lights the distant streets. Each texel contains four
  // consecutive components of Three's nine RGB spherical harmonics.
  const [nx, ny, nz] = setting.resolution ?? [12, 7, 12]
  const layer = nx * ny * 4
  const volume = layer * (nz + 2)
  const samples = 72

  function grid() {
    const probes = new LightProbeGridWebGL(...size, nx, ny, nz)
    probes.position.set(...center)
    probes.updateBoundingBox()
    return probes
  }

  const bake = cachedModel(() => {
    const probes = grid()
    const atlases = daylight.map(() => new Float32Array(7 * volume))
    const colors = daylight.map(() => new Color())
    const ray = new Ray()
    const directions = Array.from({ length: samples }, (_, i) => {
      const direction = new Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (i + 0.5) / samples), i * 2.399963)
      const basis: number[] = []
      SphericalHarmonics3.getBasisAt(direction, basis)
      return { direction, basis: basis.map(value => value * 4 * Math.PI / samples) }
    })
    const offsets = Array.from({ length: 27 }, (_, i) => Math.floor(i / 4) * volume + i % 4)
    for (let z = 1; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      probes.getProbePosition(x, y, z, ray.origin)
      const start = (z + 1) * layer + (y * nx + x) * 4
      for (const { direction, basis } of directions) {
        ray.direction.copy(direction)
        radiance(ray, colors)
        for (let t = 0; t < colors.length; t++) {
          const data = atlases[t], color = colors[t]
          for (let i = 0; i < 9; i++) {
            data[start + offsets[3 * i]] += color.r * basis[i]
            data[start + offsets[3 * i + 1]] += color.g * basis[i]
            data[start + offsets[3 * i + 2]] += color.b * basis[i]
          }
        }
      }
    }
    return atlases
  })

  /** Blend the baked light as the sun moves, including on a backwards scrub.
   * Only the small half-float atlas is mutable and belongs to this visit. */
  function create() {
    const probes = grid()
    const data = new Uint16Array(7 * volume)
    const texture = new Data3DTexture(data, nx, ny, 7 * (nz + 2))
    texture.type = HalfFloatType
    texture.minFilter = texture.magFilter = LinearFilter
    probes.texture = texture
    const atlases = bake()
    let previous = -1
    function update(time: number) {
      const step = Math.round(Math.max(0, Math.min(time, later.length)) * 96)
      if (step === previous) return
      previous = step
      const index = Math.floor(step / 96)
      const t = step / 96 - index
      const a = atlases[index], b = atlases[index + 1] ?? a
      for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(a[i] + t * (b[i] - a[i]))
      texture.needsUpdate = true
    }
    update(0)
    return { probes, update, texture }
  }

  // Small local reflection for bronze, iron and glass. Capture the sky and
  // architectural colours once, leaving the moving sun to the direct light.
  const reflections = cachedModel(() => {
    const w = 128, h = 64
    const data = new Uint8Array(w * h * 4)
    const ray = new Ray(new Vector3(...(setting.capture ?? center)))
    const colors = daylight.map(() => new Color())
    for (let i = 0; i < w * h; i++) {
      const u = (i % w + 0.5) / w, v = (Math.floor(i / w) + 0.5) / h
      ray.direction.setFromSphericalCoords(1, Math.PI * (1 - v), Math.PI * (1.5 - 2 * u))
      radiance(ray, colors)
      const c = colors[1] ?? colors[0]
      data.set([Math.min(255, c.r * 255), Math.min(255, c.g * 255), Math.min(255, c.b * 255), 255], i * 4)
    }
    const map = new DataTexture(data, w, h)
    map.mapping = EquirectangularReflectionMapping
    map.magFilter = map.minFilter = LinearFilter
    map.needsUpdate = true
    return map
  })

  return { sun, daylight, create, reflections }
}

export type Lighting = ReturnType<typeof lighting>
