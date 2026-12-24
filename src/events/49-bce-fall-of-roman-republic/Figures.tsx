import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, Matrix4, Object3D, Sphere, Vector3, type InstancedMesh } from 'three'
import { finish } from '../../scene/finishes'
import { Surface } from '../../scene/Surface'
import { clamp01 } from '../../scene/motion'
import { DAGGER_LOOKS, HAND, HEAD, heads, PROFILES, senator, SHOULDER, WAIST_DROP, WHITE } from './figure'
import { floorAt } from './hall'
import { GONE, secondsAt, type Person } from './story'

const BODY = ['toga', 'stripe', 'skin'] as const
const PIECES = [...BODY, 'skirt', 'hem', 'lap', 'lapHem', 'sleeve', 'hand', 'foot', 'steel', 'grip'] as const
type Piece = (typeof PIECES)[number]

const STRIPE = '#9b3244'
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
  if (piece === 'skin' || piece === 'hand') return person.skin
  if (piece === 'foot') return '#8a4a33'
  return piece === 'steel' || piece === 'grip' ? '#ffffff' : person.toga
}

/** Draws a group of people in one go. Where they are comes from the story, never from the last frame. */
export function Figures({ people, position }: { people: Person[]; position: RefObject<number> }) {
  const shapes = useMemo(senator, [])
  const profiles = useMemo(heads, [])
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
      const each = piece === 'foot' ? 2 : 1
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
      const moving = clamp01(speed / 0.7)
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
      helper.rotation.set(0, yaw, Math.sin(phase) * 0.035 * pace, 'YXZ')
      const width = 0.88 + 0.21 * ((i * 13) % 17) / 16
      helper.scale.set(gone * width, gone, gone)
      helper.updateMatrix()
      base.copy(helper.matrix)
      place(local, base, [0, 0.028 - bounce, 0.1 + 0.26 * sit], [-Math.PI / 2, 0, 0])
      contact.current!.setMatrixAt(i, local)

      // Lean from the waist. The head can turn independently of a seated body.
      const bow = person.bow?.(t) ?? 0
      const lean = 0.16 * pace + breath + bow + sit * (0.03 + 0.085 * Math.sin(i * 3.8))
      place(upper, base, [0, 0.85 - WAIST_DROP * sit, 0], [lean, 0, 0])
      place(local, upper, [0, -0.85, 0])
      upper.copy(local)
      for (const piece of BODY) set(piece, i, upper)
      const turn = (0.11 + 0.28 * sit) * Math.sin(t * 0.54 + i * 2.4) * (1 - moving)
      place(local, upper, HEAD, [0.055 * Math.sin(i) - 0.32 * bow, turn, 0.06 * Math.sin(i * 7)])
      const index = Math.floor(i / profiles.length)
      faces.current[i % profiles.length].setMatrixAt(index, local)
      caps.current[i % profiles.length].setMatrixAt(index, local)
      const standing = sit < 0.6
      place(local, base, [0, 0, 0], [0.04 * pace, 0, 0], standing ? [1, 1 - 0.46 * sit, 1] : [0, 0, 0])
      set('skirt', i, local)
      set('hem', i, local)
      place(local, base, [0, 0, 0], [0, 0, 0], standing ? [0, 0, 0] : [1, 1, 1])
      set('lap', i, local)
      set('lapHem', i, local)

      place(limb, upper, SHOULDER, [person.arm(t) + Math.sin(phase) * 0.4 * pace, 0, -0.1])
      set('sleeve', i, limb)
      set('hand', i, limb)
      if (armed) {
        const out = person.armed?.(t) ?? 0
        place(local, limb, HAND, [-0.1, 0, 0], [out, out, out])
        set('steel', i, local)
        set('grip', i, local)
      }
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        const stride = Math.sin(phase + j * Math.PI)
        place(local, base, [side * 0.126, Math.max(0, Math.cos(phase + j * Math.PI)) * 0.07 * pace, stride * 0.24 * pace + 0.38 * sit])
        set('foot', i * 2 + j, local)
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
      <meshBasicMaterial transparent opacity={0.45} color="#43253c" map={finish('contact')} depthWrite={false} />
    </instancedMesh>
    {headMeshes}
    {pieces.map((piece) => (
      <instancedMesh
        key={piece}
        ref={(mesh) => { meshes.current[piece] = mesh }}
        args={[shapes[piece], undefined, people.length * (piece === 'foot' ? 2 : 1)]}
        castShadow={!['stripe', 'hem', 'lapHem', 'foot', 'grip'].includes(piece)}
        receiveShadow
      >
        <Surface look={piece === 'steel' || piece === 'grip' ? DAGGER_LOOKS[piece] : WHITE} />
      </instancedMesh>
    ))}
  </>
}
