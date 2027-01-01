import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { Matrix4, Quaternion, Vector3, type Group } from 'three'
import { Built, Contact } from '../../scene/Surface'
import { blend, poseArm } from './arms'
import { caesar, CAESAR_LOOKS, HEAD, WAIST_DROP } from './figure'
import { caesarAt, GONE, secondsAt } from './story'

const UP = new Vector3(0, 1, 0)
const upright = new Quaternion()
const rest = { lift: 0.14, flare: 1.28, reach: 1.4, across: -0.02, wrist: 0.32, roll: 1.59 }
const holding = { lift: 0.42, flare: 0.21, reach: 1.84, across: 0.74, wrist: 2.324, roll: 1.36 }
const refuse = { lift: 1.54, flare: 0.14, reach: 2.08, across: 0.23, wrist: 2.92, roll: -0.49 }

/** On his back with his head towards the statue (-x), turned a little to the viewer. */
const LYING = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0.6, -0.8), new Vector3(-1, 0, 0), new Vector3(0, 0.8, 0.6)),
)

/** Caesar is a figure of his own, because his clothes, his wound and his fall need separate pieces. */
export function Caesar({ position }: { position: RefObject<number> }) {
  const parts = useMemo(caesar, [])
  const body = useRef<Group>(null)
  const upper = useRef<Group>(null)
  const head = useRef<Group>(null)
  const shoes = useRef<Group[]>([])
  const skirt = useRef<Group>(null)
  const lap = useRef<Group>(null)
  const arms = useRef<Group[]>([])
  const mantle = useRef<Group>(null)
  const sash = useRef<Group>(null)
  const hood = useRef<Group>(null)
  const note = useRef<Group>(null)
  const wound = useRef<Group>(null)
  const stain = useRef<Group>(null)
  const pool = useRef<Group>(null)

  useFrame(() => {
    const t = secondsAt(position.current)
    const now = caesarAt(t)
    const phase = t * 7
    const pace = now.walking ? 1 : 0
    body.current!.visible = now.x < GONE
    body.current!.position.set(now.x, Math.abs(Math.sin(phase)) * 0.03 * pace + 0.27 * now.fall + 0.115 * now.sit, now.z)
    upright.setFromAxisAngle(UP, now.yaw)
    body.current!.quaternion.slerpQuaternions(upright, LYING, now.fall)

    const low = Math.max(now.sit, now.kneel * (1 - now.fall))
    // Pivot at the waist, leaving the hips planted on the seat.
    const lean = (now.lean - 0.2 * now.kneel - 0.096 * now.refusal) * (1 - now.fall)
    upper.current!.position.set(0, 0.85 * (1 - Math.cos(lean)) - WAIST_DROP * low, -0.85 * Math.sin(lean))
    upper.current!.rotation.set(lean, -0.105 * now.sit - 0.172 * now.refusal, 0.087 * now.refusal)
    const seated = now.sit > 0.6
    skirt.current!.visible = !seated
    skirt.current!.scale.set(1 + 0.18 * now.kneel * (1 - now.fall), 1 - 0.46 * low, 1 + 0.25 * now.kneel * (1 - now.fall))
    lap.current!.visible = seated
    for (let j = 0; j < 2; j++) {
      const side = j * 2 - 1
      const lift = -now.arm + side * pace * Math.sin(phase) * 0.37
      const free = { lift, flare: 0.26, reach: lift + 0.48, across: 0.25, wrist: lift + 0.49, roll: 1.23 }
      // Settle the near elbow on the rail and let the fingers hang over it.
      const supported = j === 0 ? now.sit : 0
      const pose = j === 0 ? blend(free, rest, supported) : blend(holding, refuse, now.refusal)
      const { sleeve, forearm, palm } = poseArm(side, pose, supported)
      arms.current[j * 3].matrix.copy(sleeve)
      arms.current[j * 3 + 1].matrix.copy(forearm)
      arms.current[j * 3 + 2].matrix.copy(palm)
    }
    head.current!.rotation.set(-0.15 * now.refusal + 0.02 * Math.sin(t * 2), -0.17 * now.sit + 0.216 * now.refusal, -0.061 * now.refusal)
    head.current!.visible = now.hood < 0.82
    for (let j = 0; j < 2; j++) {
      const foot = shoes.current[j]
      foot.position.z = 0.456 * now.sit + (j * 2 - 1) * (0.108 * now.sit + 0.205 * pace * Math.sin(phase))
      foot.rotation.y = (j * 2 - 1) * 0.22
    }

    mantle.current!.visible = now.mantle > 0.02
    // Slips from the right shoulder down to the hip.
    mantle.current!.position.set(0.06 * (1 - now.mantle), 0.8 * (1 - now.mantle), 0)
    mantle.current!.scale.set(1.03, Math.max(0.02, now.mantle), 1.03)
    // With it the whole toga slides to his hips and leaves the white tunic bare.
    sash.current!.scale.y = 1 - 0.32 * now.sit
    sash.current!.position.y = 0.408 * now.sit - 0.23 * (1 - now.mantle)
    hood.current!.visible = now.hood > 0.02
    hood.current!.scale.setScalar(0.6 + 0.4 * now.hood)
    hood.current!.position.set(0, (1 - now.hood) * 0.56, -0.1 * (1 - now.hood))
    note.current!.visible = now.note
    wound.current!.visible = now.dagger
    stain.current!.scale.setScalar(Math.max(0.01, now.stain) * 1.2)
    pool.current!.visible = now.pool > 0.01
    pool.current!.scale.set(now.pool * 0.85, 1, now.pool * 0.85)
  })

  return (
    <>
      <group ref={body}>
        <group ref={upper}>
          <Built parts={parts.torso} looks={CAESAR_LOOKS} />
          <group ref={head} position={HEAD}><Built parts={parts.head} looks={CAESAR_LOOKS} /></group>
          <group ref={sash}><Built parts={parts.sash} looks={CAESAR_LOOKS} /></group>
          <group ref={mantle}><Built parts={parts.mantle} looks={CAESAR_LOOKS} /></group>
          <group ref={hood}><Built parts={parts.hood} looks={CAESAR_LOOKS} /></group>
          {[0, 1].flatMap(side => (['sleeve', 'forearm', 'hand'] as const).map((piece, index) => (
            <group key={side + piece} ref={group => { if (group) arms.current[side * 3 + index] = group }} matrixAutoUpdate={false}>
              <Built parts={parts[piece]} looks={CAESAR_LOOKS} />
              {side === 0 && piece === 'hand' && <group ref={note}><Built parts={parts.note} looks={CAESAR_LOOKS} /></group>}
            </group>
          )))}
          <group ref={wound} position={[-0.075, 1.195, 0.196]}>
            <group ref={stain}><Built parts={parts.stain} looks={CAESAR_LOOKS} castShadow={false} /></group>
            {/* The blade points into the body, the grip up and out. */}
            <group position={[-0.1, 0.19, 0.25]} rotation={[0.93, 0, 0.38]} scale={1.2}><Built parts={parts.dagger} looks={CAESAR_LOOKS} /></group>
          </group>
        </group>
        <group ref={skirt}><Built parts={parts.skirt} looks={CAESAR_LOOKS} /></group>
        <group ref={lap}><Built parts={parts.lap} looks={CAESAR_LOOKS} /></group>
        <Contact at={[0, 0.021, 0.08]} size={[1, 0.91]} />
        {[-0.128, 0.128].map((x, i) => (
          <group key={x} position-x={x} ref={group => { if (group) shoes.current[i] = group }}>
            <Built parts={parts.shoe} looks={CAESAR_LOOKS} />
          </group>
        ))}
      </group>
      <group ref={pool} position={[-5.75, 0, 1.5]}><Built parts={parts.pool} looks={CAESAR_LOOKS} castShadow={false} /></group>
    </>
  )
}
