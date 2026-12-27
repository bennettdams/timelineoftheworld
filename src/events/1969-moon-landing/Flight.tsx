import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { BufferAttribute, CatmullRomCurve3, Matrix4, SphereGeometry, TubeGeometry, Vector3, type Group, type Mesh } from 'three'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built, BuiltMany, Surface } from '../../scene/Surface'
import { eagle, looks } from './eagle'
import { Earth, Space } from './Moon'

export const capsule = cachedModel(() => build(looks, k => {
  k.drum('black', 0.79, 0.74, 0.13, { at: [0, 0.055, 0] })
  k.drum('silver', 0.24, 0.79, 1, { at: [0, 0.61, 0] })
  k.drum('white', 0.23, 0.25, 0.11, { at: [0, 1.15, 0] })
  k.drum('graphite', 0.15, 0.16, 0.08, { at: [0, 1.24, 0] })
  for (const x of [-0.23, 0.23]) {
    k.box('black', [0.19, 0.25, 0.046], { at: [x, 0.7, 0.411], turn: [-0.53, x, 0] })
  }
  k.box('white', [0.34, 0.35, 0.044], { at: [0, 0.304, 0.696], turn: [-0.51, 0, 0] })
}))

const service = cachedModel(() => build(looks, k => {
  k.drum('silver', 0.77, 0.77, 1.83, { at: [0, -0.94, 0] })
  k.drum('graphite', 0.64, 0.74, 0.17, { at: [0, -1.9, 0] })
  k.drum('black', 0.21, 0.52, 0.76, { at: [0, -2.29, 0] })
  k.ring('silver', 0.51, 0.047, { at: [0, -2.65, 0], turn: [Math.PI / 2, 0, 0] })
  for (let i = 0; i < 8; i++) {
    k.within({ turn: [0, i * Math.PI / 4, 0] }, () => {
      k.box('white', [0.49, 0.65, 0.105], { at: [0, -1.39, 0.74] })
      if (i % 2 === 0) k.box('graphite', [0.35, 0.23, 0.2], { at: [0, -0.56, 0.81] })
    })
  }
}))

const moon = cachedModel(() => {
  const random = seeded(20)
  const pits = Array.from({ length: 75 }, () => ({
    point: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    radius: 0.05 + random() ** 2 * 0.23,
  }))
  const sphere = new SphereGeometry(1, 120, 80)
  const p = sphere.getAttribute('position')
  const colors = new BufferAttribute(new Float32Array(p.count * 3), 3)
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let value = 0.78 + 0.09 * Math.sin(v.y * 11 + Math.sin(v.x * 7))
    let scale = 1
    for (const { point, radius } of pits) {
      const d = v.distanceTo(point) / radius
      if (d >= 1.2) continue
      const rim = (1 - ramp(d, 0.85, 1.2)) * ramp(d, 0.45, 0.88)
      const pit = 1 - ramp(d, 0.45, 0.87)
      scale += radius * (0.12 * rim - 0.17 * pit)
      value += 0.34 * rim - 0.35 * pit
    }
    colors.setXYZ(i, value, value, value * 1.12)
    p.setXYZ(i, v.x * scale, v.y * scale, v.z * scale)
  }
  sphere.setAttribute('color', colors)
  sphere.computeVertexNormals()
  return sphere
})

// Schematic transfer arcs. Outbound, Eagle is docked nose to nose with Columbia.
// On the return leg only the command and service modules leave lunar orbit.
const paths = cachedModel(() => {
  function arc(points: number[][]) {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)))
    const dots = Array.from({ length: 56 }, (_, i) => new Matrix4().setPosition(curve.getPointAt(i / 55)))
    return { curve, dots, tube: new TubeGeometry(curve, 200, 0.032, 6, false) }
  }
  return {
    dot: build(looks, k => k.ball('silver', 0.037, { segments: 6 })),
    out: arc([[-7.6, -1.7, 1.75], [-7.55, 1.6, 1], [-4, 3.39, 0], [1.1, 3.1, 0.15], [5.9, 2.45, 0], [7, 0.82, 0.48], [5, -1.1, 1.12]]),
    home: arc([[5, -1.1, 1.12], [3.3, -1.93, 0.35], [0, -2.85, 0.23], [-4.3, -3.72, 0.8], [-6.6, -2.72, 1.43], [-6.99, -0.23, 2.1]]),
  }
})

export function Flight({ position, home }: { position: RefObject<number>; home: boolean }) {
  const { dot, out, home: back } = paths()
  const route = home ? back : out
  // The draw range belongs to this visit, independent of the cached curve.
  const trail = useMemo(() => route.tube.clone(), [route])
  const ship = useRef<Group>(null)
  const lander = useRef<Group>(null)
  const globe = useRef<Group>(null)
  const serviceModule = useRef<Group>(null)
  const path = useRef<Mesh>(null)
  const built = eagle()
  const tangent = useMemo(() => new Vector3(), [])
  useFrame(() => {
    const t = home ? (position.current - 5) / 0.64 : position.current - 1
    const u = home ? ramp(t, 0.19, 1) : ramp(t, 0, 0.9)
    route.curve.getPointAt(u, ship.current!.position)
    route.curve.getTangentAt(u, tangent)
    const heading = Math.atan2(tangent.y, tangent.x) - Math.PI / 2
    // Turn the docking port towards the Moon for separation and rendezvous.
    const facingMoon = home ? 1 - ramp(t, 0.23, 0.38) : ramp(t, 0.77, 0.91)
    ship.current!.rotation.z = heading * (1 - facingMoon) - facingMoon * 2 * Math.PI
    globe.current!.rotation.y = -0.58 + 1.13 * u
    trail.setDrawRange(0, Math.floor(200 * u) * 36)
    path.current!.visible = u > 0
    const gap = home ? 1 - ramp(t, 0, 0.09) + ramp(t, 0.14, 0.26) : ramp(t, 0.91, 1)
    lander.current!.position.y = 1.28 + gap * 1.88
    lander.current!.position.z = gap * 1.35
    lander.current!.visible = !home || t < 0.26
    serviceModule.current!.position.y = -4 * ramp(t, 0.89, 1) * Number(home)
  })
  return (
    <>
      <Space />
      <group position={[0, 4.2, 0]} rotation-y={0.434}>
        <group ref={globe} position={[-4.86, -0.68, 0]} scale={2.56}><Earth /></group>
        <mesh geometry={moon()} position={[5, 0.68, 0]} scale={1.31}>
          <Surface look={{ tint: '#c4c0bf', tile: 1 }} />
        </mesh>
        <BuiltMany parts={dot} copies={route.dots} looks={looks} castShadow={false} />
        <mesh ref={path} geometry={trail}>
          <meshBasicMaterial color="#ffc65b" />
        </mesh>
        <group ref={ship} scale={0.43}>
          <Part id="columbia" hotspot labelAt={[2, 0, 0]}>
            <Built parts={capsule()} looks={looks} castShadow={false} />
            <group ref={serviceModule}><Built parts={service()} looks={looks} castShadow={false} /></group>
          </Part>
          <group ref={lander} rotation-z={Math.PI} scale={0.48}>
            <group position-y={-5.8}>
              <Built parts={built.cabin} looks={looks} castShadow={false} />
              {!home && <Built parts={built.base} looks={looks} castShadow={false} />}
            </group>
          </group>
        </group>
      </group>
    </>
  )
}
