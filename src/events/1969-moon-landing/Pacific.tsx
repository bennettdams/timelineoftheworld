import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { DoubleSide, LineCurve3, PlaneGeometry, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import type { OrbitControls } from 'three-stdlib'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { clamp01, ramp } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built } from '../../scene/Surface'
import { Water } from '../../scene/Water'
import { looks } from './eagle'
import { capsule } from './Flight'
import { Clouds } from './Launch'

const fabric = {
  orange: { material: 'linen' as const, tint: '#f45124', tile: 1, side: DoubleSide },
  ivory: { material: 'linen' as const, tint: '#fff8df', tile: 1, side: DoubleSide },
  line: { tint: '#514c49', tile: 1 },
}
const recovery = cachedModel(() => {
  const canopy = build(fabric, k => {
    for (let i = 0; i < 16; i++) {
      const turn = i * Math.PI / 8
      k.lathe(i % 2 ? 'ivory' : 'orange', [[1.52, 0], [1.46, 0.53], [1.18, 1], [0.71, 1.31], [0.15, 1.43]],
        { segments: 4, arc: [turn, Math.PI / 8] })
      if (i % 2 === 0) k.tube('line', new LineCurve3(new Vector3(0, -4.85, 0),
        new Vector3(1.51 * Math.sin(turn), 0, 1.51 * Math.cos(turn))), 0.012, { segments: 1, sides: 5 })
    }
  })
  const ocean = new PlaneGeometry(180, 180).rotateX(-Math.PI / 2)
  return { canopy, ocean }
})

export function Pacific({ position, playing }: { position: RefObject<number>; playing: boolean }) {
  const { canopy, ocean } = recovery()
  const craft = useRef<Group>(null)
  const chutes = useRef<Group>(null)
  const foam = useRef<Mesh>(null)
  const spray = useRef<MeshBasicMaterial>(null)
  const previous = useRef(1)
  useFrame(({ controls, camera }) => {
    const t = clamp01((position.current - 5.64) / 0.36)
    const drop = Math.max(0, 1 - t / 0.72)
    const after = ramp(t, 0.72, 1)
    if (controls) {
      // Follow the capsule down and ease in as the canopies settle on the water.
      const focus = (controls as OrbitControls).target
      const zoom = 1 - 0.48 * after
      camera.position.sub(focus).multiplyScalar(zoom / previous.current)
      focus.y = 4.2 - 0.96 * ramp(t, 0, 0.7) - 2.19 * after
      camera.position.add(focus)
      camera.lookAt(focus)
      previous.current = zoom
    }
    craft.current!.position.set(drop * -1.7, drop * 3.27 - 0.24 * ramp(t, 0.71, 0.77) + 0.1 * Math.sin(10 * after), 0)
    craft.current!.rotation.z = 0.1 * Math.sin(t * 11) - 0.19 * after
    chutes.current!.scale.y = 1 - 0.41 * after
    chutes.current!.rotation.x = -1.57 * after
    chutes.current!.position.y = 1.22 - 0.95 * after
    chutes.current!.scale.z = 1 - 0.91 * after
    foam.current!.visible = t > 0.71
    foam.current!.scale.setScalar(0.59 + 3.7 * after)
    spray.current!.opacity = 0.93 - 0.79 * after
  }, -2)
  return (
    <>
      <Clouds />
      <group rotation-y={0.434}>
        <Water geometry={ocean} color="#2586a8" playing={playing} ripples={0.46} detail={1.6} />
        <mesh ref={foam} rotation-x={-Math.PI / 2} position-y={0.021}>
          <ringGeometry args={[0.91, 1, 60]} />
          <meshBasicMaterial ref={spray} color="#e5faff" transparent />
        </mesh>
        <group ref={craft}>
          <Part id="columbia" hotspot labelAt={[1.61, 0.85, 0]}>
            <Built parts={capsule()} looks={looks} />
          </Part>
          <group ref={chutes} position-y={1.22}>
            {[-1, 0, 1].map(side => (
              <group key={side} rotation={[side ? 0.14 : -0.46, 0, -0.52 * side]}>
                <group position-y={4.85}><Built parts={canopy} looks={fabric} /></group>
              </group>
            ))}
          </group>
        </group>
      </group>
    </>
  )
}
