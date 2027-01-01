import { useFrame } from '@react-three/fiber'
import { Fragment, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Matrix4, Object3D, PlaneGeometry, Sphere, Vector3, type InstancedMesh } from 'three'
import { looks, tailor, type Piece } from './figure'
import { pose, type Action, type Costume, type Draw } from './pose'
import { falloff } from '../../scene/finishes'
import { Surface } from '../../scene/Surface'
import { seeded } from '../../scene/motion'

type Spot = { x: number; z: number }

/** The two gates everyone has to pass, one after the other. */
const OUTER = { outside: 11.4, inside: 8.4 }
const MAIN = { outside: 3.1, inside: -0.9 }

/** 0 = street, 1 = courtyard, 2 = fortress */
const zoneOf = (z: number) => (z > OUTER.inside + 0.3 ? 0 : z > MAIN.inside + 0.3 ? 1 : 2)

/** The next point on the way to `goal`, leading through the gates instead of through walls. */
function waypoint(at: Spot, goal: Spot, lane: number): Spot {
  const zone = zoneOf(at.z)
  const goalZone = zoneOf(goal.z)
  if (zone === goalZone) return goal
  const gate = zone === 0 || (zone === 1 && goalZone === 0) ? OUTER : MAIN
  const inwards = goalZone > zone
  const near = inwards ? gate.outside : gate.inside
  const far = inwards ? gate.inside : gate.outside
  const lined = Math.abs(at.x - lane) < 0.16
  const passed = inwards ? at.z < near + 0.1 : at.z > near - 0.1
  return lined && (passed || Math.abs(at.z - near) < 0.3) ? { x: lane, z: far } : { x: lane, z: near }
}

type Props = {
  count: number
  seed: number
  clothes: string[]
  uniform?: boolean
  stationed?: boolean
  underFire?: boolean
  celebrating?: boolean
  guns?: GunTrack[]
  /** Where person `i` should be. `random` holds two fixed numbers from 0 to 1 for this person. */
  goal: (i: number, random: [number, number]) => Spot
  start: (i: number, random: [number, number]) => Spot
  playing: boolean
  /** Walking speed. 2 is a run. */
  pace?: number
}

/** The last two pairs in the Guards batch share their cannons' transforms. */
export type GunTrack = { frame: Matrix4; effort: number; distance: number }

const helper = new Object3D()
const color = new Color()
const point = new Vector3()
// A soft contact patch for indirect light beneath each moving figure.
const groundPatch = new PlaneGeometry(0.39, 0.46).rotateX(-Math.PI / 2).translate(0, 0.004, 0)
const greeting = ['call', 'watch', 'point', 'watch', 'rally', 'watch', 'call'] as const
const paired = new Set<Piece>(['sleeve', 'arm', 'coatArm', 'hand', 'palm', 'breeches', 'stocking', 'shoe'])

function dress(i: number, clothes: string[], uniform: boolean, stationed: boolean, random: () => number, crew: number): Costume {
  const skirt = crew >= 0 ? crew === 3 : !uniform && (i + Math.floor(i / 12)) % 4 === 1
  const coat = crew >= 0 ? crew % 2 === 0 : uniform || (!skirt && i % 3 === 0)
  const index = stationed ? i % 4 : Math.floor(random() * clothes.length)
  const dye = new Color(clothes[index]).multiplyScalar(0.76 + random() * 0.39)
  const cloth = crew === 3 ? '#a33629' : crew === 1 ? '#853327' : '#' + dye.getHexString()
  return {
    profile: skirt ? 'round' : i % 3 === 1 ? 'long' : 'square',
    hat: coat || (!uniform && !skirt && i % 5 === 2),
    skirt, coat, cloth,
    armed: crew < 0 && (uniform || (!skirt && i % 7 === 0)),
    sleeve: coat ? cloth : '#ffeac8',
    legs: skirt ? (crew === 3 ? '#efa62c' : clothes[(index + 3) % clothes.length]) : coat ? '#826550' : '#564054',
    hair: ['#34261b', '#55321b', '#b69e89', '#655140', '#402421'][i % 5],
    skin: ['#e1a16d', '#a76546', '#dc9261', '#efb486', '#cc8154', '#d99967'][Math.floor(random() * 6)],
    brim: uniform || i % 2 ? '#362d40' : '#794631',
  }
}

export function People({ count, seed, clothes, uniform = false, stationed = false, underFire, celebrating, guns, goal, start, playing, pace = 1 }: Props) {
  const shapes = useMemo(tailor, [])
  const meshes = useRef<Partial<Record<Piece, InstancedMesh | null>>>({})
  const close = useRef<Partial<Record<Piece, InstancedMesh | null>>>({})
  const contacts = useRef<InstancedMesh>(null)
  const previousCamera = useMemo(() => new Vector3(), [])
  const people = useMemo(() => {
    const random = seeded(seed)
    const dye = seeded(seed + 1)
    return Array.from({ length: count }, (_, i) => {
      const traits: [number, number] = [random(), random()]
      const crew = i - count + (guns?.length ?? 0) * 2
      const costume = dress(i, clothes, uniform, stationed, dye, crew)
      const facing = (random() - 0.5) * (uniform ? 0.26 : 2.45)
      return {
        ...start(i, traits), traits, costume, crew, facing,
        turn: (stationed ? 0 : Math.PI) + facing,
        lane: (random() - 0.5) * 0.87, speed: 1.3 + random() * 0.9,
        phase: random() * 9, size: crew >= 0 ? 1 : 0.91 + random() * 0.19,
      }
    })
    // Starting places and dress are fixed for the duration of a visit.
  }, [count, seed])

  const initialized = useRef(false)
  useLayoutEffect(() => {
    const bounds = new Sphere(new Vector3(0, 0, 6), 20)
    for (const mesh of [...Object.values(meshes.current), ...Object.values(close.current)]) mesh!.boundingSphere = bounds
    contacts.current!.boundingSphere = bounds
    initialized.current = false
  }, [people])

  const lastGoal = useRef(goal)
  useFrame(({ camera }, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    const jump = !playing && lastGoal.current !== goal
    lastGoal.current = goal
    const moved = !previousCamera.equals(camera.position)
    previousCamera.copy(camera.position)
    if (initialized.current && !jump && (stationed || (!playing && !guns && !moved))) return

    // Only arms change batches with distance or gesture. Keep the rest of
    // the palette on the GPU even as people move through the scene.
    const all = [...Object.values(meshes.current), ...Object.values(close.current)]
    for (const mesh of all) mesh!.count = 0
    const draw: Draw = (piece, matrix, tint) => {
      const detail = close.current[piece]
      const near = detail && point.setFromMatrixPosition(matrix).distanceToSquared(camera.position) < 49
      const mesh = near ? detail : meshes.current[piece]!
      const index = mesh.count++
      mesh.setMatrixAt(index, matrix)
      if (!initialized.current || detail) mesh.setColorAt(index, color.set(tint))
    }

    people.forEach((person, i) => {
      const { costume, traits: [a, b], crew } = person
      const side = crew >= 0 ? (crew % 2 ? -1 : 1) : a < 0.5 ? -1 : 1
      if (crew >= 0) {
        const { frame, effort, distance } = guns![Math.floor(crew / 2)]
        const phase = distance * 13 + side * 1.9
        const stride = Math.sin(phase) * 0.108
        helper.position.set(side * (0.267 + 0.25 * (1 - effort)), 0, -0.57 - 0.12 * (1 - effort))
        helper.rotation.set(0, -side * (1 - effort) * 0.61, 0)
        helper.scale.setScalar(1)
        helper.updateMatrix()
        helper.matrix.premultiply(frame)
        contacts.current!.setMatrixAt(i, helper.matrix)
        pose(draw, helper.matrix, costume, {
          action: 'push', push: effort, lean: 0.074 + effort * (0.584 + 0.06 * side),
          side, twist: side * 0.053, glance: side * 0.18, beat: Math.sin(phase),
          step: 0.05 * side * (1 - effort) + stride * effort,
          lift: distance > 0 ? Math.cos(phase) * 0.04 * effort : 0,
        })
        return
      }

      const target = goal(i, person.traits)
      if (jump) Object.assign(person, target)
      const next = waypoint(person, target, person.lane)
      const dx = next.x - person.x, dz = next.z - person.z
      const distance = Math.hypot(dx, dz)
      const walking = distance > 0.06
      if (walking) {
        const move = Math.min(distance, person.speed * pace * delta)
        person.x += dx / distance * move
        person.z += dz / distance * move
        person.turn = Math.atan2(dx, dz)
      } else {
        const facing = stationed ? 0 : Math.atan2(-person.x, -Math.max(1, person.z - 1))
        const angle = facing + person.facing - person.turn
        person.turn += Math.atan2(Math.sin(angle), Math.cos(angle)) * (jump || !initialized.current ? 1 : delta * 6)
      }
      person.phase += delta * (walking ? 14 + person.speed : 1.65)
      const beat = Math.sin(person.phase)
      const cover = underFire && person.z < 9
      const action: Action = stationed ? (underFire && i % 3 ? 'aim' : 'brace')
        : walking ? 'march' : uniform ? 'brace'
        : cover ? (costume.armed ? 'aim' : b < 0.18 ? 'call' : 'duck')
        : celebrating && i % 3 ? 'rally' : greeting[Math.floor(b * greeting.length)]
      const stride = walking ? beat * 0.104 : side * (0.022 + 0.061 * a)
      const size = !stationed && person.z < -0.5 ? 0 : person.size
      helper.rotation.set(0, person.turn, 0)
      helper.scale.set(size * (0.87 + 0.34 * b), size, size)
      helper.position.set(person.x, 0, person.z)
      helper.updateMatrix()
      contacts.current!.setMatrixAt(i, helper.matrix)
      pose(draw, helper.matrix, costume, {
        action, side, push: 0, beat, step: stride,
        lift: walking ? Math.cos(person.phase) * 0.045 : 0,
        lean: action === 'duck' ? 0.37 + a * 0.68 : walking ? 0.32 : action === 'aim' ? 0.36
          : (action === 'rally' ? -0.14 : action === 'call' ? 0.22 : 0.08) + (a - 0.5) * 0.24 + beat * 0.033,
        twist: walking ? -stride * 2 : (b - 0.5) * (uniform ? 0.21 : 0.74),
        glance: -person.facing * 0.59 + beat * 0.14 + (cover && !costume.armed ? side * 0.45 : 0),
      })
    })
    for (const mesh of all) {
      if (!mesh?.count) continue
      mesh.instanceMatrix.needsUpdate = true
      if (!initialized.current || close.current[mesh.name as Piece]) mesh.instanceColor!.needsUpdate = true
    }
    contacts.current!.instanceMatrix.needsUpdate = true
    initialized.current = true
  })

  return (
    <>
      <instancedMesh ref={contacts} args={[groundPatch, undefined, count]} raycast={() => null}>
        <meshBasicMaterial transparent depthWrite={false} color="#201c32" opacity={0.53} map={falloff()} />
      </instancedMesh>
      {shapes.map(({ name, geometry, detail }) => (
        <Fragment key={name}>
          <instancedMesh name={name} ref={mesh => { meshes.current[name] = mesh }}
            args={[geometry, undefined, count * (paired.has(name) ? 2 : 1)]} castShadow receiveShadow>
            <Surface look={looks[name]} />
          </instancedMesh>
          {detail && !stationed && (
            <instancedMesh name={name} ref={mesh => { close.current[name] = mesh }}
              args={[detail, undefined, count * 2]} castShadow receiveShadow>
              <Surface look={looks[name]} />
            </instancedMesh>
          )}
        </Fragment>
      ))}
    </>
  )
}
