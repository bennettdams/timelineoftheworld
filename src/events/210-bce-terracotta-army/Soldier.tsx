import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { type Group, type InstancedMesh, Matrix4, Object3D } from 'three'
import { ramp, seeded } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built, Contact } from '../../scene/Surface'
import { CLAY, FiredParts, makeFinish } from './Fired'
import { flake, LOOKS } from './sets'
import { buildAt, coatsAt } from './story'
import { COILS, coils, GRIP, halberd, headOf, paints, pieces, WEAPON_LOOKS, type Beard, type Face, type Robe } from './warrior'

export type Choice = { face: Face; beard: Beard; robe: Robe }

/** The visitor's soldier. He stands in the same spot in every setting. */
export function Soldier({ position, choice, marked }: { position: RefObject<number>; choice: Choice; marked: string[] }) {
  const model = pieces()
  const head = headOf(choice.face)
  const looks = useMemo(() => paints(choice.robe), [choice.robe])
  const [finish, bodyFinish] = useMemo(() => {
    const all = makeFinish()
    // The body grows from the hips up, on its own.
    return [all, { ...all, uTop: { value: 9 } }]
  }, [])
  const groups = useRef<Record<string, Group | null>>({})
  const on = (name: string) => (group: Group | null) => { groups.current[name] = group }
  const rings = useRef<InstancedMesh>(null)

  useFrame(() => {
    const p = position.current
    const built = buildAt(p)
    const coats = coatsAt(p)
    finish.uTrace.value = coats.trace
    finish.uLacquer.value = coats.lacquer
    finish.uPaint.value = coats.paint
    finish.uClay.value.copy(CLAY.damp).lerp(CLAY.fired, built.fired)
    bodyFinish.uTop.value = built.skin === 1 ? 9 : 0.42 + built.skin * 1.1
    const g = groups.current
    const place = (name: string, t: number, x: number, y: number, z: number) => {
      const group = g[name]!
      group.visible = t > 0.001
      group.position.set(x * (1 - t), y * (1 - t), z * (1 - t))
    }
    place('legs', built.legs, -1.1, 0.5, 0.5)
    place('chest', built.chest, 0, 0.12, 1.1)
    place('back', built.chest, 0, 0.12, -1.1)
    for (const i of [0, 1]) {
      const side = i * 2 - 1
      place('arm' + i, built.arms, side * 0.8, 0.14, 0.1)
      place('hand' + i, built.hands, side * 0.45, 0, 0.55)
    }
    place('head', built.head, -0.75, 0.42, 0.8)
    g.head!.rotation.y = -0.9 * (1 - built.head)
    g.body!.visible = built.skin > 0.001
    const laid = built.coils * COILS
    g.coils!.visible = laid > 0 && built.skin < 1
    g.coils!.children.forEach((mesh, i) => { mesh.visible = laid > i })
    g.halberd!.visible = p >= 3
    g.halberd!.scale.y = 1 - ramp(p, 4.5, 4.6)
  })

  return (
    <group>
      <Contact at={[0, 0.012, 0.03]} size={[1.5, 1.4]} opacity={0.5} />
      <group ref={on('legs')}><FiredParts parts={model.legs} looks={looks} finish={finish} /></group>
      <group ref={on('coils')}><Coils /></group>
      <Part id="stamp" hotspot={marked.includes('stamp') && [0.17, 0.6, 0.29]} labelAt={[0.3, 0.36, 0.4]}>
        <group ref={on('body')}><FiredParts parts={model.body} looks={looks} finish={bodyFinish} /></group>
      </Part>
      <Part id="armour" labelAt={[0, 0.98, 0.4]} hotspot={marked.includes('armour') && [0.1, 1.06, 0.26]}>
        <group ref={on('chest')}><FiredParts parts={model.chest} looks={looks} finish={finish} /></group>
        <group ref={on('back')}><FiredParts parts={model.back} looks={looks} finish={finish} /></group>
        {model.arms.map((parts, i) => <group key={i} ref={on('arm' + i)}><FiredParts parts={parts} looks={looks} finish={finish} /></group>)}
      </Part>
      <Part id="hands" labelAt={[-0.4, 0.86, 0.45]} hotspot={marked.includes('hands') && [-0.42, 1.05, 0.38]}>
        {model.hands.map((parts, i) => <group key={i} ref={on('hand' + i)}><FiredParts parts={parts} looks={looks} finish={finish} /></group>)}
        <group ref={on('halberd')} position={GRIP}><Built parts={halberd()} looks={WEAPON_LOOKS} /></group>
      </Part>
      <Part id="hair" labelAt={[-0.1, 2.16, 0]} hotspot={marked.includes('hair') && [-0.09, 1.92, 0]}>
        <group ref={on('head')}>
          <FiredParts parts={head.bare} looks={looks} finish={finish} />
          <FiredParts parts={head.beards[choice.beard]} looks={looks} finish={finish} />
        </group>
      </Part>
      <Flakes position={position} mesh={rings} choice={choice} />
    </group>
  )
}

function Coils() {
  // Split the merged coils into rings, so that they can be laid one at a time.
  const rings = useMemo(() => {
    const [{ geometry }] = coils()
    const size = geometry.getAttribute('position').count / COILS
    return Array.from({ length: COILS }, (_, i) => {
      const ring = geometry.clone()
      ring.setDrawRange(i * size, size)
      return ring
    })
  }, [])
  return rings.map((geometry, i) => (
    <Built key={i} parts={[{ name: 'damp' as const, geometry }]} looks={LOOKS} />
  ))
}

const FLAKES = 90
const helper = new Object3D()
const gone = new Matrix4().makeScale(0, 0, 0)

/** The lacquer dries, curls up and lets go. */
function Flakes({ position, mesh, choice }: { position: RefObject<number>; mesh: RefObject<InstancedMesh | null>; choice: Choice }) {
  const looks = useMemo(() => paints(choice.robe), [choice.robe])
  const falls = useMemo(() => {
    const random = seeded(15)
    return Array.from({ length: FLAKES }, () => {
      const a = (random() - 0.5) * 2.9
      const y = 0.5 + random() * 1.2
      const r = y < 0.75 ? 0.35 : y < 1.32 ? 0.3 : 0.2
      return { a, y, r, start: 1.03 + random() * 0.25, spin: random() * 6, drift: random() - 0.5 }
    })
  }, [])
  useFrame(() => {
    const p = position.current
    mesh.current!.visible = p > 1 && p < 1.42
    if (!mesh.current!.visible) return
    falls.forEach(({ a, y, r, start, spin, drift }, i) => {
      const t = (p - start) / 0.055
      if (t < -0.35 || t > 2.6) return mesh.current!.setMatrixAt(i, gone)
      // First the edges lift, then the flake drops and turns over.
      const lift = Math.min(1, Math.max(0, t + 0.35)) * 0.03
      const fall = Math.max(0, t - 0.3)
      const height = Math.max(0.03, y - 0.62 * fall * fall)
      const out = r + lift + 0.12 * fall
      helper.position.set(out * Math.sin(a) + drift * 0.12 * fall, height, out * Math.cos(a) * 0.86)
      helper.rotation.set(height > 0.04 ? fall * 3.4 : -1.5, a, spin + fall * drift * 5)
      helper.scale.setScalar((0.7 + 0.8 * Math.abs(drift)) * Math.min(1, (2.6 - t) * 2))
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[flake(), undefined, FLAKES]} castShadow frustumCulled={false} raycast={() => null}>
      <meshStandardMaterial color={looks.robe.tint} roughness={0.7} side={2} />
    </instancedMesh>
  )
}
