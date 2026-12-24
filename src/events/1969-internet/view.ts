import { Matrix4, Quaternion, Vector3 } from 'three'
import { ramp } from '../../scene/motion'
import type { Place } from './growth'

/** The globe is modelled with a radius of 1. North is up, and 0° longitude faces the +z axis. */
export function onGlobe([lon, lat]: Place, radius = 1, target = new Vector3()) {
  const l = (lon * Math.PI) / 180
  const p = (lat * Math.PI) / 180
  return target.set(Math.sin(l) * Math.cos(p), Math.sin(p), Math.cos(l) * Math.cos(p)).multiplyScalar(radius)
}

/** Stands upright on the globe, looking away from a viewer who faces `heading`. 0 is north, 90 is east. */
export function standing([lon, lat]: Place, heading: number, target = new Matrix4()) {
  const up = onGlobe([lon, lat])
  const l = (lon * Math.PI) / 180
  const h = (heading * Math.PI) / 180
  const east = new Vector3(Math.cos(l), 0, -Math.sin(l))
  const north = up.clone().cross(east)
  const right = east.clone().multiplyScalar(Math.cos(h)).addScaledVector(north, -Math.sin(h))
  return target.makeBasis(right, up, right.clone().cross(up))
}

/** What the camera of SceneFrame looks at. The camera stays where it is. The Earth moves and shrinks. */
export const TARGET: [number, number, number] = [0, 1.46, 0.25]
/** Where the camera starts. The path of the globe is made for this position. */
export const CAMERA: [number, number, number] = [0, 8.8, 15.2]
/** How far the finished globe leans back to face the camera. */
const TILT = Math.atan2(14.95, 7.34)
/** Size of the globe while the teleprinters stand on it. */
export const GROUND = 160
/** Where the teleprinters stand, and the direction the viewer faces: across California, out to the Pacific. */
export const CALIFORNIA: Place = [-119.3, 36.6]
export const HEADING = 217

type Pose = {
  lon: number
  lat: number
  heading: number
  /** Natural logarithm of the radius, so that zooming feels even. */
  zoom: number
  /** 0 stands on the ground, 1 sees the whole globe. */
  away: number
}
const pose = (at: number, lon: number, lat: number, radius: number, heading = 360, away = 1) => ({ at, lon, lat, heading, zoom: Math.log(radius), away })

const path = [
  pose(0, ...CALIFORNIA, GROUND, HEADING, 0),
  pose(0.86, ...CALIFORNIA, GROUND, HEADING, 0),
  pose(1.2, -112, 38, 10.4),
  pose(1.46, -110, 38.5, 10.2),
  pose(1.72, -96, 39.5, 9.2),
  pose(1.98, -92, 40, 8.8),
  pose(2.24, -40, 44, 5.4),
  pose(2.92, -30, 46, 5.7),
  pose(3.14, -58, 42, 8.4),
  pose(3.94, -26, 45, 8.4),
  pose(4.16, -45, 28, 4.6),
  pose(5, 105, 14, 4.35),
  pose(5.3, 160, 16, 4.05),
  pose(6, 325, 22, 4.05),
]

export function poseAt(time: number): Pose {
  const next = path.findIndex(({ at }) => at > time)
  if (next < 1) return path.at(next)!
  const [a, b] = [path[next - 1], path[next]]
  // The last stretch is one steady turn. Everywhere else the camera settles.
  const t = a.at >= 5 ? (time - a.at) / (b.at - a.at) : ramp(time, a.at, b.at)
  return mix(a, b, t)
}

export function mix(a: Pose, b: Pose, t: number): Pose {
  const between = (key: keyof Pose) => a[key] + (b[key] - a[key]) * t
  return { lon: between('lon'), lat: between('lat'), heading: between('heading'), zoom: between('zoom'), away: between('away') }
}

const RIGHT = new Vector3(1, 0, 0)

/** Turns a pose into the place of the globe in the scene. */
export function place({ lon, lat, heading, zoom, away }: Pose, center: Vector3, turn: Quaternion) {
  const radius = Math.exp(zoom)
  // Lean back early, while the ground still fills the view.
  const lean = TILT * ramp(away, 0, 0.75)
  const up = new Vector3(0, Math.cos(lean), Math.sin(lean))
  const world = new Matrix4().makeBasis(RIGHT, up, RIGHT.clone().cross(up))
  turn.setFromRotationMatrix(world.multiply(standing([lon, lat], heading).transpose()))
  // First the ground stays in the middle of the view. As it curves into a globe, its centre takes over.
  const near = Math.min(10.4, radius * (1 - ramp(radius, 10.4, 34)))
  center.set(...TARGET).multiplyScalar(away).addScaledVector(up, near - radius)
  return radius
}
