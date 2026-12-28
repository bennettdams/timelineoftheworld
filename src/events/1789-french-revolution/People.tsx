import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Matrix4, Object3D, Sphere, Vector3, type InstancedMesh } from 'three'
import { cachedModel } from '../../scene/model'
import { carve, carvedHead, drape } from '../../scene/character'
import { Surface } from '../../scene/Surface'
import { build, type Vec } from '../../scene/kit'
import { seeded } from '../../scene/motion'
import { Paint } from '../../scene/Part'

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
  /** Where person `i` should be. `random` holds two fixed numbers from 0 to 1 for this person. */
  goal: (i: number, random: [number, number]) => Spot
  start: (i: number, random: [number, number]) => Spot
  playing: boolean
  /** Walking speed. 2 is a run. */
  pace?: number
}

const helper = new Object3D()
const shape = { tile: 0.32, tint: '#fff' }
const wool = { ...shape, finish: 'cloth' } as const
const torso = new Matrix4()
const portrait = new Matrix4()
const hip = 0.25

/** Each group shares the same meshes. The hip is the pivot for each leg. */
const tailor = cachedModel(() => {
  const parts = build({ skirt: wool, coat: wool, hands: shape, skin: shape, hair: shape, hat: shape, leg: shape, staff: shape }, (kit) => {
    kit.shape('skirt', drape([
      [0.048, 0.158, 0.147, 0.135, -0.024], [0.102, 0.14, 0.131, 0.11, -0.018],
      [0.226, 0.094, 0.095, 0.077], [0.308, 0.055, 0.058, 0.024],
    ]))
    kit.shape('coat', drape([
      [0.181, 0.104, 0.084, 0.114, -0.026], [0.22, 0.09, 0.077, 0.077, -0.013],
      [0.303, 0.062, 0.055, 0.03], [0.392, 0.095, 0.069, 0.052], [0.426, 0.064, 0.044, 0.02],
    ], 4))
    kit.drum('coat', 0.068, 0.074, 0.021, { at: [0, 0.295, 0], scale: [1, 1, 0.87], segments: 8, shade: 0.47, bevel: 0 })
    for (const side of [-1, 1]) {
      kit.shape('coat', drape([
        [0.261, 0.024, 0.026, 0.035, 0.046], [0.279, 0.028, 0.029, 0.04, 0.026],
        [0.303, 0.03, 0.031, 0.08, -0.013], [0.381, 0.039, 0.041, 0.062], [0.413, 0.02, 0.026, 0],
      ], 3), { at: [side * 0.08, 0, 0] })
      kit.ball('hands', 0.024, { at: [side * 0.079, 0.254, 0.057], scale: [1, 1, 1.24], segments: 6 })
      kit.ball('hands', 0.011, { at: [side * 0.063, 0.269, 0.066], segments: 5 })
    }
    kit.drum('hands', 0.031, 0.039, 0.065, { at: [0, 0.437, 0], segments: 7, bevel: 0 })
    kit.within({ scale: 0.328 }, () => carvedHead(kit, 'skin', 'hair', 'square'))
    // Three turned-up edges make a recognisable hat from behind.
    const brim = (y: number, radius: number, lift: number): Vec[] =>
      Array.from({ length: 15 }, (_, i) => {
        const a = i * Math.PI * 2 / 15
        const corner = Math.cos(3 * a)
        const r = radius * (1 + 0.16 * corner)
        return [r * Math.sin(a), y - lift * corner, r * Math.cos(a)]
      })
    kit.shape('hat', carve([
      brim(0.047, 0.074, 0), brim(0.069, 0.111, 0.017), brim(0.079, 0.11, 0.017),
      brim(0.069, 0.066, 0), brim(0.107, 0.054, 0),
    ]))
    kit.lathe('leg', [[0, -0.23], [0.02, -0.23], [0.026, -0.13], [0.037, -0.117], [0.042, 0], [0, 0]], { segments: 7 })
    kit.ball('leg', 0.033, { at: [0, -0.229, 0.017], scale: [1, 0.73, 1.7], segments: 7, shade: 0.27 })
    kit.box('staff', [0.014, 0.82, 0.014], { at: [0.08, 0.415, 0.094], turn: [0.22, 0, 0.08], bevel: 0 })
  })
  return Object.fromEntries(parts.map(({ name, geometry }) => [name, geometry]))
})

export function People({ count, seed, clothes, uniform = false, stationed = false, goal, start, playing, pace = 1 }: Props) {
  const shapes = useMemo(tailor, [])
  const skirts = useRef<InstancedMesh>(null)
  const bodies = useRef<InstancedMesh>(null)
  const hands = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)
  const hair = useRef<InstancedMesh>(null)
  const hats = useRef<InstancedMesh>(null)
  const legs = useRef<InstancedMesh>(null)
  const staffs = useRef<InstancedMesh>(null)
  const meshes = [skirts, bodies, hands, heads, hair, hats, legs, staffs]

  const people = useMemo(() => {
    const random = seeded(seed)
    return Array.from({ length: count }, (_, i) => {
      const traits: [number, number] = [random(), random()]
      return { ...start(i, traits), traits, turn: (stationed ? 0 : Math.PI) + (random() - 0.5) * (uniform ? 0.24 : 2.8), lane: (random() - 0.5) * 0.9, speed: 1.3 + random() * 0.9, phase: random() * 9, size: 0.9 + random() * 0.2 }
    })
    // Starting places are only read once. Afterwards everyone walks.
  }, [count, seed])

  useLayoutEffect(() => {
    // Three.js only measures a group once, but these people move. Cover the whole scene instead.
    for (const ref of meshes) ref.current!.boundingSphere = new Sphere(new Vector3(0, 0, 6), 20)
    const random = seeded(seed + 1)
    const color = new Color()
    for (let i = 0; i < count; i++) {
      const index = stationed ? i % 4 : Math.floor(random() * clothes.length)
      bodies.current!.setColorAt(i, color.set(clothes[index]).multiplyScalar(0.75 + random() * 0.46))
      if (!uniform && i % 4 === 1) {
        skirts.current!.setColorAt(Math.floor(i / 4), color.set(clothes[(index + 2) % clothes.length]))
        bodies.current!.setColorAt(i, color.set('#fff0d5'))
      }
      heads.current!.setColorAt(i, color.set('#d5a07a').multiplyScalar(0.58 + random() * 0.55))
      hands.current!.setColorAt(i, color)
      hair.current!.setColorAt(i, color.set(['#34261b', '#55321b', '#af9371', '#655140'][i % 4]))
      hats.current!.setColorAt(i, color.set(uniform || i % 3 ? '#242126' : '#896b46'))
    }
    if (skirts.current!.instanceColor) skirts.current!.instanceColor.needsUpdate = true
    for (const ref of [bodies, hands, heads, hair, hats]) ref.current!.instanceColor!.needsUpdate = true
  }, [count, seed, uniform, stationed])

  const lastGoal = useRef(goal)
  const initialized = useRef(false)
  useFrame((_, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    // While paused, a new step moves everyone to their place at once.
    const jump = !playing && lastGoal.current !== goal
    lastGoal.current = goal
    if (initialized.current && !jump && (!playing || stationed)) return
    initialized.current = true
    let skirtCount = 0
    let hatCount = 0
    let staffCount = 0

    people.forEach((person, i) => {
      const target = goal(i, person.traits)
      if (jump) {
        person.x = target.x
        person.z = target.z
      }
      const next = waypoint(person, target, person.lane)
      const dx = next.x - person.x
      const dz = next.z - person.z
      const distance = Math.hypot(dx, dz)
      const walking = distance > 0.06
      if (walking) {
        const move = Math.min(distance, person.speed * pace * delta)
        person.x += (dx / distance) * move
        person.z += (dz / distance) * move
        person.turn = Math.atan2(dx, dz)
      }
      person.phase += delta * (walking ? 11 : 2.2)
      const stride = Math.sin(person.phase) * (walking ? 0.54 : 0.08)
      const bob = Math.abs(Math.sin(person.phase)) * (walking ? 0.019 : 0.004)
      const size = !stationed && person.z < -0.5 ? 0 : person.size
      helper.rotation.set(0, person.turn, 0, 'YXZ')
      helper.scale.set(size * (0.91 + 0.27 * person.traits[1]), size, size)
      helper.position.set(person.x, bob, person.z)
      helper.updateMatrix()
      if (!uniform && i % 4 === 1) skirts.current!.setMatrixAt(skirtCount++, helper.matrix)
      // Lean from the hip. The head turns with the hat, independently of the stride.
      const lean = (walking ? 0.22 : 0.05) + (person.traits[0] - 0.5) * (uniform ? 0.06 : 0.26)
      torso.makeRotationX(lean).setPosition(0, hip * (1 - Math.cos(lean)), -hip * Math.sin(lean))
      torso.premultiply(helper.matrix)
      bodies.current!.setMatrixAt(i, torso)
      hands.current!.setMatrixAt(i, torso)
      if (uniform || i % 7 === 0) staffs.current!.setMatrixAt(staffCount++, torso)
      helper.rotation.set(-lean - 0.08, (person.traits[1] - 0.5) * (uniform ? 0.41 : 1.18), 0)
      portrait.makeRotationFromEuler(helper.rotation).setPosition(0, 0.499, 0.007).premultiply(torso)
      heads.current!.setMatrixAt(i, portrait)
      hair.current!.setMatrixAt(i, portrait)
      if (uniform || i % 3 === 0) hats.current!.setMatrixAt(hatCount++, portrait)
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        helper.position.set(person.x + 0.034 * side * size * Math.cos(person.turn), size * hip, person.z - 0.034 * side * size * Math.sin(person.turn))
        helper.rotation.set(side * stride, person.turn, 0, 'YXZ')
        helper.updateMatrix()
        legs.current!.setMatrixAt(i * 2 + j, helper.matrix)
      }
    })
    skirts.current!.count = skirtCount
    hats.current!.count = hatCount
    staffs.current!.count = staffCount
    for (const ref of meshes) ref.current!.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={skirts} args={[shapes.skirt, undefined, Math.ceil(count / 4)]} castShadow receiveShadow>
        <Surface look={wool} />
      </instancedMesh>
      <instancedMesh ref={bodies} args={[shapes.coat, undefined, count]} castShadow receiveShadow>
        <Surface look={wool} />
      </instancedMesh>
      <instancedMesh ref={hands} args={[shapes.hands, undefined, count]} castShadow receiveShadow>
        <Surface look={shape} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[shapes.skin, undefined, count]} castShadow receiveShadow>
        <Surface look={shape} />
      </instancedMesh>
      <instancedMesh ref={hair} args={[shapes.hair, undefined, count]} castShadow receiveShadow>
        <Surface look={shape} />
      </instancedMesh>
      <instancedMesh ref={hats} args={[shapes.hat, undefined, count]} castShadow receiveShadow>
        <Surface look={wool} />
      </instancedMesh>
      <instancedMesh ref={legs} args={[shapes.leg, undefined, count * 2]} castShadow receiveShadow>
        <Surface look={{ ...shape, tint: uniform ? '#c1af90' : '#554338' }} />
      </instancedMesh>
      <instancedMesh ref={staffs} args={[shapes.staff, undefined, count]} receiveShadow>
        <Paint color="#503421" />
      </instancedMesh>
    </>
  )
}
