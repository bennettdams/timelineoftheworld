import { clamp01, ramp, seeded } from '../../scene/motion'
import { CHAIR, NEAR_ROW, RIGHT, rowZ, STATUE } from './hall'

/**
 * The whole morning as pure functions of time in seconds. Nothing is remembered between frames, so
 * playing, pausing, jumping and dragging backwards all show the same picture for the same moment.
 */
export const STEP_SECONDS = [9, 13, 13, 18, 21]
const STARTS = STEP_SECONDS.map((_, i) => STEP_SECONDS.slice(0, i).reduce((sum, s) => sum + s, 0))

/** From a position in the player (1.5 is halfway through the second step) to seconds. */
export function secondsAt(position: number) {
  const step = Math.min(STEP_SECONDS.length - 1, Math.floor(position))
  return STARTS[step] + (position - step) * STEP_SECONDS[step]
}

type Spot = [x: number, z: number]

export type Person = {
  at: (t: number) => Spot
  /** What they face while standing still. */
  look: (t: number) => Spot
  /** 1 is seated. */
  sit: (t: number) => number
  /** Angle of the right arm: 0 hangs down, -1.5 points forward, -3 straight up. */
  arm: (t: number) => number
  bow?: (t: number) => number
  faceTarget?: (t: number) => boolean
  /** How far the dagger is out, from 0 to 1. */
  armed?: (t: number) => number
  size: number
  toga: string
  striped: boolean
  skin: string
  hair: string
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const between = (a: Spot, b: Spot, t: number): Spot => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
const never = () => 0

/** Walks along the stops at a steady speed and waits at both ends. */
function walk(stops: Spot[], start: number, speed: number) {
  const lengths = stops.slice(1).map((stop, i) => Math.hypot(stop[0] - stops[i][0], stop[1] - stops[i][1]))
  return (t: number): Spot => {
    let left = Math.max(0, t - start) * speed
    for (let i = 0; i < lengths.length; i++) {
      if (left < lengths[i]) return between(stops[i], stops[i + 1], left / lengths[i])
      left -= lengths[i]
    }
    return stops[stops.length - 1]
  }
}

/** Moments that several people react to, in seconds. */
const ENTERS = 13.5
const SITS = 20.6
const PULL = 32.6
const STRIKE = 38
const ALL_STRIKE = 41.5
const COVER = 45
const FALL = 47.5
const FLEE = 54.2
const LEAVE = 61.5
/** Everyone who gets this far has left the picture. */
export const GONE = 27

// Caesar

const enter = walk([[30, 0], [CHAIR.x + 0.045, 0]], 1, 1.86)
const CORNERED: Spot = [-4.5, 1.15]

function caesarSpot(t: number): Spot {
  if (t < 30) return enter(t)
  const up = between([CHAIR.x + 0.045, 0], [-4.85, 0.12], ramp(t, PULL + 0.8, PULL + 2.6))
  return between(up, CORNERED, ramp(t, ALL_STRIKE + 0.4, FALL - 0.4))
}

export function caesarAt(t: number) {
  const [x, z] = caesarSpot(t)
  const struck = ramp(t, STRIKE, STRIKE + 0.35)
  const refusal = ramp(t, 26.7, 27.5) - ramp(t, 30.4, 31.2)
  // Small jolts as the others close in
  const jolt = t > ALL_STRIKE && t < FALL ? Math.sin(t * 7.5) * 0.06 : 0
  return {
    x,
    z,
    walking: t > 1 && t < SITS - 0.6,
    /** Turned to the hall at first, then half towards the viewer. */
    yaw: mix(t < SITS - 0.8 ? -Math.PI / 2 : mix(-Math.PI / 2, Math.PI / 2, ramp(t, SITS - 0.8, SITS)), 0.42, ramp(t, PULL + 1.2, PULL + 3.2)),
    sit: ramp(t, SITS, SITS + 0.8) - ramp(t, PULL + 0.9, PULL + 2),
    refusal,
    lean: -0.219 * refusal - 0.2 * struck + 0.42 * ramp(t, STRIKE + 1.6, ALL_STRIKE + 1.5) + jolt,
    kneel: ramp(t, FALL - 1.1, FALL),
    fall: ramp(t, FALL, FALL + 1.5) ** 1.4,
    mantle: 1 - ramp(t, PULL + 0.3, PULL + 1.7),
    hood: ramp(t, COVER, COVER + 1.4),
    note: t < PULL + 1,
    dagger: t >= STRIKE - 0.02,
    stain: 0.25 * ramp(t, STRIKE, STRIKE + 0.3) + 0.75 * ramp(t, STRIKE + 0.3, STRIKE + 6),
    pool: ramp(t, FALL + 1.4, FALL + 9),
    // Waves the petition away, reaches out as he is hit, then pulls up his toga.
    arm: -0.15 - 1.39 * refusal - 0.55 * (ramp(t, STRIKE + 0.3, STRIKE + 1) - ramp(t, COVER, COVER + 0.6))
      - 2.35 * (ramp(t, COVER, COVER + 0.7) - ramp(t, COVER + 1.5, FALL + 0.6)),
  }
}

const caesarNear = (t: number): Spot => caesarSpot(t)

// Everyone else

const TOGAS = ['#fff3df', '#ffeacb', '#f6e3cf', '#fff8ec', '#ecd9c6']
const SKINS = ['#e3a67d', '#d3946c', '#c68660', '#eeb48c', '#b5764f']
const HAIRS = ['#4a3226', '#2d211d', '#8b7d73', '#d6cdc2', '#6d4a33', '#b9afa6']

function looks(random: () => number) {
  const pick = (list: string[]) => list[Math.floor(random() * list.length)]
  return { size: 0.917 + random() * 0.155, toga: pick(TOGAS), striped: random() < 0.42, skin: pick(SKINS), hair: pick(HAIRS) }
}

/** Out through the door, then across the portico and into the garden. */
function wayOut(from: Spot, lane: number, wide: number, first: Spot[]): Spot[] {
  return [from, ...first, [RIGHT - 0.9, lane * 1.15], [RIGHT + 1.2, lane * 1.15], [RIGHT + 5.6, lane * 1.35], [GONE + 1, lane * 1.4 + wide]]
}

function seated(): Person[] {
  const random = seeded(44)
  const seats: { spot: Spot; far: boolean; row: number }[] = []
  // Leave the bottom steps behind the petition clear so the two hands read in profile.
  for (let row = 0; row < 4; row++) {
    for (let i = row === 0 ? 4 : 0; i < 15; i++) if (random() > 0.11) seats.push({ spot: [-5.64 + i * 0.93 + random() * 0.12, rowZ(row)], far: true, row })
  }
  for (let i = 0; i < 11; i++) if (i !== 4) seats.push({ spot: [-0.3 + i * 0.75, NEAR_ROW], far: false, row: 0 })
  return seats.map(({ spot, far, row }, i) => {
    const quick = random()
    const lane = random() * 2 - 1
    const rises = ENTERS + quick * 1.6 + 0.6
    const sits = SITS + 0.6 + random() * 1.4
    const alarmed = STRIKE + 1 + random() * 3.4
    const leaves = FLEE + quick * 4.6 + row * 0.5
    const aisle = far ? -1.7 + lane * 0.4 : 3.1 + lane * 0.4
    const out = walk(wayOut(spot, lane, (random() - 0.5) * 9, [[spot[0] + 0.5, aisle], [6.6, aisle * 0.8]]), leaves, 3.5 + random() * 0.9)
    const neighbour = seats[i % 2 ? i - 1 : i + 1]
    const paired = neighbour?.row === row && neighbour.far === far && Math.abs(spot[0] - neighbour.spot[0]) < 1
    const depth = 0.15 + random() * 0.22
    const ahead: Spot = paired ? [neighbour.spot[0], spot[1] + (far ? depth : -depth)] : [0, 0]
    const whispers = paired && (i % 8 < 4 || i < 2)
    return {
      ...looks(random),
      at: out,
      // Neighbours chat, then everyone turns to Caesar.
      look: (t) => between(ahead, caesarNear(t), ramp(t, 11 + quick * 2, 12.5 + quick * 2) - (whispers ? ramp(t, sits, sits + 2.4) - ramp(t, PULL, STRIKE) : 0)),
      sit: (t) => 1 - ramp(t, rises, rises + 0.8) + ramp(t, sits, sits + 0.9) - ramp(t, alarmed, alarmed + 0.6),
      // Some throw up a hand in shock.
      arm: (t) => -0.51 + 0.26 * lane + 0.3 * ramp(t, rises, rises + 1) - (quick > 0.72 ? (1.1 + lane * 0.8) * (ramp(t, alarmed, alarmed + 0.5) - ramp(t, leaves, leaves + 0.6)) : 0),
    }
  })
}

/** Places around Caesar. The side towards the camera (+z) stays open. */
const RING: Spot[] = [
  [-0.83, 0.66], // Casca, behind the right shoulder
  [-0.22, -1.13], // Decimus Brutus
  [2.06, 0.13], // Cimber, in front of Caesar
  [1.72, -0.78], // Marcus Brutus
  [-0.85, -0.94], // Cassius
  // Leave the aisle behind the outstretched hands clear during the petition.
  [2.41, 0.35], [2.39, -0.52], [2.35, -1.38], [-0.84, -1.85],
  [-0.12, -1.92], [1.86, -1.8], [3.1, 0.69], [3.05, -0.18],
  [3.09, -1.04], [3.06, -1.9], [3.78, 0.34], [3.8, -0.51],
  [3.85, -1.44], [4.57, 0.64], [4.56, -0.21], [4.52, -1.08], [4.55, -1.94],
]
const CASCA = 0
const DECIMUS = 1
const CIMBER = 2
const BRUTUS = 3

function conspirator(i: number, random: () => number): Person {
  const [dx, dz] = RING[i]
  // They stand in small groups at the sides and leave the way to the chair open.
  const wait: Spot = i % 4 === 0 ? [-3.6 + (i / 4) * 0.55 + random() * 0.2, 2.7 + random() * 0.8] : [-3.4 + ((i * 3) % 11) * 0.98 + random() * 0.4, -1.35 - (i % 2) * 0.5]
  const arrives = i === CIMBER ? 22.65 : 23 + random() * 1.72
  const offset = random() * 6
  const leaves = LEAVE + (i % 7) * 0.45 + Math.floor(i / 7) * 0.35
  const front = i < 13
  const rank = [CASCA, DECIMUS, 4, 8, 9].indexOf(i)
  const slot = (t: number): Spot => {
    const [cx, cz] = caesarSpot(Math.min(t, FALL + 0.4))
    // A step back once he is down
    const wide = 1 + 0.42 * ramp(t, FALL + 0.6, FALL + 3) - (i === CASCA ? 0.12 * (ramp(t, STRIKE - 0.7, STRIKE) - ramp(t, STRIKE + 1.6, STRIKE + 2.6)) : 0)
      - (front && i > CIMBER ? 0.1 * ramp(t, ALL_STRIKE - 0.6, ALL_STRIKE) : 0)
    // Casca backs away to the statue, so he does not stand in front of the body.
    const back = i === CASCA ? ramp(t, FALL - 1.2, FALL + 1) : 0
    const close = ramp(t, PULL + 0.6, STRIKE + 1.4) - ramp(t, FALL, FALL + 3)
    const reach = i === CIMBER ? ramp(t, PULL - 1.1, PULL) - ramp(t, PULL + 1, PULL + 2.3) : 0
    let x = cx + dx * wide - 2.2 * back - 0.97 * reach
    let z = cz + dz * wide - 0.25 * back
    // Keep an open patch of floor around the petitioner until the signal.
    const space = 1 - ramp(t, PULL - 0.7, STRIKE - 0.4)
    if (rank !== -1) {
      x = mix(x, -7.15 - 0.72 * (rank % 3), space)
      z = mix(z, -1.32 - 0.82 * Math.floor(rank / 3), space)
    } else if (i !== CIMBER) {
      x += space * (i === BRUTUS ? 1.22 : 1.62 + (i % 4) * 0.28)
      z += space * Math.sin(i * 5.2) * 0.31
    }
    if (i >= CIMBER && dx > 0) {
      // The rear rank fans out into the space behind Caesar as the circle tightens.
      const sweep = i >= 13 ? (i - 12) * 0.254 : 0
      x -= close * (0.615 + 0.09 * dx + sweep)
      z -= close * sweep * 0.34
    }
    // Keep out of the pedestal, the chair and the first row of seats.
    if (Math.abs(z) < STATUE.half + 0.3) x = Math.max(x, STATUE.x + STATUE.half + 0.35)
    if (Math.abs(x - CHAIR.x) < 0.75 && Math.abs(z) < 0.8) z = z < 0.1 ? -0.8 : 0.8
    z = Math.max(z, -2.2)
    return [x, z]
  }
  const last = slot(LEAVE + 5)
  const lane = random() * 1.4 - 0.7
  const out = walk(wayOut(last, lane, (random() - 0.5) * 5, [[-2.2, lane * 0.8 - 0.4]]), leaves, 2.7)
  // Decimus Brutus walks in with Caesar.
  const before = i === DECIMUS ? (t: number): Spot => {
    const [x] = enter(t)
    return [x + 0.15, -0.85]
  } : () => wait
  // Brutus steps forward to speak to the Senate.
  const speech: Spot = [-2.7, 0.5]
  return {
    ...looks(random),
    ...(i === CIMBER ? { size: 0.95, hair: '#512e21', skin: '#d69461', toga: '#fff3d8' } : {}),
    striped: random() < 0.6 || i === CIMBER,
    // Step back from the chair without turning away from Caesar.
    faceTarget: t => t > arrives + 3.6 && t < (i === BRUTUS ? FLEE - 2.2 : leaves),
    bow: i === CIMBER ? t => 0.77 * (ramp(t, 26.4, 27.5) - ramp(t, PULL + 0.7, PULL + 1.7)) : undefined,
    at: (t) => {
      if (t > leaves && i !== BRUTUS) return out(t)
      const close = between(before(t), slot(t), ramp(t, arrives, arrives + 3.6))
      if (i !== BRUTUS) return close
      return t > leaves ? walkFrom(speech, lane, leaves)(t) : between(close, speech, ramp(t, FLEE - 2.2, FLEE - 0.2))
    },
    look: (t) => {
      if (i === BRUTUS && t > FLEE - 1.4) return [6, -3]
      return t < 11 ? [wait[0] + Math.cos(offset), wait[1] + Math.sin(offset)] : caesarNear(t)
    },
    sit: never,
    arm: (t) => {
      const plead = (i === CIMBER ? 1.67 : dx > 2 && i % 3 === 1 ? 0.95 : 0.1) * (ramp(t, arrives + 2, arrives + 3.2) - ramp(t, PULL + 1.6, PULL + 2.6))
      const rest = -0.12 - plead
      if (i === CASCA) {
        // Overhead, down into the body, and back without the dagger
        const raise = ramp(t, STRIKE - 2.2, STRIKE - 0.8)
        return rest - 2.7 * raise + 1.42 * ramp(t, STRIKE - 0.28, STRIKE) + 1.1 * ramp(t, STRIKE + 1.1, STRIKE + 2)
      }
      if (i === BRUTUS && t > FLEE - 2) return -0.12 - 2.2 * (ramp(t, FLEE - 1.6, FLEE - 0.6) - ramp(t, leaves - 1.6, leaves - 0.6))
      const ready = (front ? 1.5 : 1.05) * (ramp(t, STRIKE + 0.6 + offset * 0.2, STRIKE + 1.7 + offset * 0.2) - ramp(t, FALL + 1.5, FALL + 2.8))
      const blows = front && i > CIMBER - 2 ? 0.85 * Math.max(0, Math.sin((t - ALL_STRIKE) * 3.4 + offset)) * (ramp(t, ALL_STRIKE, ALL_STRIKE + 0.4) - ramp(t, FALL - 0.5, FALL + 0.3)) : 0
      return rest - ready - blows
    },
    armed: (t) => (i === CASCA ? (t < STRIKE - 0.02 ? ramp(t, STRIKE - 2.4, STRIKE - 1.8) : 0) : ramp(t, STRIKE + 0.4 + offset * 0.2, STRIKE + 1.1 + offset * 0.2)),
  }
}

const walkFrom = (from: Spot, lane: number, start: number) => walk(wayOut(from, lane, 1, []), start, 2.7)

/** Antony follows Caesar and is stopped at the door by Trebonius. */
function companions(): Person[] {
  const random = seeded(83)
  const stopped: Spot = [RIGHT + 1.9, 3.1]
  const follow = walk([[32.4, 0.5], [RIGHT + 3.2, 0.5], stopped], 1, 1.86)
  const run = walk([stopped, [RIGHT + 3.6, 3.7], [GONE + 1, 9]], FLEE + 1.6, 3.8)
  const post: Spot = [RIGHT + 3, 3.75]
  const leave = walk([post, [RIGHT + 5.8, 3.7], [GONE + 1, 6]], LEAVE + 1, 2.6)
  const antony: Person = {
    ...looks(random), toga: '#d9603b', striped: false, hair: '#3a2519', skin: '#d3946c', size: 1.07,
    at: (t) => (t > FLEE + 1.6 ? run(t) : follow(t)),
    look: (t) => between(post, [0, 0], ramp(t, STRIKE + 2, STRIKE + 3.4)),
    sit: never,
    arm: (t) => -0.2 - 0.5 * Math.max(0, Math.sin(t * 0.9)) * (ramp(t, 15, 16) - ramp(t, STRIKE + 2, STRIKE + 3)) - 1.3 * (ramp(t, STRIKE + 2.4, STRIKE + 3.4) - ramp(t, FLEE, FLEE + 1)),
  }
  const trebonius: Person = {
    ...looks(random), toga: '#fff3df', striped: true, size: 1,
    at: leave,
    look: (t) => (t < 12 ? [20, 0] : stopped),
    sit: never,
    arm: (t) => -0.2 - 0.95 * (0.6 + 0.4 * Math.sin(t * 1.7)) * (ramp(t, 13.4, 14.4) - ramp(t, FLEE, FLEE + 1)),
  }
  return [antony, trebonius]
}

const plotters = seeded(60)
export const SENATORS = seated()
export const CONSPIRATORS = RING.map((_, i) => conspirator(i, plotters))
export const COMPANIONS = companions()

// Camera

type View = { t: number; from: [number, number, number]; to: [number, number, number] }

export const OPENING: Omit<View, 't'> = { from: [3.2, 8.6, 24.7], to: [0.2, 1.28, 0] }

const VIEWS: View[] = [
  { t: 0, ...OPENING },
  { t: 9, ...OPENING },
  { t: 13, from: [3, 13.6, 22.5], to: [1.4, 1, 0] },
  { t: 21, from: [-1.6, 10, 18], to: [-2.4, 1.2, 0] },
  { t: 27.8, from: [-4.49, 3.06, 7.18], to: [-4.26, 0.91, 0] },
  { t: 31, from: [-4.54, 2.98, 6.98], to: [-4.26, 0.91, 0] },
  { t: 35.6, from: [-3.5, 2.35, 5.2], to: [-4.75, 1.2, 0.1] },
  { t: 40.6, from: [-3.55, 2.3, 4.9], to: [-4.75, 1.2, 0.15] },
  { t: 45, from: [-3.2, 3, 7.2], to: [-4.75, 1.1, 0.6] },
  { t: 49.5, from: [-4.1, 3.3, 6.9], to: [-5.2, 0.75, 0.9] },
  { t: 52.5, from: [-4, 3.5, 7.4], to: [-5.1, 0.85, 0.8] },
  { t: 57, from: [2.4, 9.6, 26], to: [0.3, 1.6, 0] },
  { t: 66, from: [2.4, 9.6, 26], to: [0.3, 1.6, 0] },
  { t: 74, from: [-1.9, 4.8, 13.5], to: [-5.4, 1.75, 0.2] },
]

export function viewAt(t: number): Omit<View, 't'> {
  const next = VIEWS.findIndex((view) => view.t > t)
  if (next === -1) return VIEWS[VIEWS.length - 1]
  const a = VIEWS[next - 1]
  const b = VIEWS[next]
  const k = ramp(clamp01((t - a.t) / (b.t - a.t)), 0, 1)
  const blend = (p: number[], q: number[]) => p.map((value, i) => mix(value, q[i], k)) as [number, number, number]
  return { from: blend(a.from, b.from), to: blend(a.to, b.to) }
}
