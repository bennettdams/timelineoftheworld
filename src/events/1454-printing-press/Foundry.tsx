import { Glow } from '../../scene/Glow'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, DoubleSide, type Group, type Mesh, type Texture } from 'three'
import { cachedModel } from '../../scene/model'
import { Paint, Part } from '../../scene/Part'
import { Built, Contact } from '../../scene/Surface'
import * as models from './models'
import { LOOKS } from './models'
import { castingAt, ladleAt, MOULD, POT } from './story'
import { drawLetter } from './type'

const buildFoundry = cachedModel(() => ({ bench: models.foundry(), left: models.mould(-1), right: models.mould(1), ladle: models.ladle() }))
/** Brighter than white, so that it glows in the finished picture. */
const MOLTEN = new Color(1.5, 0.36, 0.05)

/** One letter on its way from a steel punch to a piece of type. */
export function Foundry({ position, letter }: { position: RefObject<number>; letter: string }) {
  const built = useMemo(buildFoundry, [])
  const texture = useMemo(() => drawLetter(letter), [letter])
  useEffect(() => () => texture.dispose(), [texture])
  const halves = useRef<(Group | null)[]>([])
  const ladle = useRef<Group>(null)
  const metal = useRef<Mesh>(null)
  const stream = useRef<Mesh>(null)
  const cast = useRef<Group>(null)

  useFrame(() => {
    const p = position.current
    const { pour, open, show, full } = castingAt(p)
    halves.current.forEach((half, i) => { half!.position.x = (i ? 1 : -1) * (0.012 + open * 0.16) })
    const { bowl, yaw, tilt } = ladleAt(p)
    ladle.current!.position.set(...bowl)
    ladle.current!.rotation.set(0, yaw, tilt, 'ZYX')
    metal.current!.visible = full
    stream.current!.visible = pour > 0.6
    cast.current!.visible = show > 0.01
    // It rises out of the mould and turns its face to the viewer.
    cast.current!.position.set(MOULD[0], MOULD[1] + 0.14 + show * 0.62, MOULD[2] + show * 0.18)
    cast.current!.rotation.x = show * 1.2
  })

  return (
    <Part id="casting" labelAt={[3.9, 1.85, 1.1]}>
      <Contact at={[4.05, 0.02, 0.92]} size={[2.6, 1.7]} />
      <Contact at={[POT[0], 0.02, POT[2]]} size={[1.8, 1.7]} />
      <Built parts={built.bench} looks={LOOKS} />
      {/* The punch is a mirror image, the matrix struck with it reads the right way round. */}
      <group position={[3.42, 1.2, 1.22]} rotation-x={-0.2}><Glyph texture={texture} color="#3b3945" mirrored /></group>
      <group position={[3.74, 1.2, 1.22]} rotation-x={-0.2}><Glyph texture={texture} color="#6d2f1f" /></group>

      <mesh position={[POT[0] + 0.03, POT[1] + 0.03, POT[2]]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.28, 24]} /><meshBasicMaterial color={MOLTEN} /></mesh>
      <Glow at={[POT[0] + 0.03, POT[1] + 0.06, POT[2]]} size={0.98} color="#ff9a38" opacity={0.52} />
      <pointLight position={[POT[0], POT[1] + 0.18, POT[2]]} intensity={0.85} distance={1.7} color="#ff8629" />
      <group position={[POT[0] + 0.03, 0.25, POT[2] + 0.51]}>
        {[-0.14, -0.065, 0.017, 0.108, 0.155].map((x, i) => (
          <mesh key={x} position={[x, i % 2 ? 0.088 : 0.022, 0]} rotation-z={x} scale={[0.072, i % 2 ? 0.166 : 0.084, 0.034]}>
            <sphereGeometry args={[1, 7, 5]} /><meshBasicMaterial color={i % 2 ? '#ee591e' : MOLTEN} />
          </mesh>
        ))}
        <pointLight color="#ff8522" intensity={1.18} distance={2.4} position={[0, 0.13, 0.27]} />
      </group>

      <group position={MOULD}>
        {([built.left, built.right]).map((half, i) => <group key={i} ref={(group) => { halves.current[i] = group }}><Built parts={half} looks={LOOKS} /></group>)}
      </group>
      <group ref={ladle}>
        <Built parts={built.ladle} looks={LOOKS} />
        <mesh ref={metal} rotation-x={-Math.PI / 2} position-y={0.018}><circleGeometry args={[0.095, 16]} /><meshBasicMaterial color={MOLTEN} /></mesh>
      </group>
      <mesh ref={stream} position={[MOULD[0], MOULD[1] + 0.37, MOULD[2]]}><cylinderGeometry args={[0.014, 0.01, 0.24, 8]} /><meshBasicMaterial color={MOLTEN} /></mesh>
      <group ref={cast}>
        <mesh castShadow><boxGeometry args={[0.24, 0.3, 0.26]} /><Paint color="#c3c4d4" material="iron" /></mesh>
        <group position-y={0.15} rotation-x={-Math.PI / 2}><group position-z={-0.05}><Glyph texture={texture} color="#4a4858" mirrored /></group></group>
      </group>
    </Part>
  )
}

function Glyph({ texture, color, mirrored = false }: { texture: Texture; color: string; mirrored?: boolean }) {
  return (
    <mesh position-z={0.056} scale={[mirrored ? -0.24 : 0.24, 0.24, 1]} raycast={() => null}>
      <planeGeometry />
      <meshBasicMaterial map={texture} color={color} transparent alphaTest={0.1} side={DoubleSide} />
    </mesh>
  )
}
