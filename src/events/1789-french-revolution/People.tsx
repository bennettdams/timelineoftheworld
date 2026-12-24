import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Object3D, Sphere, Vector3, type InstancedMesh } from 'three'
import { cachedModel } from '../../scene/model'
import { carvedHead } from '../../scene/character'
import { Surface } from '../../scene/Surface'
import { build } from '../../scene/kit'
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
const shape = { tile: 1, tint: '#fff' }

/** Each group shares the same meshes. The hip is the pivot for each leg. */
const tailor = cachedModel(() => {
  const parts = build({ skirt: shape, coat: shape, skin: shape, hair: shape, hat: shape, leg: shape, staff: shape }, (kit) => {
    kit.lathe('skirt', [[0, 0.039], [0.136, 0.044], [0.131, 0.09], [0.064, 0.28], [0.048, 0.31]], { segments: 10 })
    kit.lathe('coat', [[0, 0.19], [0.074, 0.19], [0.054, 0.305], [0.089, 0.409], [0.053, 0.428], [0, 0.433]], { segments: 8, scale: [1, 1, 0.72] })
    for (const side of [-1, 1]) {
      kit.drum('coat', 0.033, 0.026, 0.11, { at: [side * 0.071, 0.359, 0], turn: [0.16, 0, side * 0.18], segments: 5 })
      kit.drum('coat', 0.027, 0.02, 0.091, { at: [side * 0.08, 0.27, 0.027], turn: [-0.84, 0, 0], segments: 5 })
      kit.ball('skin', 0.022, { at: [side * 0.079, 0.237, 0.065], segments: 5 })
    }
    kit.drum('skin', 0.029, 0.036, 0.061, { at: [0, 0.436, 0], segments: 7, bevel: 0 })
    kit.within({ at: [0, 0.493, 0.006], scale: 0.319 }, () => carvedHead(kit, 'skin', 'hair', 'square'))
    kit.lathe('hat', [[0, 0.53], [0.104, 0.542], [0.1, 0.556], [0.062, 0.549], [0.055, 0.59], [0, 0.596]], { segments: 9 })
    kit.lathe('leg', [[0, -0.23], [0.019, -0.23], [0.023, -0.12], [0.03, 0], [0, 0]], { segments: 6 })
    kit.box('leg', [0.055, 0.04, 0.085], { at: [0, -0.232, 0.012], bevel: 0 })
    kit.box('staff', [0.014, 0.82, 0.014], { at: [0.08, 0.415, 0.105], turn: [0.22, 0, 0.08], bevel: 0 })
  })
  return Object.fromEntries(parts.map(({ name, geometry }) => [name, geometry]))
})

export function People({ count, seed, clothes, uniform = false, stationed = false, goal, start, playing, pace = 1 }: Props) {
  const shapes = useMemo(tailor, [])
  const skirts = useRef<InstancedMesh>(null)
  const bodies = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)
  const hair = useRef<InstancedMesh>(null)
  const hats = useRef<InstancedMesh>(null)
  const legs = useRef<InstancedMesh>(null)
  const staffs = useRef<InstancedMesh>(null)
  const meshes = [skirts, bodies, heads, hair, hats, legs, staffs]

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
      hair.current!.setColorAt(i, color.set(['#34261b', '#55321b', '#af9371', '#655140'][i % 4]))
      hats.current!.setColorAt(i, color.set(uniform || i % 3 ? '#242126' : '#896b46'))
    }
    if (skirts.current!.instanceColor) skirts.current!.instanceColor.needsUpdate = true
    for (const ref of [bodies, heads, hair, hats]) ref.current!.instanceColor!.needsUpdate = true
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
      helper.rotation.set(0, person.turn, 0)
      helper.scale.set(size * (0.91 + 0.27 * person.traits[1]), size, size)
      helper.position.set(person.x, bob, person.z)
      helper.updateMatrix()
      for (const ref of [bodies, heads, hair]) ref.current!.setMatrixAt(i, helper.matrix)
      if (!uniform && i % 4 === 1) skirts.current!.setMatrixAt(skirtCount++, helper.matrix)
      if (uniform || i % 3 === 0) hats.current!.setMatrixAt(hatCount++, helper.matrix)
      if (uniform || i % 7 === 0) staffs.current!.setMatrixAt(staffCount++, helper.matrix)
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        helper.position.set(person.x + 0.034 * side * size * Math.cos(person.turn), size * 0.25, person.z - 0.034 * side * size * Math.sin(person.turn))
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
        <Paint color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={bodies} args={[shapes.coat, undefined, count]} castShadow receiveShadow>
        <Paint color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={heads} args={[shapes.skin, undefined, count]} castShadow receiveShadow>
        <Surface look={shape} />
      </instancedMesh>
      <instancedMesh ref={hair} args={[shapes.hair, undefined, count]} castShadow receiveShadow>
        <Surface look={shape} />
      </instancedMesh>
      <instancedMesh ref={hats} args={[shapes.hat, undefined, count]} castShadow receiveShadow>
        <Paint color="#ffffff" />
      </instancedMesh>
      <instancedMesh ref={legs} args={[shapes.leg, undefined, count * 2]} castShadow receiveShadow>
        <Paint color={uniform ? '#c1af90' : '#49372b'} />
      </instancedMesh>
      <instancedMesh ref={staffs} args={[shapes.staff, undefined, count]} receiveShadow>
        <Paint color="#503421" />
      </instancedMesh>
    </>
  )
}
