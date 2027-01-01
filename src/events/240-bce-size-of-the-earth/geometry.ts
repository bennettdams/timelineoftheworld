import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three'
import type { Parts } from '../../scene/kit'

/** The shadow angle, one fiftieth of a circle. */
export const ANGLE = (Math.PI * 2) / 50
/** Distance from Syene to Alexandria along the ground, in model units. */
export const LENGTH = 9
/** The bend that would be true to scale. */
export const TRUE_BEND = ANGLE / LENGTH

/**
 * Bends a flat model around a circle below it. Syene is at x = 0 and stays upright.
 * `bend` is one divided by the radius, so 0 is flat ground.
 */
export function bendPoint(x: number, y: number, bend: number): [number, number] {
  if (bend < 1e-6) return [x, y]
  const radius = 1 / bend
  return [(radius + y) * Math.sin(x * bend), (radius + y) * Math.cos(x * bend) - radius]
}

/** The sun is overhead in Syene when its declination equals the latitude there, at the summer solstice. */
const TROPIC = (23.4 * Math.PI) / 180

/**
 * Points from the ground to the sun. `hour` is in degrees: 15 for each hour, and 0 at noon.
 * North is towards negative x and east towards negative z.
 */
export function sunAt(hour: number, to = new Vector3()) {
  const turn = (hour * Math.PI) / 180
  const [sin, cos] = [Math.sin(TROPIC), Math.cos(TROPIC)]
  return to.set(-sin * cos * (1 - Math.cos(turn)), sin * sin + cos * cos * Math.cos(turn), cos * Math.sin(turn))
}

/**
 * Follows sunlight past `from` until it meets the ground, a cylinder along z.
 * `top` is the ground in Syene, where the cylinder is highest.
 */
export function landing(from: Vector3, sun: Vector3, top: Vector3, radius: number, to: Vector3) {
  let distance = (from.y - top.y) / sun.y
  if (radius !== Infinity) {
    const x = from.x - top.x
    const y = from.y - top.y + radius
    const a = sun.x ** 2 + sun.y ** 2
    const b = x * sun.x + y * sun.y
    distance = (b - Math.sqrt(Math.max(0, b ** 2 - a * (x ** 2 + y ** 2 - radius ** 2)))) / a
  }
  return to.copy(from).addScaledVector(sun, -distance)
}

const everywhere = new Sphere(new Vector3(), 80)

/** A copy that can be bent. The flat original stays untouched, because all visits share it. */
export function bendable<Name extends string>(parts: Parts<Name>) {
  const copies = parts.map(({ name, geometry }) => {
    const copy = new BufferGeometry()
    for (const [key, attribute] of Object.entries(geometry.attributes)) {
      copy.setAttribute(key, key === 'position' || key === 'normal' ? attribute.clone() as BufferAttribute : attribute)
    }
    // Large enough for every bend, so that hovering keeps working.
    copy.boundingSphere = everywhere
    return { name, geometry: copy }
  })
  return {
    parts: copies as Parts<Name>,
    bend(bend: number) {
      parts.forEach(({ geometry }, part) => {
        const from = geometry.getAttribute('position').array
        const fromNormal = geometry.getAttribute('normal').array
        const position = copies[part].geometry.getAttribute('position') as BufferAttribute
        const normal = copies[part].geometry.getAttribute('normal') as BufferAttribute
        const [to, toNormal] = [position.array, normal.array]
        for (let i = 0; i < from.length; i += 3) {
          const [x, y] = bendPoint(from[i], from[i + 1], bend)
          to[i] = x
          to[i + 1] = y
          const cos = Math.cos(from[i] * bend)
          const sin = Math.sin(from[i] * bend)
          toNormal[i] = fromNormal[i] * cos + fromNormal[i + 1] * sin
          toNormal[i + 1] = fromNormal[i + 1] * cos - fromNormal[i] * sin
        }
        position.needsUpdate = true
        normal.needsUpdate = true
      })
    },
    dispose: () => copies.forEach(({ geometry }) => geometry.dispose()),
  }
}

const SEGMENTS = 20

/** A thin pie slice with its tip at the origin. It opens from straight down towards positive x. */
export function sector() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array((SEGMENTS + 2) * 3), 3))
  geometry.setIndex(Array.from({ length: SEGMENTS }, (_, i) => [0, i + 1, i + 2]).flat())
  geometry.boundingSphere = everywhere
  return geometry
}

export function openSector(geometry: BufferGeometry, angle: number) {
  const position = geometry.getAttribute('position')
  for (let i = 0; i <= SEGMENTS; i++) {
    const at = (angle * i) / SEGMENTS
    position.setXYZ(i + 1, Math.sin(at), -Math.cos(at), 0)
  }
  position.needsUpdate = true
}

/** The cut face shows the sea as a ring outside this radius. */
const SEA = 0.93

/** One of the fifty slices of a half globe with radius 1: a flat face in front and the curved sea behind. */
export function globeSlice() {
  const width = ANGLE * 0.93
  const across = 4
  const deep = 18
  const around = (i: number) => ANGLE * 0.035 + (width * i) / across
  const flat = (i: number, radius: number) => [-Math.sin(around(i)) * radius, Math.cos(around(i)) * radius, 0]
  const point = (i: number, j: number) => {
    const back = ((Math.PI / 2) * j) / deep
    return [-Math.sin(around(i)) * Math.cos(back), Math.cos(around(i)) * Math.cos(back), -Math.sin(back)]
  }
  const shell: number[] = []
  const face: number[] = []
  const rim: number[] = []
  for (let i = 0; i < across; i++) {
    const [a, b, c, d] = [flat(i, SEA), flat(i + 1, SEA), flat(i, 1), flat(i + 1, 1)]
    face.push(0, 0, 0, ...a, ...b)
    rim.push(...a, ...c, ...b, ...b, ...c, ...d)
    for (let j = 0; j < deep; j++) {
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)]
      shell.push(...a, ...c, ...b, ...b, ...c, ...d)
    }
  }
  const make = (points: number[], normals: number[]) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
    return geometry
  }
  // On a sphere, every point is also its own normal.
  const forward = (points: number[]) => points.map((_, i) => (i % 3 === 2 ? 1 : 0))
  return { shell: make([...shell, ...rim], [...shell, ...forward(rim)]), face: make(face, forward(face)) }
}
