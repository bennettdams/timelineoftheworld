import { Euler, Matrix4, Vector3 } from 'three'
import { ELBOW, SHOULDER, WRIST } from './figure'

/** Angles in the torso frame. Elevation goes from down (0), through forward
 * (π/2) to overhead (π). A separate heading brings the hand across the chest. */
export type Gesture = {
  lift: number
  flare: number
  reach: number
  across: number
  wrist: number
  roll: number
}

export function blend(a: Gesture, b: Gesture, t: number): Gesture {
  return {
    lift: a.lift + (b.lift - a.lift) * t,
    flare: a.flare + (b.flare - a.flare) * t,
    reach: a.reach + (b.reach - a.reach) * t,
    across: a.across + (b.across - a.across) * t,
    wrist: a.wrist + (b.wrist - a.wrist) * t,
    roll: a.roll + (b.roll - a.roll) * t,
  }
}

const length = new Vector3()
const turn = new Matrix4()
const elbow = new Vector3()
const wrist = new Vector3()
const angles = new Euler(0, 0, 0, 'YXZ')
const sleeve = new Matrix4()
const forearm = new Matrix4()
const palm = new Matrix4()

/** Reused for both instanced figures and Caesar. Callers copy the matrices
 * before posing the next arm. The right shoulder is at negative x. */
export function poseArm(side: number, pose: Gesture, support = 0) {
  const { lift, flare, reach, across, roll } = pose
  sleeve.makeRotationFromEuler(angles.set(-lift, 0, flare * side))
  sleeve.scale(length.set(1, 1 - 0.53 * support, 1))
  sleeve.setPosition(-side * SHOULDER[0], SHOULDER[1] + 0.083 * support, SHOULDER[2] + 0.094 * support)
  elbow.set(0, -ELBOW, 0).applyMatrix4(sleeve)
  forearm.makeRotationFromEuler(angles.set(-reach, -side * across, 0)).setPosition(elbow)
  wrist.set(0, -WRIST, 0).applyMatrix4(forearm)
  palm.makeRotationFromEuler(angles.set(-pose.wrist, -side * across, 0)).setPosition(wrist)
  palm.multiply(turn.makeRotationY(roll * side))
  return { sleeve, forearm, palm }
}

// The free hand can rest on a knee, offer a palm, or hold the chin.
const knee = { lift: 1.21, flare: 0.14, reach: 1.98, across: 1.05, wrist: 1.5, roll: 1.35 }
const speak = { lift: 0.63, flare: 0.09, reach: 2.26, across: -0.22, wrist: 1.93, roll: 0.23 }
const chin = { lift: 1.12, flare: -0.23, reach: 2.72, across: 1.5, wrist: 3.09, roll: 1.04 }
const gather = { lift: 0.49, flare: 0.23, reach: 2.1, across: 0.72, wrist: 2.35, roll: 1.36 }
const plead = { lift: 1.23, flare: 0.09, reach: 2.48, across: 0.32, wrist: 2.43, roll: 0.055 }

export function gesture(side: number, index: number, raise: number, seated: number, bow: number, beat: number) {
  const right = side < 0
  const loose = { lift: 0.08 + 0.13 * beat, flare: 0.55, reach: 0.74, across: 0.28, wrist: 0.37, roll: 1.41 }
  const rest = right
    ? { lift: raise - 0.15, flare: 0.235, reach: raise + 0.31, across: 0.1, wrist: raise + 0.34, roll: 1.22 }
    : index % 4 === 1 ? loose
    : index % 4 === 2 ? blend(gather, speak, 0.72 + 0.28 * beat)
    : index % 4 === 3 ? chin : gather
  if (bow > 0) return blend(rest, right ? plead : knee, bow)
  if (seated === 0) return rest
  const listening = index % 5
  const active = right === (index % 2 === 1)
  const pose = !active ? knee
    : listening === 1 || listening === 3 ? chin
    : listening === 2 ? blend(knee, speak, 0.79 + 0.21 * beat)
    : gather
  return blend(rest, pose, seated)
}
