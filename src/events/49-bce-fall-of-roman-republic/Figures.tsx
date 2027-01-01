import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, Matrix4, Object3D, Sphere, Vector3, type Group, type InstancedMesh } from 'three'
import { falloff } from '../../scene/finishes'
import { Surface } from '../../scene/Surface'
import { clamp01 } from '../../scene/motion'
import { DAGGER_LOOKS, HEAD, heads, PROFILES, senator, SHOULDER, WAIST_DROP, WHITE } from './figure'
import { gesture, poseArm } from './arms'
import { CHAIR, DAIS, floorAt } from './hall'
import { GONE, secondsAt, type Person } from './story'

const BODY = ['toga', 'stripe', 'skin'] as const
const ARMS = ['sleeve', 'elbow', 'forearm', 'hand'] as const
const PIECES = [...BODY, 'skirt', 'hem', 'lap', 'lapHem', ...ARMS, 'foot', 'steel', 'grip'] as const
type Piece = (typeof PIECES)[number]

const fabric = { ...WHITE, material: 'linen' } as const
const STRIPE = '#a33132'
const copies = (piece: Piece) => piece === 'foot' || ARMS.some(name => name === piece) ? 2 : 1

function lookOf(piece: Piece) {
  if (piece === 'steel' || piece === 'grip') return DAGGER_LOOKS[piece]
  if (piece === 'foot') return { ...WHITE, material: 'leather' } as const
  return piece === 'skin' || piece === 'elbow' || piece === 'forearm' || piece === 'hand' ? WHITE : fabric
}

const helper = new Object3D()
const base = new Matrix4()
const upper = new Matrix4()
const limb = new Matrix4()
const local = new Matrix4()

function place(target: Matrix4, parent: Matrix4, at: [number, number, number], turn: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]) {
  helper.position.set(...at)
  helper.rotation.set(...turn)
  helper.scale.set(...scale)
  helper.updateMatrix()
  return target.multiplyMatrices(parent, helper.matrix)
}

const colorOf = (person: Person, piece: Piece) => {
  if (piece === 'stripe' || piece === 'hem' || piece === 'lapHem') return person.striped ? STRIPE : person.toga
  if (piece === 'skin' || piece === 'hand' || piece === 'elbow' || piece === 'forearm' || piece === 'foot') return person.skin
  return piece === 'steel' || piece === 'grip' ? '#ffffff' : person.toga
}

/** Draws a group of people in one go. Where they are comes from the story, never from the last frame. */
export function Figures({ people, position }: { people: Person[]; position: RefObject<number> }) {
  const shapes = useMemo(senator, [])
  const profiles = useMemo(heads, [])
  const petitioner = people.find(person => person.bow)
  const shawl = useRef<Group>(null)
  const contact = useRef<InstancedMesh>(null)
  const faces = useRef<InstancedMesh[]>([])
  const caps = useRef<InstancedMesh[]>([])
  const armed = people.some((person) => person.armed)
  const pieces = PIECES.filter((piece) => armed || (piece !== 'steel' && piece !== 'grip'))
  const meshes = useRef<Partial<Record<Piece, InstancedMesh | null>>>({})
  const drawn = useRef(-1)

  useLayoutEffect(() => {
    const color = new Color()
    // They walk through the whole scene, so its bounds are fixed instead of measured.
    const bounds = new Sphere(new Vector3(8, 0, 0), 45)
    contact.current!.boundingSphere = bounds
    for (const piece of pieces) {
      const mesh = meshes.current[piece]!
      mesh.boundingSphere = bounds
      const each = copies(piece)
      people.forEach((person, i) => {
        for (let j = 0; j < each; j++) mesh.setColorAt(i * each + j, color.set(colorOf(person, piece)))
      })
      mesh.instanceColor!.needsUpdate = true
    }
    people.forEach((person, i) => {
      const row = Math.floor(i / profiles.length)
      const profile = i % profiles.length
      faces.current[profile].setColorAt(row, color.set(person.skin))
      caps.current[profile].setColorAt(row, color.set(person.hair))
    })
    for (const mesh of [...faces.current, ...caps.current]) {
      mesh.boundingSphere = bounds
      mesh.instanceColor!.needsUpdate = true
    }
    drawn.current = -1
  }, [people])

  useFrame(() => {
    const t = secondsAt(position.current)
    if (t === drawn.current) return
    drawn.current = t
    const set = (piece: Piece, i: number, matrix: Matrix4) => meshes.current[piece]!.setMatrixAt(i, matrix)

    people.forEach((person, i) => {
      const [x, z] = person.at(t)
      const [px, pz] = person.at(t - 0.12)
      const [nx, nz] = person.at(t + 0.12)
      const vx = (nx - px) / 0.24
      const vz = (nz - pz) / 0.24
      const speed = Math.hypot(vx, vz)
      const moving = person.faceTarget?.(t) ? 0 : clamp01(speed / 0.7)
      const [lx, lz] = person.look(t)
      const far = Math.hypot(lx - x, lz - z) || 1
      const yaw = Math.atan2((vx / (speed || 1)) * moving + ((lx - x) / far) * (1 - moving), (vz / (speed || 1)) * moving + ((lz - z) / far) * (1 - moving))

      const sit = clamp01(person.sit(t))
      const pace = Math.min(1, speed / 2.2)
      const phase = t * (6 + pace * 6) + i * 1.7
      const breath = Math.sin(t * 1.6 + i * 2.1) * 0.012
      const gone = x > GONE ? 0 : person.size
      const bounce = Math.abs(Math.sin(phase)) * 0.045 * pace
      helper.position.set(x, floorAt(x, z) + bounce, z)
      // Keep knees on the bench while the chest and head turn to a neighbour.
      const offset = yaw - (z > 0 ? Math.sign(yaw) * Math.PI : 0)
      const glance = offset * sit * 0.83
      helper.rotation.set(0, yaw - glance, Math.sin(phase) * 0.035 * pace, 'YXZ')
      const width = 0.83 + 0.35 * ((i * 13) % 17) / 16
      helper.scale.set(gone * width, gone, gone)
      helper.updateMatrix()
      base.copy(helper.matrix)
      place(local, base, [0, 0.028 - bounce, 0.1 + 0.26 * sit], [-Math.PI / 2, 0, 0])
      contact.current!.setMatrixAt(i, local)

      // Lean from the waist. The head can turn independently of a seated body.
      const bow = person.bow?.(t) ?? 0
      const beat = Math.sin(t * 1.37 + i * 3.3)
      const listen = i % 5 === 1 || i % 5 === 3
      const tilt = Math.sin(i * 4.2)
      const lean = breath + bow + 0.19 * pace * moving + sit * (listen ? 0.27 : 0.07 + 0.15 * tilt)
        + (1 - sit) * (1 - moving) * (person.bow ? 0.03 : 0.074 + 0.18 * tilt)
      const twist = 0.49 * glance + 0.13 * Math.sin(i * 1.73) + 0.08 * Math.sin(phase) * pace
      const cant = (0.08 + 0.13 * sit) * Math.cos(i * 2.35) * (1 - moving)
      // Shift the hip onto the planted foot. The cloth trails the turning torso.
      const transfer = (1 - sit) * (0.052 * Math.cos(phase) * pace + 0.04 * tilt * (1 - pace))
      place(upper, base, [transfer, 0.85 - WAIST_DROP * sit, 0], [lean, twist, cant + transfer * 0.9])
      place(local, upper, [0, -0.85, 0])
      upper.copy(local)
      for (const piece of BODY) set(piece, i, upper)
      if (person === petitioner) {
        // The separate shawl carries his stripe, and covers the tucked-in tunic.
        place(local, upper, [0, 0, 0], [0, 0, 0], [0.83, 1, 0.82])
        set('toga', i, local)
        set('stripe', i, local.makeScale(0, 0, 0))
      }
      const turn = (0.1 + 0.08 * sit) * Math.sin(t * 0.54 + i * 2.4) * (1 - moving)
      const nod = 0.07 * beat + 0.1 * tilt - 0.13 * sit - 0.29 * bow
      place(local, upper, HEAD, [nod, turn + glance - twist, -cant * 0.48])
      const index = Math.floor(i / profiles.length)
      faces.current[i % profiles.length].setMatrixAt(index, local)
      caps.current[i % profiles.length].setMatrixAt(index, local)
      const standing = sit < 0.6
      place(local, base, [0, 0, 0], [0.04 * pace, -0.165 * Math.sin(phase) * pace, -transfer], standing ? [1, 1 - 0.46 * sit, 1] : [0, 0, 0])
      set('skirt', i, local)
      set('hem', i, local)
      place(local, base, [0, 0, 0], [0, 0, 0], standing ? [0, 0, 0] : [1, 1, 1])
      set('lap', i, local)
      set('lapHem', i, local)

      const raise = -person.arm(t) - Math.sin(phase) * 0.43 * pace * moving
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        const stride = Math.sin(phase + j * Math.PI)
        const stagger = (0.059 + 0.046 * tilt + 0.033 * bow) * (1 - pace)
        const step = stride * 0.21 * pace + 0.38 * sit + side * stagger
        const rise = Math.max(0, Math.cos(phase + j * Math.PI)) * 0.07 * pace
        place(local, base, [side * 0.145, rise, step], [0, side * 0.19, 0])
        // Lift each sandal as its toes reach the marble step. The other
        // foot can stay planted on the floor while Cimber leans in.
        if (person.armed && Math.abs(x - CHAIR.x) < 1.8) {
          const foot = local.elements
          const dx = Math.abs(foot[12] + 0.24 * foot[8] - CHAIR.x - DAIS.offset) - DAIS.width / 2
          const dz = Math.abs(foot[14] + 0.24 * foot[10] - CHAIR.z) - DAIS.depth / 2
          foot[13] += DAIS.height * clamp01(1 - Math.max(dx, dz) / 0.14)
        }
        set('foot', i * 2 + j, local)

        if (person === petitioner && j === 1) {
          // The shoulder follows his bow, the cloth continues to hang down.
          place(shawl.current!.matrix, upper, [-SHOULDER[0], SHOULDER[1], 0], [-lean * 0.86, 0, 0])
          local.makeScale(0, 0, 0)
          for (const piece of ARMS) set(piece, i * 2 + j, local)
          continue
        }
        const pose = gesture(side, i, raise, sit, clamp01(bow / 0.77), beat)
        if (!person.armed && !person.bow && side < 0) {
          const rest = (1 - sit) * (1 - pace)
          pose.flare += rest * (0.096 + 0.132 * tilt)
          pose.reach += rest * (0.35 + 0.32 * Math.sin(i * 1.68 + beat * 0.42))
          pose.across += rest * (0.35 + 0.39 * Math.sin(i * 3.42))
          pose.wrist += rest * (0.28 + 0.46 * tilt)
          pose.roll += rest * 0.72 * beat
        }
        const { sleeve, forearm, palm } = poseArm(side, pose)
        const arm = i * 2 + j
        limb.multiplyMatrices(upper, sleeve)
        set('sleeve', arm, limb)
        set('elbow', arm, limb)
        set('forearm', arm, limb.multiplyMatrices(upper, forearm))
        set('hand', arm, limb.multiplyMatrices(upper, palm))
        if (armed && j === 0) {
          const out = person.armed?.(t) ?? 0
          // The dagger pivots at the grip, independently of the wrist roll.
          place(local, limb, [0, -0.087, 0.045], [1.35, 0, 0], [out, out, out])
          set('steel', i, local)
          set('grip', i, local)
        }
      }
    })
    contact.current!.instanceMatrix.needsUpdate = true
    for (const mesh of faces.current) mesh.instanceMatrix.needsUpdate = true
    for (const mesh of caps.current) mesh.instanceMatrix.needsUpdate = true
    for (const piece of pieces) meshes.current[piece]!.instanceMatrix.needsUpdate = true
  })

  const headMeshes = profiles.flatMap((profile, i) => {
    const count = Math.ceil((people.length - i) / profiles.length)
    if (!count) return []
    return (['face', 'cap'] as const).map(piece => (
      <instancedMesh
        key={PROFILES[i] + piece}
        ref={mesh => { if (mesh) (piece === 'face' ? faces : caps).current[i] = mesh }}
        args={[profile[piece], undefined, count]}
        castShadow receiveShadow
      >
        <Surface look={WHITE} />
      </instancedMesh>
    ))
  })

  return <>
    <instancedMesh ref={contact} args={[undefined, undefined, people.length]} raycast={() => null}>
      <planeGeometry args={[1.18, 0.93]} />
      <meshBasicMaterial transparent opacity={0.63} color="#43253c" map={falloff()} depthWrite={false} />
    </instancedMesh>
    {petitioner && (
      <group ref={shawl} matrixAutoUpdate={false}>
        <mesh geometry={shapes.shawl} castShadow receiveShadow><Surface look={{ ...fabric, tint: petitioner.toga }} /></mesh>
        <mesh geometry={shapes.band} receiveShadow><Surface look={{ ...fabric, tint: STRIPE }} /></mesh>
      </group>
    )}
    {headMeshes}
    {pieces.map((piece) => (
      <instancedMesh
        key={piece}
        ref={(mesh) => { meshes.current[piece] = mesh }}
        args={[shapes[piece], undefined, people.length * copies(piece)]}
        castShadow={!['stripe', 'hem', 'lapHem', 'foot', 'grip'].includes(piece)}
        receiveShadow
      >
        <Surface look={lookOf(piece)} />
      </instancedMesh>
    ))}
  </>
}
