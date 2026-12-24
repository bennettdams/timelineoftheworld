import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type Ref } from 'react'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three'
import type { Parts } from '../../scene/kit'
import { seeded } from '../../scene/motion'
import { NOISE, noiseTexture } from '../../scene/noise'
import { Surface } from '../../scene/Surface'
import { LOOKS } from './looks'
import { ARM, CYLINDER, PIVOT_Y } from './models'

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vAt;
varying vec3 vNormalView;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vAt = world.xyz;
  vec4 view = viewMatrix * world;
  vView = -view.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * view;
}`
const HEAD = `varying vec2 vUv;\nvarying vec3 vAt;\nvarying vec3 vNormalView;\nvarying vec3 vView;\nuniform float uTime;\n${NOISE}`

function useShader(fragment: string, options: object = {}) {
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: HEAD + fragment, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uAmount: { value: 1 }, uNoise: { value: noiseTexture() } }, ...options }),
    [fragment],
  )
  useEffect(() => () => material.dispose(), [material])
  return material
}

/** The fire under the boiler: a few flames, one behind the other. */
export function Fire({ playing }: { playing: boolean }) {
  const material = useShader(
    /* glsl */ `
    void main() {
      vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
      float n = fbm(vec3(vUv.x * 5.0 + vAt.z * 9.0, vUv.y * 2.6 - uTime * 2.2, uTime * 0.6 + vAt.z * 5.0));
      float tongues = 0.45 + 0.75 * fbm(vec3(vUv.x * 6.0 + vAt.z * 13.0, uTime * 1.5, vAt.z * 3.0));
      float shape = (1.0 - p.y / tongues) * (1.0 - p.x * p.x) - (n - 0.32) * 1.2 * (0.3 + p.y);
      float body = smoothstep(0.0, 0.42, shape);
      vec3 color = mix(vec3(2.6, 0.32, 0.03), vec3(7.0, 2.7, 0.55), smoothstep(0.12, 0.75, shape));
      gl_FragColor = vec4(color * body, body);
    }`,
    { blending: AdditiveBlending, side: DoubleSide },
  )
  const plane = useMemo(() => new PlaneGeometry(1, 1), [])
  useFrame((_, elapsed) => {
    if (playing) material.uniforms.uTime.value += Math.min(elapsed, 0.05)
  })
  return [0.68, 0.84, 1, 1.14].map((z, i) => (
    <mesh key={z} geometry={plane} material={material} position={[(i % 2) * 0.05 - 0.02, 0.47 - i * 0.02, z]} scale={[0.88 - i * 0.07, 0.56 - i * 0.06, 1]} raycast={() => null} renderOrder={2} />
  ))
}

/** Burning coal on the grate. */
export function Embers({ parts, playing }: { parts: Parts; playing: boolean }) {
  const material = useShader(
    /* glsl */ `
    void main() {
      float heat = fbm(vAt * 7.0 + vec3(0.0, uTime * 0.12, uTime * 0.2));
      float cracks = smoothstep(0.4, 0.68, heat + 0.12 * sin(uTime * 2.0 + vAt.x * 9.0));
      vec3 color = mix(vec3(0.035, 0.015, 0.01), mix(vec3(1.5, 0.16, 0.02), vec3(5.5, 1.7, 0.25), smoothstep(0.55, 0.75, heat)), cracks);
      gl_FragColor = vec4(color, 1.0);
    }`,
    { transparent: false, depthWrite: true },
  )
  useFrame((_, elapsed) => {
    if (playing) material.uniforms.uTime.value += Math.min(elapsed, 0.05)
  })
  return parts.map(({ name, geometry }) => <mesh key={name} geometry={geometry} material={material} raycast={() => null} />)
}

/** Steam inside the cylinder. Stretch it from the bottom to the piston, and set `userData.amount`. */
export function SteamFill({ ref, playing }: { ref: Ref<Mesh>; playing: boolean }) {
  const geometry = useMemo(() => new CylinderGeometry(CYLINDER.radius - 0.03, CYLINDER.radius - 0.03, 1, 48, 1), [])
  const material = useShader(/* glsl */ `
    uniform float uAmount;
    void main() {
      float cloud = fbm(vec3(vAt.x * 2.6, vAt.y * 2.1 - uTime * 0.7, vAt.z * 2.6 + uTime * 0.15));
      cloud = mix(cloud, fbm(vAt * 6.0 - vec3(0.0, uTime * 1.2, 0.0)), 0.35);
      float facing = abs(dot(normalize(vNormalView), normalize(vView)));
      float alpha = uAmount * smoothstep(0.18, 0.72, cloud + uAmount * 0.12) * mix(0.35, 0.92, facing);
      gl_FragColor = vec4(vec3(0.86, 0.9, 0.93) * (0.62 + cloud * 0.6), alpha);
    }`)
  const own = useRef<Mesh>(null)
  useFrame((_, elapsed) => {
    if (playing) material.uniforms.uTime.value += Math.min(elapsed, 0.05)
    material.uniforms.uAmount.value = own.current!.userData.amount ?? 0
  })
  return (
    <mesh
      ref={(mesh) => {
        own.current = mesh
        if (typeof ref === 'function') ref(mesh)
        else if (ref) ref.current = mesh
      }}
      geometry={geometry}
      material={material}
      position={[-ARM, 0, 0]}
      raycast={() => null}
      renderOrder={2}
    />
  )
}

const DROPS = 150
const helper = new Object3D()
const UP = new Vector3(0, 1, 0)

/** The jet of cold water. The group's `userData.height` says how high it reaches. */
export function Spray({ ref, playing }: { ref: { current: Group | null }; playing: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const time = useRef(0)
  const drops = useMemo(() => {
    const random = seeded(5)
    return Array.from({ length: DROPS }, () => ({ turn: random() * 6.28, reach: Math.sqrt(random()) * 0.62, start: random(), top: 0.62 + random() * 0.38, size: 0.6 + random() * 0.9 }))
  }, [])
  const direction = useMemo(() => new Vector3(), [])
  useFrame((_, elapsed) => {
    if (playing) time.current += Math.min(elapsed, 0.05) * 1.9
    const height = (ref.current?.userData.height as number) ?? 0
    drops.forEach(({ turn, reach, start, top, size }, i) => {
      const t = (time.current + start) % 1
      const rise = 4 * t * (1 - t)
      helper.position.set(Math.cos(turn) * reach * t, rise * height * top, Math.sin(turn) * reach * t)
      direction.set(Math.cos(turn) * reach, 4 * (1 - 2 * t) * height * top, Math.sin(turn) * reach).normalize()
      helper.quaternion.setFromUnitVectors(UP, direction)
      helper.scale.set(size, size * (1 + Math.abs(1 - 2 * t) * 5), size)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <group ref={ref} position={[-ARM, CYLINDER.bottom + 0.06, 0]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, DROPS]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[0.013, 6, 5]} />
        <meshStandardMaterial color="#d6ecf5" roughness={0.05} emissive="#8fc3dc" emissiveIntensity={0.35} />
      </instancedMesh>
    </group>
  )
}

/** Water falling from the spout into the trough. */
export function Stream({ ref, playing }: { ref: Ref<Mesh>; playing: boolean }) {
  const geometry = useMemo(() => {
    const fall = new CatmullRomCurve3([[0, 0, 0], [0.16, -0.03, 0], [0.32, -0.16, 0], [0.43, -0.38, 0], [0.49, -0.64, 0]].map(([x, y, z]) => new Vector3(x, y, z)))
    const tube = new TubeGeometry(fall, 30, 0.1, 14)
    return tube.scale(1, 1, 1.25)
  }, [])
  const material = useShader(/* glsl */ `
    void main() {
      float flow = fbm(vec3(vUv.y * 9.0, vUv.x * 2.4 - uTime * 3.2, 1.0));
      float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vView)));
      vec3 color = mix(vec3(0.16, 0.24, 0.27), vec3(0.86, 0.93, 0.96), smoothstep(0.42, 0.78, flow + rim * 0.3));
      gl_FragColor = vec4(color, 0.5 + 0.45 * smoothstep(0.35, 0.75, flow + rim * 0.35));
    }`)
  useFrame((_, elapsed) => {
    if (playing) material.uniforms.uTime.value += Math.min(elapsed, 0.05)
  })
  return <mesh ref={ref} geometry={geometry} material={material} raycast={() => null} renderOrder={2} />
}

const PITCH = 0.112

type ChainProps = {
  side: 1 | -1
  parts: Parts<keyof typeof LOOKS>
  /** Height of the loose end. */
  end: { current: number }
  /** Tilt of the beam. The chain is fixed to the top of the arch head and lies on it. */
  length: number
  visible: boolean
}

/** A real chain. It hangs straight down and wraps around the arch head as the beam tips. */
export function Chain({ side, parts, end, length, visible }: ChainProps) {
  const mesh = useRef<InstancedMesh>(null)
  const count = Math.round(length / PITCH)
  const place = () => {
    for (let i = 0; i < count; i++) {
      const y = end.current + (i + 0.5) * PITCH
      const above = Math.max(0, (y - PIVOT_Y) / (ARM + 0.03))
      const x = side * Math.cos(above) * (ARM + 0.03)
      helper.position.set(x, above > 0 ? PIVOT_Y + Math.sin(above) * (ARM + 0.03) : y, 0)
      helper.rotation.set(0, 0, side * above)
      helper.scale.setScalar(1)
      if (i % 2) helper.rotateY(Math.PI / 2)
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    }
    mesh.current!.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(place)
  useFrame(place)
  return (
    <instancedMesh ref={mesh} args={[parts[0].geometry, undefined, count]} frustumCulled={false} visible={visible} castShadow>
      <Surface look={LOOKS.iron} />
    </instancedMesh>
  )
}
