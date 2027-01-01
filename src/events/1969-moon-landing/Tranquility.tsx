import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { DodecahedronGeometry, ExtrudeGeometry, Matrix4, Shape, type Group, type InstancedMesh } from 'three'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built, BuiltMany, Contact } from '../../scene/Surface'
import { flag, looks } from './eagle'

const soil = {
  imprint: { material: 'regolith' as const, tint: '#494751', tile: 1 },
  ridge: { material: 'regolith' as const, tint: '#88848b', tile: 1 },
  edge: { material: 'regolith' as const, tint: '#a29fa6', tile: 1 },
}

// The lunar overshoe had a broad toe, a narrower heel and transverse ribs.
function sole() {
  const shape = new Shape()
  shape.moveTo(-0.066, -0.15)
  shape.quadraticCurveTo(0, -0.181, 0.066, -0.15)
  shape.lineTo(0.083, 0.092)
  shape.bezierCurveTo(0.086, 0.194, -0.086, 0.194, -0.083, 0.092)
  shape.closePath()
  return new ExtrudeGeometry(shape, { depth: 0.006, bevelSize: 0.004, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 8 })
    .rotateX(Math.PI / 2)
}

const equipment = cachedModel(() => {
  const panel = build(looks, k => {
    k.box('silver', [0.59, 0.073, 0.59], { bevel: 0.012 })
    k.box('graphite', [0.55, 0.016, 0.55], { at: [0, 0.04, 0] })
  })
  const prism = build(looks, k => k.drum('white', 0.023, 0.023, 0.012, { segments: 6, bevel: 0 }))
  const array = Array.from({ length: 100 }, (_, i) =>
    new Matrix4().makeTranslation((i % 10 - 4.5) * 0.054, 0.053, (Math.floor(i / 10) - 4.5) * 0.054))
  const stand = build(looks, k => {
    k.box('gold', [0.54, 0.06, 0.54], { at: [0, 0.04, 0] })
    for (const x of [-0.24, 0.24]) k.box('silver', [0.035, 0.35, 0.04], { at: [x, 0.2, -0.2] })
  })
  const banner = build(looks, k => {
    k.drum('silver', 0.022, 0.027, 2.45, { at: [0, 1.21, 0] })
    k.box('white', [1.52, 0.031, 0.031], { at: [0.75, 2.41, 0] })
    k.within({ at: [0.76, 1.94, 0] }, () => flag(k))
  })
  const print = build(soil, k => {
    k.shape('edge', sole(), { at: [0, 0.007, 0], scale: 1.15 })
    k.shape('imprint', sole(), { at: [0, 0.009, 0] })
    for (let i = -4; i <= 4; i++) {
      const width = i === 4 ? 0.099 : 0.137 + i * 0.005
      k.box('ridge', [width, 0.011, 0.018], { at: [0, 0.014, i * 0.034], bevel: 0.004 })
    }
    const random = seeded(21)
    for (let i = 0; i < 68; i++) {
      const z = (random() - 0.5) * 0.37
      const x = (0.087 + random() ** 2 * 0.052) * (i % 2 ? -1 : 1)
      k.shape('edge', new DodecahedronGeometry(0.003 + random() * 0.009), { at: [x, 0.003, z], shade: 0.58 + random() * 0.64 })
    }
  })
  return { panel, stand, prism, array, banner, print }
})

// Each boot lands once, in story time, so the trail also works when dragging backwards.
const tracks = [
  [0.32, 4.79, 0.29], [0.22, 5.19, 0.68], [0.69, 5.24, 1.13],
  [0.98, 5.56, 1.43], [1.39, 5.36, 1.75], [1.74, 5.51, 1.89],
  [2.07, 5.16, 2.31], [2.48, 5.03, 2.51], [2.46, 4.58, 2.88],
]

export function Tranquility({ position }: { position: RefObject<number> }) {
  const { panel, stand, prism, array, banner, print } = equipment()
  const trail = useRef<Group>(null)
  const pole = useRef<Group>(null)
  const reflector = useRef<Group>(null)
  useFrame(() => {
    const t = position.current
    trail.current!.children.forEach((boot, i) => { boot.visible = t >= 1.22 + i * 0.09 })
    pole.current!.visible = t >= 2.02
    pole.current!.rotation.x = 1.55 * ramp(t, 3.24, 3.52)
    reflector.current!.visible = t >= 2.32
  })
  return (
    <>
      <Part id="tracks" labelAt={[0.75, 0.19, 5.2]}>
        <group ref={trail}>
          {tracks.map(([x, z, turn]) => (
            <group key={x} position={[x, 0, z]} rotation-y={turn}>
              <Built parts={print} looks={soil} castShadow={false} />
            </group>
          ))}
        </group>
      </Part>
      <group ref={pole} position={[3.2, 0, 3.35]} rotation={[0, 0.29, 0, 'YXZ']}>
        <Built parts={banner} looks={looks} />
      </group>
      <group ref={reflector} position={[2.95, 0, 5.56]} rotation-y={0.32}>
        <Part id="reflector" labelAt={[0, 0.63, 0]}>
          <Contact at={[0, 0.008, 0]} size={[1, 1]} />
          <Built parts={stand} looks={looks} />
          <group position={[0, 0.24, 0]} rotation-x={0.55}>
            <Built parts={panel} looks={looks} />
            <BuiltMany parts={prism} copies={array} looks={looks} castShadow={false} />
          </group>
        </Part>
      </group>
    </>
  )
}

/** Exhaust sends dust out in a low sheet. In vacuum the grains follow arcs without billowing. */
export function Dust({ position }: { position: RefObject<number> }) {
  const dust = useRef<InstancedMesh>(null)
  const grains = useMemo(() => {
    const random = seeded(47)
    return Array.from({ length: 620 }, () => {
      const a = random() * Math.PI * 2
      return { x: Math.cos(a), z: Math.sin(a), reach: 3 + random() * 5, phase: random(), height: 0.07 + random() * 0.32 }
    })
  }, [])
  const matrix = useMemo(() => new Matrix4(), [])
  useFrame(() => {
    const t = position.current
    const force = ramp(t, 0.06, 0.69) * (1 - ramp(t, 0.84, 0.98))
    const mesh = dust.current!
    mesh.visible = force > 0
    if (!mesh.visible) return
    grains.forEach(({ x, z, reach, phase, height }, i) => {
      const u = (phase + t * 9) % 1
      const d = 0.65 + u * reach
      const r = 0.036 * force * Math.sin(Math.PI * u)
      matrix.makeScale(r, r * 0.57, r).setPosition(x * d, 4 * u * (1 - u) * height, z * d)
      mesh.setMatrixAt(i, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={dust} args={[undefined, undefined, grains.length]} frustumCulled={false} raycast={() => null}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#d4cfc5" transparent opacity={0.56} depthWrite={false} />
    </instancedMesh>
  )
}
