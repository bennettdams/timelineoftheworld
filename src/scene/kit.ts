import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Curve,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './motion'
import type { SurfaceLook } from './Surface'

export type Vec = [number, number, number]

type Place = {
  at?: Vec
  /** Rotation in radians. */
  turn?: Vec
  scale?: Vec | number
  /** Brightness of this piece. By default every piece differs a little from the next. */
  shade?: number
}

/**
 * Builds a detailed object out of many simple pieces. All pieces of the same material end up in one
 * geometry, so hundreds of planks and stones cost a single draw call. Textures keep their real size
 * on every piece, whatever its shape.
 */
export class Kit<Name extends string> {
  private pieces = new Map<Name, BufferGeometry[]>()
  private random: () => number
  private frame = new Matrix4()

  constructor(private looks: Record<Name, SurfaceLook>, seed = 7) {
    this.random = seeded(seed * 7919)
  }

  /** Everything built inside `build` is moved, turned and scaled together. */
  within(place: Place, build: () => void) {
    const outer = this.frame
    this.frame = outer.clone().multiply(matrixOf(place))
    build()
    this.frame = outer
  }

  /** A block with worn edges. Wood grain follows its longest side. */
  box(name: Name, [w, h, d]: Vec, place: Place & { bevel?: number } = {}) {
    const bevel = Math.min(place.bevel ?? 0.02, w * 0.45, h * 0.45, d * 0.45)
    // Small trim and distant structures need only six flat faces.
    const geometry = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new BoxGeometry(w, h, d)
    const { tile, grain } = this.looks[name]
    const longest = w >= h && w >= d ? 0 : h >= d ? 1 : 2
    // Bricks and stones continue from one block to the next. Every plank is cut from another tree.
    const shift: Vec = grain ? [this.random() * 9, this.random() * 9, this.random() * 9] : (place.at ?? [0, 0, 0])
    const position = geometry.getAttribute('position')
    const uv = geometry.getAttribute('uv')
    const perSide = position.count / 6
    const point = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const side = Math.floor(i / perSide) >> 1 // 0 = x, 1 = y, 2 = z
      point.fromBufferAttribute(position, i)
      const [a, b] = side === 0 ? [2, 1] : side === 1 ? [0, 2] : [0, 1]
      const u = point.getComponent(a) + shift[a]
      const v = point.getComponent(b) + shift[b]
      const swap = grain && longest !== side && (grain === 'v' ? longest === a : longest === b)
      uv.setXY(i, (swap ? v : u) / tile, (swap ? u : v) / tile)
    }
    return this.add(name, geometry, place)
  }

  /** A cylinder, cone or pipe standing upright, centred on `at`. */
  drum(name: Name, top: number, bottom: number, height: number, place: Place & { bevel?: number; open?: boolean; segments?: number; arc?: [number, number] } = {}) {
    const { open = false, segments = 28, arc = [0, Math.PI * 2] } = place
    if (open) {
      const geometry = new CylinderGeometry(top, bottom, height, segments, 1, true, arc[0], arc[1])
      return this.wrap(name, geometry, ((top + bottom) / 2) * arc[1], height, place)
    }
    const bevel = Math.min(place.bevel ?? 0.02, height * 0.4, Math.max(top, bottom) * 0.4)
    const half = height / 2
    const profile: [number, number][] = [[bottom - bevel * 1.2, -half], [bottom - bevel, -half], [bottom, -half + bevel], [bottom, -half + bevel * 1.2], [top, half - bevel * 1.2], [top, half - bevel], [top - bevel, half], [top - bevel * 1.2, half]]
    return this.lathe(name, [[0, -half], ...profile, [0, half]].map(([r, y]) => [Math.max(0, r), y]), place)
  }

  /** A round shape turned from a profile of [radius, height] points, from bottom to top. */
  lathe(name: Name, profile: [number, number][] | number[][], place: Place & { segments?: number; arc?: [number, number] } = {}) {
    const points = profile.map(([r, y]) => new Vector2(r, y))
    const [start, length] = place.arc ?? [0, Math.PI * 2]
    const geometry = new LatheGeometry(points, place.segments ?? 28, start, length)
    let along = 0
    const lengths = points.map((point, i) => (along += i ? point.distanceTo(points[i - 1]) : 0))
    const uv = geometry.getAttribute('uv')
    const { tile } = this.looks[name]
    const around = Math.max(1, Math.round((Math.max(...points.map(({ x }) => x)) * length) / tile))
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, lengths[i % points.length] / tile)
    return this.add(name, geometry, place)
  }

  /** A round bar that follows a curve. */
  tube(name: Name, curve: Curve<Vector3>, radius: number, place: Place & { segments?: number; sides?: number } = {}) {
    const geometry = new TubeGeometry(curve, place.segments ?? 40, radius, place.sides ?? 10)
    // Along a tube, u is its length.
    return this.wrap(name, geometry, curve.getLength(), radius * Math.PI * 2, place)
  }

  ring(name: Name, radius: number, thickness: number, place: Place & { segments?: number; arc?: number } = {}) {
    const arc = place.arc ?? Math.PI * 2
    const geometry = new TorusGeometry(radius, thickness, 8, place.segments ?? 36, arc)
    return this.wrap(name, geometry, radius * arc, thickness * Math.PI * 2, place)
  }

  ball(name: Name, radius: number, place: Place & { segments?: number } = {}) {
    const segments = place.segments ?? 16
    return this.wrap(name, new SphereGeometry(radius, segments, Math.ceil(segments * 0.7)), radius * 6, radius * 3, place)
  }

  /** Any other geometry. Its texture coordinates are taken as distances. */
  shape(name: Name, geometry: BufferGeometry, place: Place = {}) {
    const uv = geometry.getAttribute('uv')
    const { tile } = this.looks[name]
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile)
    return this.add(name, geometry, place)
  }

  /** One geometry for each material that was used. */
  finish() {
    return [...this.pieces].map(([name, pieces]) => ({ name, geometry: mergeGeometries(pieces) }))
  }

  private wrap(name: Name, geometry: BufferGeometry, length: number, height: number, place: Place) {
    const { tile } = this.looks[name]
    const uv = geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * length) / tile, (uv.getY(i) * height) / tile)
    return this.add(name, geometry, place)
  }

  private add(name: Name, geometry: BufferGeometry, place: Place) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    const occlusion = flat.getAttribute('occlusion')
    for (const key of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(key)) flat.deleteAttribute(key)
    flat.clearGroups()
    flat.applyMatrix4(this.frame.clone().multiply(matrixOf(place)))
    const shade = place.shade ?? 0.88 + this.random() * 0.2
    const colors = new BufferAttribute(new Float32Array(flat.getAttribute('position').count * 3).fill(shade), 3)
    if (occlusion) for (let i = 0; i < colors.count; i++) {
      const value = shade * occlusion.getX(i)
      colors.setXYZ(i, value, value, value)
    }
    flat.setAttribute('color', colors)
    const pieces = this.pieces.get(name)
    if (pieces) pieces.push(flat)
    else this.pieces.set(name, [flat])
    return this
  }
}

export function build<Name extends string>(looks: Record<Name, SurfaceLook>, make: (kit: Kit<Name>) => void, seed?: number) {
  const kit = new Kit(looks, seed)
  make(kit)
  return kit.finish()
}
export type Parts<Name extends string = string> = { name: Name; geometry: BufferGeometry }[]

function matrixOf({ at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Place) {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...turn)),
    typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale),
  )
}

