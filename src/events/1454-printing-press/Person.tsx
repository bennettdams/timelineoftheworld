import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Quaternion, Vector3, type Group } from 'three'
import type { Vec } from '../../scene/kit'
import { approach } from '../../scene/motion'
import { Built, Contact } from '../../scene/Surface'
import { HEAD, HIP, LEG, looksOf, SHOULDER, type Dress, type tailor } from './figure'

export type Pose = {
  x: number
  z: number
  /** 0 faces the viewer. */
  yaw: number
  /** Forward is positive, in radians. */
  lean: number
  look?: number
  nod?: number
  /** Where the hands are in the room: first the one on the figure's right, then the left. */
  hands: [Vec, Vec]
}

const DOWN = new Vector3(0, -1, 0)
const BONE = 0.33
const SIDES = [-1, 1] as const

type Props = {
  clothes: ReturnType<typeof tailor>
  dress: Dress
  pose: (p: number) => Pose
  position: RefObject<number>
  /** Things in the right and left hand. They stay upright while the arm moves. */
  held?: [ReactNode, ReactNode]
}

/** A person who can stand anywhere and reach for things. The arms bend to wherever the hands need to be. */
export function Figure({ clothes, dress, pose, position, held }: Props) {
  const root = useRef<Group>(null)
  const upper = useRef<Group>(null)
  const head = useRef<Group>(null)
  const legs = useRef<(Group | null)[]>([])
  const upperArms = useRef<(Group | null)[]>([])
  const forearms = useRef<(Group | null)[]>([])
  const hands = useRef<(Group | null)[]>([])
  const looks = useMemo(() => looksOf(dress), [dress])
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  /** Where the figure is now. It follows the pose softly, so that nobody snaps from one task to the next. */
  const now = useRef<Pose | null>(null)
  const walk = useRef(0)
  const [v] = useState(() => ({ target: new Vector3(), shoulder: new Vector3(), line: new Vector3(), elbow: new Vector3(), pole: new Vector3(), turn: new Quaternion() }))

  useFrame((_, elapsed) => {
    const goal = pose(position.current)
    const delta = Math.min(elapsed, 0.05)
    const first = !now.current
    if (!now.current) now.current = structuredClone(goal)
    const at = now.current
    const follow = (value: number, target: number, rate: number) => (still || first ? target : approach(value, target, rate, delta))
    const before = [at.x, at.z]
    at.x = follow(at.x, goal.x, 7)
    at.z = follow(at.z, goal.z, 7)
    at.yaw = follow(at.yaw, goal.yaw, 7)
    at.lean = follow(at.lean, goal.lean, 9)
    at.look = follow(at.look ?? 0, goal.look ?? 0, 6)
    at.nod = follow(at.nod ?? 0, goal.nod ?? 0, 6)
    for (const i of [0, 1]) for (const axis of [0, 1, 2]) at.hands[i][axis] = follow(at.hands[i][axis], goal.hands[i][axis], 20)

    // Small steps, only as long as the figure moves
    const moved = Math.hypot(at.x - before[0], at.z - before[1])
    walk.current += moved * 5.5
    const stride = still ? 0 : Math.min(1, moved / Math.max(delta, 0.001) / 1.2) * Math.sin(walk.current)
    root.current!.position.set(at.x, 0, at.z)
    root.current!.rotation.y = at.yaw
    // Let the shoulder of the farther-reaching hand lead the lift.
    const [right, left] = at.hands
    const lead = (right[0] - left[0]) * Math.sin(at.yaw) + (right[2] - left[2]) * Math.cos(at.yaw)
    const twist = 0.294 * Math.tanh(lead * 1.45) + 0.095 * stride
    const cant = 0.144 * Math.tanh((left[1] - right[1]) * 2) + (dress.apron ? 0.059 : -0.041)
    upper.current!.position.x = cant * 0.26
    upper.current!.rotation.set(at.lean, twist, cant, 'YXZ')
    head.current!.rotation.set((at.nod ?? 0) - at.lean * 0.6, (at.look ?? 0) - twist * 0.64, -cant * 0.71)
    root.current!.updateMatrixWorld()

    SIDES.forEach((side, i) => {
      const step = side * (stride * 0.43 - (dress.apron ? 0.211 : 0.112) - at.lean * 0.21)
      const leg = legs.current[i]!
      leg.rotation.set(step, side * 0.2, side * (dress.apron ? 0.108 : 0.05), 'YXZ')
      leg.scale.y = 1 / Math.cos(step)
      const { target, shoulder, line, elbow, pole, turn } = v
      root.current!.worldToLocal(target.set(...at.hands[i]))
      shoulder.set(side * SHOULDER[0], SHOULDER[1] - HIP, 0)
        .applyQuaternion(upper.current!.quaternion).add(upper.current!.position)
      line.subVectors(target, shoulder)
      const reach = line.length()
      const bone = Math.max(BONE, reach / 1.96)
      line.normalize()
      // Elbows point down and outwards.
      pole.set(side * 0.91, -1, -0.52)
      pole.addScaledVector(line, -pole.dot(line)).normalize()
      elbow.copy(shoulder).addScaledVector(line, reach / 2).addScaledVector(pole, Math.sqrt(Math.max(0, bone * bone - (reach * reach) / 4)))
      const stretch = (part: Group, from: Vector3, to: Vector3) => {
        line.subVectors(to, from)
        const length = line.length()
        part.position.copy(from)
        part.quaternion.copy(turn.setFromUnitVectors(DOWN, line.normalize()))
        part.scale.set(1, length, 1)
      }
      stretch(upperArms.current[i]!, shoulder, elbow)
      stretch(forearms.current[i]!, elbow, target)
      const hand = hands.current[i]!
      hand.position.copy(target)
      hand.children[0].quaternion.copy(turn)
    })
  })

  return (
    <group ref={root} scale={dress.size}>
      <group ref={upper} position-y={HIP}>
        <group position-y={-HIP}>
          <Built parts={clothes.body} looks={looks} />
          <group ref={head} position={HEAD}><Built parts={clothes.head} looks={looks} /></group>
        </group>
      </group>
      <Built parts={clothes.skirt} looks={looks} />
      <Contact at={[0, 0.02, 0.05]} size={[1.1, 1]} />
      {SIDES.map((side, i) => (
        <group key={side}>
          <group ref={(group) => { legs.current[i] = group }} position={[side * LEG[0], LEG[1], LEG[2]]}><Built parts={clothes.leg} looks={looks} /></group>
          <group ref={(group) => { upperArms.current[i] = group }}><Built parts={clothes.upperArm} looks={looks} /></group>
          <group ref={(group) => { forearms.current[i] = group }}><Built parts={clothes.forearm} looks={looks} /></group>
          <group ref={(group) => { hands.current[i] = group }}>
            <group scale-x={side}><Built parts={clothes.hand} looks={looks} /></group>
            {held?.[i]}
          </group>
        </group>
      ))}
    </group>
  )
}
