import { useState } from 'react'
import { Object3D } from 'three'
import { Glow } from '../../scene/Glow'
import { searchlight } from './models'

// The lamp and its beam share a local +z axis. At street level the cone
// reaches the gap in the wall. Soften its edges from every camera angle.
const angle = 0.145
const length = 11
const beam = `
  varying float reach;
  varying vec3 facing;
  varying vec3 eye;
  void main() {
    reach = uv.y;
    facing = normalMatrix * normal;
    vec4 view = modelViewMatrix * vec4(position, 1.);
    eye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`
const haze = `
  varying float reach;
  varying vec3 facing;
  varying vec3 eye;
  void main() {
    float chord = max(0., dot(normalize(facing), normalize(eye)));
    float fade = (1. - smoothstep(.82, 1., reach)) * exp(-1.55 * reach);
    gl_FragColor = vec4(1., .9, .65, .48 * chord * chord * fade);
  }
`

export function Searchlight() {
  const [target] = useState(() => new Object3D())
  return (
    <group position={searchlight.at} rotation={searchlight.turn}>
      <primitive object={target} position-z={12} />
      <spotLight target={target} intensity={545} angle={angle} penumbra={0.55} distance={17} color="#ffe6aa" />
      <mesh position-z={0.41} raycast={() => null}>
        <circleGeometry args={[0.305, 18]} />
        <meshBasicMaterial color="#fffacd" />
      </mesh>
      <Glow at={[0, 0, 0.43]} size={2.2} color="#ffd482" opacity={0.8} />
      <mesh position-z={0.42 + length / 2} rotation-x={Math.PI / 2} raycast={() => null}>
        <cylinderGeometry args={[0.29 + length * Math.tan(angle), 0.29, length, 32, 1, true]} />
        <shaderMaterial transparent depthWrite={false} vertexShader={beam} fragmentShader={haze} />
      </mesh>
    </group>
  )
}
