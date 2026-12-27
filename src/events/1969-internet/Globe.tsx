import { useFrame, useThree } from '@react-three/fiber'
import { use, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, Matrix4, Object3D, Quaternion, SphereGeometry, Spherical, SRGBColorSpace, TubeGeometry,
  CatmullRomCurve3, Vector3, type Group, type InstancedMesh, type Mesh, type Points, type ShaderMaterial,
} from 'three'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { clamp01, ramp, seeded } from '../../scene/motion'
import { Part, SelectionContext } from '../../scene/Part'
import { Built, type SurfaceLook } from '../../scene/Surface'
import { TextSprite } from '../../scene/TextSprite'
import { coast } from './coast'
import { cities, labels, links, type Place } from './growth'
import { crowd, curveOf, LAND, network, RELAY, RELAY_HEIGHT, stops } from './routes'
import { CALIFORNIA, CAMERA, GROUND, HEADING, mix, onGlobe, place, poseAt, standing, TARGET } from './view'

type Clock = RefObject<number>
type Props = {
  /** Position in the story, from 0 to 6. */
  position: Clock
  playing: boolean
  ended: boolean
  /** Stands on the ground in California, in the same scale as the scene. */
  children: ReactNode
}
const center = new Vector3(...TARGET)
const home = new Spherical().setFromVector3(new Vector3(...CAMERA).sub(center))
const orbit = new Spherical()

/** Shared by everything on the globe, updated once per frame before the rest. */
type View = { radius: number; seconds: number }

export function Globe({ position, playing, ended, children }: Props) {
  const world = useRef<Group>(null)
  const california = useRef<Group>(null)
  const view = useRef<View>({ radius: GROUND, seconds: 0 })
  const shown = useRef({ time: position.current, pose: poseAt(position.current), from: poseAt(position.current), blend: 1, turn: 0 })
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  const left = useRef(new Spherical())

  useFrame(({ camera }, elapsed) => {
    const delta = Math.min(elapsed, 0.25)
    const now = shown.current
    // Playback and dragging are followed exactly. After a jump, the globe travels to its new place,
    // and a camera that was turned by hand returns, so that the new place is in the picture.
    const jumped = Math.abs(position.current - now.time) > 0.12
    if (jumped && still) camera.position.set(...CAMERA)
    else if (jumped) {
      now.from = now.pose
      now.blend = 0
      left.current.setFromVector3(camera.position.clone().sub(center))
    }
    now.time = position.current
    if (now.blend < 1) {
      now.blend = Math.min(1, now.blend + delta / 1.5)
      const { radius, phi, theta } = left.current
      const t = ramp(now.blend, 0, 1)
      orbit.set(radius + (home.radius - radius) * t, phi + (home.phi - phi) * t, theta + (home.theta - theta) * t)
      camera.position.setFromSpherical(orbit).add(center)
      camera.lookAt(center)
    }
    // Keep turning slowly when the story is over.
    now.turn = position.current < 6 ? 0 : now.turn + (playing && ended ? delta * 3.2 : 0)
    const target = poseAt(now.time)
    target.lon += now.turn
    now.pose = now.blend < 1 ? mix(now.from, target, ramp(now.blend, 0, 1)) : target
    const { current: group } = world
    view.current.radius = place(now.pose, group!.position, group!.quaternion)
    group!.scale.setScalar(view.current.radius)
    if (playing) view.current.seconds += delta
    // The machines shrink with the ground, and are gone once the country is in view.
    const near = ramp(now.pose.zoom, Math.log(14), Math.log(60))
    california.current!.visible = near > 0
    california.current!.scale.setScalar(Math.max(1e-6, near / GROUND))
  }, -1)

  const ground = useMemo(() => new Quaternion().setFromRotationMatrix(standing(CALIFORNIA, HEADING)), [])
  return (
    <>
      <Stars position={position} />
      <group ref={world}>
        <Earth view={view} />
        <group ref={california} position={onGlobe(CALIFORNIA)} quaternion={ground}>{children}</group>
        <Lines view={view} position={position} />
        <Stops view={view} position={position} />
        <Crowd position={position} />
        <Relay position={position} view={view} />
        <CableShip position={position} view={view} />
        <Constellation position={position} view={view} />
        {labels.map((label) => <Label key={label.text} {...label} position={position} view={view} />)}
      </group>
    </>
  )
}

const sphere = cachedModel(() => new SphereGeometry(1, 160, 100))
const LAYERS = 5

/** Shallow water along the coasts, on a deep blue sea. */
const sea = cachedModel(() => {
  const { landAt } = coast()
  const [width, height] = [1024, 512]
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const [deep, shallow, color] = [new Color('#2a4b93'), new Color('#4f8fc4'), new Color()]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      color.copy(deep).lerp(shallow, clamp01(landAt((x / width) * 360 - 180, 90 - (y / height) * 180) * 2.2)).convertLinearToSRGB()
      image.data.set([color.r * 255, color.g * 255, color.b * 255, 255], (y * width + x) * 4)
    }
  }
  ctx.putImageData(image, 0, 0)
  ctx.filter = 'none'
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
})

/** Lines of latitude and longitude, every 15 degrees. */
const graticule = cachedModel(() => {
  const points: number[] = []
  const add = (a: Place, b: Place) => points.push(...onGlobe(a, 1 - LAND + 0.001), ...onGlobe(b, 1 - LAND + 0.001))
  for (let lon = -180; lon < 180; lon += 15) for (let lat = -75; lat < 75; lat += 3) add([lon, lat], [lon, lat + 3])
  for (let lat = -75; lat <= 75; lat += 15) for (let lon = -180; lon < 180; lon += 3) add([lon, lat], [lon + 3, lat])
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
})

/** Land in a few thin layers, like a relief map cut from card. */
function Earth({ view }: { view: RefObject<View> }) {
  const { onSelect } = use(SelectionContext)
  const layers = useRef<Group>(null)
  const air = useRef<ShaderMaterial>(null)
  const airUniforms = useMemo(() => ({ uStrength: { value: 0 } }), [])
  const { texture } = coast()
  useFrame(() => {
    // Close up, the real proportion would be a cliff. Keep the edge low where the teleprinters stand.
    air.current!.uniforms.uStrength.value = 0.55 - 0.47 * ramp(view.current.radius, 12, 90)
    const thickness = Math.min(LAND, 0.32 / view.current.radius)
    layers.current!.children.forEach((layer, i) => layer.scale.setScalar(1 - thickness * (1 - i / LAYERS)))
  })
  return (
    <group rotation-y={-Math.PI / 2}>
      <group ref={layers}>
        <mesh geometry={sphere()} receiveShadow raycast={() => null}>
          <meshPhongMaterial map={sea()} specular="#32508c" shininess={22} />
        </mesh>
        {Array.from({ length: LAYERS }, (_, i) => (
          <mesh key={i} geometry={sphere()} receiveShadow raycast={() => null}>
            <meshPhongMaterial
              color={i === LAYERS - 1 ? '#5fa38f' : i === 0 ? '#3c7f86' : '#8cc3a0'}
              alphaMap={texture}
              alphaTest={0.4 + i * 0.045}
              alphaToCoverage
              specular="#10201c"
              shininess={6}
            />
          </mesh>
        ))}
      </group>
      <lineSegments geometry={graticule()} rotation-y={Math.PI / 2} raycast={() => null}>
        <lineBasicMaterial color="#cfe6ff" transparent opacity={0.13} depthWrite={false} />
      </lineSegments>
      {/* Stops the pointer from reaching lines on the far side. */}
      <mesh
        onPointerOver={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          if (event.delta < 6) onSelect(null)
        }}
      >
        <sphereGeometry args={[0.985, 48, 32]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <mesh scale={1.045} raycast={() => null}>
        <sphereGeometry args={[1, 64, 40]} />
        <shaderMaterial
          ref={air}
          uniforms={airUniforms}
          side={BackSide}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`
            varying vec3 vNormal; varying vec3 vView;
            void main() {
              vec4 at = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal); vView = normalize(-at.xyz);
              gl_Position = projectionMatrix * at;
            }`}
          fragmentShader={`
            uniform float uStrength; varying vec3 vNormal; varying vec3 vView;
            void main() {
              float edge = clamp(-dot(normalize(vNormal), normalize(vView)), 0.0, 1.0);
              gl_FragColor = vec4(vec3(0.42, 0.7, 1.0) * smoothstep(0.0, 0.4, edge) * uStrength, 1.0);
            }`}
        />
      </mesh>
    </group>
  )
}

const lineVertex = `
  attribute vec3 color; attribute float time; attribute float along;
  uniform float uWidth;
  varying vec3 vColor; varying float vTime; varying float vAlong; varying float vFacing;
  void main() {
    vColor = color; vTime = time; vAlong = along;
    vec4 at = modelViewMatrix * vec4(position + normal * uWidth, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-at.xyz)));
    gl_Position = projectionMatrix * at;
  }`
const lineFragment = `
  uniform float uTime; uniform float uSeconds; uniform float uStrength; uniform float uLit; uniform bool uGlow;
  varying vec3 vColor; varying float vTime; varying float vAlong; varying float vFacing;
  void main() {
    if (vTime > uTime) discard;
    // A bright tip while a line grows, then small pulses of traffic.
    float tip = 1.0 - smoothstep(0.0, 0.035, uTime - vTime);
    float pulse = smoothstep(0.86, 1.0, fract(vAlong * 3.2 - uSeconds * 0.42));
    vec3 lit = mix(vColor, vec3(1.0, 0.97, 0.86), clamp(max(tip, pulse * 0.85) + uLit * 0.45, 0.0, 1.0));
    if (uGlow) gl_FragColor = vec4(lit * pow(vFacing, 2.4) * (0.2 + tip * 0.6 + pulse * 0.22 + uLit * 0.3) * uStrength, 1.0);
    else gl_FragColor = vec4(lit * uStrength + (1.0 - uStrength) * vec3(0.17, 0.33, 0.48), 1.0);
    #include <colorspace_fragment>
  }`

function Lines({ view, position }: { view: RefObject<View>; position: Clock }) {
  const { selectedId } = use(SelectionContext)
  const { early, relay, atlantic, web, today } = network()
  const pick = useMemo(() => new TubeGeometry(new CatmullRomCurve3(curveOf(links.atlantic[0])), 48, 0.022, 5), [])
  const laid = useRef<Mesh>(null)
  // Before the cable is laid, there is nothing to point at.
  useFrame(() => {
    laid.current!.visible = position.current > links.atlantic[0].start
  })
  const shared = { view, position }
  return (
    <>
      <Line geometry={early} width={0.024} {...shared} />
      <Line geometry={relay} width={0.022} until={[3, 3.12]} {...shared} />
      <Part id="atlantic" labelAt={onGlobe([-38, 49], 1.03).toArray()}>
        <Line geometry={atlantic} width={0.05} lit={selectedId === 'atlantic'} {...shared} />
        <mesh ref={laid} geometry={pick}>
          <meshBasicMaterial visible={false} />
        </mesh>
      </Part>
      <Line geometry={web} width={0.022} lit={selectedId === 'cables'} {...shared} />
      <Line geometry={today} width={0.02} lit={selectedId === 'cables'} {...shared} />
    </>
  )
}

type LineProps = {
  geometry: BufferGeometry
  /** In scene units, whatever the size of the globe. */
  width: number
  lit?: boolean
  /** Fades out between these times. */
  until?: [number, number]
  view: RefObject<View>
  position: Clock
}

function Line({ geometry, width, lit = false, until, view, position }: LineProps) {
  const core = useRef<ShaderMaterial>(null)
  const glow = useRef<ShaderMaterial>(null)
  const group = useRef<Group>(null)
  const uniforms = useMemo(() => [false, true].map((isGlow) => ({
    uTime: { value: 0 }, uSeconds: { value: 0 }, uWidth: { value: 0 }, uStrength: { value: 1 }, uLit: { value: 0 }, uGlow: { value: isGlow },
  })), [])
  useFrame(() => {
    const strength = until ? 1 - ramp(position.current, ...until) : 1
    group.current!.visible = strength > 0
    // Full detail is only needed from afar. Lines slim down as they multiply.
    const thick = (width * (1 + (lit ? 0.35 : 0)) * (1 - 0.35 * ramp(position.current, 4, 5))) / view.current.radius
    ;[core, glow].forEach((material, i) => {
      const { uTime, uSeconds, uWidth, uStrength, uLit } = material.current!.uniforms
      uTime.value = position.current
      uSeconds.value = view.current.seconds
      uWidth.value = thick * (i ? 3.6 : 1)
      uStrength.value = strength
      uLit.value = lit ? 1 : 0
    })
  })
  return (
    <group ref={group}>
      <mesh geometry={geometry} raycast={() => null} frustumCulled={false}>
        <shaderMaterial ref={core} uniforms={uniforms[0]} vertexShader={lineVertex} fragmentShader={lineFragment} />
      </mesh>
      <mesh geometry={geometry} raycast={() => null} frustumCulled={false}>
        <shaderMaterial ref={glow} uniforms={uniforms[1]} vertexShader={lineVertex} fragmentShader={lineFragment} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  )
}

const helper = new Object3D()

function Stops({ view, position }: { view: RefObject<View>; position: Clock }) {
  const mesh = useRef<InstancedMesh>(null)
  const all = stops()
  useFrame(() => {
    const now = position.current
    const base = (0.066 - 0.028 * ramp(now, 4, 5)) / view.current.radius
    all.forEach(({ point, time }, i) => {
      // A new city lands with a small bounce.
      const age = clamp01((now - time) / 0.08)
      const size = age === 0 ? 0 : 1 + Math.sin(age * Math.PI) * 1.3
      helper.position.copy(point)
      helper.scale.setScalar(Math.max(1e-6, base * size))
      helper.updateMatrix()
      mesh.current!.setMatrixAt(i, helper.matrix)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, all.length]} raycast={() => null} frustumCulled={false}>
      <sphereGeometry args={[1, 14, 10]} />
      <meshBasicMaterial color="#fff3cf" />
    </instancedMesh>
  )
}

function Crowd({ position }: { position: Clock }) {
  const points = useRef<Points>(null)
  const pixels = useThree((state) => state.gl.getPixelRatio() * Math.min(1, state.size.height / 520))
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixels: { value: 1 } }), [])
  useFrame(() => {
    points.current!.visible = position.current > 4.5
    const { uTime, uPixels } = (points.current!.material as ShaderMaterial).uniforms
    uTime.value = position.current
    uPixels.value = pixels
  })
  return (
    <points ref={points} geometry={crowd()} raycast={() => null} frustumCulled={false}>
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        vertexShader={`
          attribute float time; attribute float size; uniform float uTime; uniform float uPixels; varying float vOn;
          void main() {
            vOn = smoothstep(time, time + 0.12, uTime);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = vOn * size * 4.6 * uPixels;
          }`}
        fragmentShader={`
          varying float vOn;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vec3(1.0, 0.82, 0.48) * (1.0 - smoothstep(0.1, 1.0, d)) * vOn, 1.0);
          }`}
      />
    </points>
  )
}

const metal = {
  hull: { tint: '#d95630', tile: 1, gloss: 0.25 },
  cream: { tint: '#ffe6bc', tile: 1, gloss: 0.22 },
  dark: { tint: '#27304f', tile: 1, gloss: 0.2 },
  panel: { tint: '#3f6fd0', tile: 1, gloss: 0.42 },
  gold: { tint: '#ffb43c', tile: 1, gloss: 0.42 },
} satisfies Record<string, SurfaceLook>

const satellite = cachedModel(() => build(metal, (kit) => {
  kit.drum('gold', 0.3, 0.3, 0.62, { segments: 20 })
  kit.drum('cream', 0.33, 0.33, 0.12, { at: [0, 0.3, 0], segments: 20 })
  // The dish points down, to the Earth.
  kit.drum('cream', 0.09, 0.4, 0.2, { at: [0, -0.47, 0], segments: 24 })
  kit.drum('dark', 0.03, 0.03, 0.3, { at: [0, -0.66, 0], segments: 8 })
  for (const side of [-1, 1]) {
    kit.box('cream', [0.24, 0.05, 0.05], { at: [side * 0.4, 0, 0] })
    for (let i = 0; i < 3; i++) kit.box('panel', [0.36, 0.03, 0.56], { at: [side * (0.7 + i * 0.4), 0, 0], turn: [0.5, 0, 0], bevel: 0.01 })
  }
}))

const ship = cachedModel(() => build(metal, (kit) => {
  // The bow points to +z.
  kit.box('hull', [0.62, 0.34, 1.7], { at: [0, 0.14, -0.1], bevel: 0.12 })
  kit.box('hull', [0.43, 0.34, 0.43], { at: [0, 0.14, 0.75], turn: [0, Math.PI / 4, 0], bevel: 0.08 })
  kit.box('dark', [0.64, 0.07, 1.72], { at: [0, 0.03, -0.1], bevel: 0.03 })
  kit.box('cream', [0.5, 0.3, 0.42], { at: [0, 0.44, 0.42], bevel: 0.05 })
  kit.box('cream', [0.56, 0.17, 0.3], { at: [0, 0.66, 0.44], bevel: 0.04 })
  kit.box('dark', [0.46, 0.07, 0.02], { at: [0, 0.68, 0.595], bevel: 0 })
  kit.drum('hull', 0.075, 0.09, 0.32, { at: [0, 0.72, 0.18], segments: 14 })
  // Coils of cable on deck, and the wheel at the stern that lets it out.
  for (const z of [-0.08, -0.46]) {
    kit.drum('gold', 0.2, 0.2, 0.18, { at: [0, 0.4, z], segments: 22 })
    kit.drum('dark', 0.08, 0.08, 0.2, { at: [0, 0.4, z], segments: 14 })
  }
  kit.ring('cream', 0.15, 0.04, { at: [0, 0.34, -0.97], turn: [0, Math.PI / 2, 0], segments: 20 })
}))

function Relay({ position, view }: { position: Clock; view: RefObject<View> }) {
  const body = useRef<Group>(null)
  const turn = useMemo(() => new Quaternion().setFromRotationMatrix(standing(RELAY, 0)), [])
  useFrame(() => {
    const now = position.current
    const size = ramp(now, 2.08, 2.24) * (1 - ramp(now, 3, 3.12))
    body.current!.visible = size > 0
    body.current!.scale.setScalar(Math.max(1e-6, (size * 0.62) / view.current.radius))
  })
  return (
    <group ref={body} position={onGlobe(RELAY, RELAY_HEIGHT + 0.03)} quaternion={turn}>
      <Part id="relay" hotspot labelAt={[0, 0.85, 0]} rotation-y={0.35}>
        <Built parts={satellite()} looks={metal} castShadow={false} />
      </Part>
    </group>
  )
}

/** Sails along the first transatlantic fibre-optic cable, exactly where the line is being drawn. */
function CableShip({ position, view }: { position: Clock; view: RefObject<View> }) {
  const body = useRef<Group>(null)
  const [cable] = links.atlantic
  const curve = useMemo(() => curveOf(cable), [cable])
  useFrame(() => {
    const now = position.current
    const size = ramp(now, 3.06, 3.14) * (1 - ramp(now, 3.96, 4.06))
    body.current!.visible = size > 0
    if (!size) return
    const at = clamp01((now - cable.start) / (cable.end - cable.start)) * (curve.length - 1)
    const i = Math.min(curve.length - 2, Math.floor(at))
    const up = new Vector3().copy(curve[i]).lerp(curve[i + 1], at - i)
    const ahead = new Vector3().subVectors(curve[Math.min(curve.length - 1, i + 2)], curve[Math.max(0, i - 1)])
    body.current!.position.copy(up)
    up.normalize()
    const side = new Vector3().crossVectors(up, ahead).normalize()
    body.current!.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, up, side.clone().cross(up)))
    body.current!.rotateZ(Math.sin(view.current.seconds * 1.7) * 0.06)
    body.current!.scale.setScalar((size * 0.62) / view.current.radius)
  })
  return (
    <group ref={body}>
      <Part id="ship" hotspot labelAt={[0, 1.2, 0]}>
        <group position-z={0.95}><Built parts={ship()} looks={metal} /></group>
      </Part>
    </group>
  )
}

const RINGS = 14
const PER_RING = 20
const orbiter = cachedModel(() => build(metal, (kit) => {
  kit.box('cream', [0.5, 0.18, 0.7], { bevel: 0 })
  kit.box('panel', [0.5, 0.05, 1.7], { at: [0, 0.1, -1.3], bevel: 0 })
}))

/** A swarm in low orbit. Every dot stands for about forty satellites. */
function Constellation({ position, view }: { position: Clock; view: RefObject<View> }) {
  const parts = orbiter()
  const group = useRef<Group>(null)
  const orbits = useMemo(() => {
    const random = seeded(53)
    return Array.from({ length: RINGS * PER_RING }, (_, i) => {
      const ring = Math.floor(i / PER_RING)
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (ring / RINGS) * Math.PI * 2)
      const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), ((ring % 4 === 3 ? 82 : 53) * Math.PI) / 180)
      return { plane: turn.multiply(tilt), start: ((i % PER_RING) / PER_RING + ring * 0.037) * Math.PI * 2, height: 1.115 + (ring % 3) * 0.018, late: random() * 0.24 }
    })
  }, [])
  useFrame(() => {
    const now = position.current
    group.current!.visible = now > 5.08
    if (now <= 5.08) return
    const spin = new Quaternion()
    const axis = new Vector3(0, 1, 0)
    orbits.forEach(({ plane, start, height, late }, i) => {
      const angle = start + view.current.seconds * 0.07
      helper.quaternion.copy(plane).multiply(spin.setFromAxisAngle(axis, angle))
      // In its own frame, a satellite flies along +x with the Earth below it.
      helper.position.set(0, 0, height).applyQuaternion(helper.quaternion)
      helper.rotateX(Math.PI / 2)
      helper.scale.setScalar(Math.max(1e-6, (0.085 * ramp(now, 5.08 + late, 5.2 + late)) / view.current.radius))
      helper.updateMatrix()
      for (const { children } of [group.current!.children[0]]) for (const mesh of children) (mesh as InstancedMesh).setMatrixAt(i, helper.matrix)
    })
    helper.quaternion.identity()
    for (const mesh of group.current!.children[0].children) (mesh as InstancedMesh).instanceMatrix.needsUpdate = true
  })
  const { selectedId } = use(SelectionContext)
  return (
    <group ref={group}>
      <Part id="constellation">
        {parts.map(({ name, geometry }) => (
          <instancedMesh key={name} args={[geometry, undefined, orbits.length]} frustumCulled={false} raycast={() => null}>
            <meshBasicMaterial color={selectedId === 'constellation' ? '#fff' : name === 'panel' ? '#8fc4ff' : '#f2f6ff'} />
          </instancedMesh>
        ))}
      </Part>
    </group>
  )
}

type LabelProps = { text: string; at: keyof typeof cities; from: number; to: number; position: Clock; view: RefObject<View> }

function Label({ text, at, from, to, position, view }: LabelProps) {
  const group = useRef<Group>(null)
  const point = useMemo(() => onGlobe(cities[at] as Place, 1.01), [at])
  const [spot, up] = useMemo(() => [new Vector3(), new Vector3()], [])
  useFrame(({ camera }) => {
    const size = ramp(position.current, from, from + 0.05) * (1 - ramp(position.current, to - 0.05, to))
    // Text is drawn on top of everything, so hide it on the far side of the globe.
    group.current!.getWorldPosition(spot)
    up.copy(point).transformDirection(group.current!.parent!.matrixWorld)
    group.current!.visible = size > 0 && up.dot(camera.position.clone().sub(spot).normalize()) > 0.1
    group.current!.scale.setScalar(Math.max(1e-6, size / view.current.radius))
  })
  return (
    <group ref={group} position={point}>
      <TextSprite text={text} size={0.4} position={[0, 0.36, 0]} background="#16224b" />
    </group>
  )
}

/** Evening air near the ground, and stars once the camera has left it. */
function Stars({ position }: { position: Clock }) {
  const mesh = useRef<Mesh>(null)
  const points = useRef<Points>(null)
  const geometry = useMemo(() => {
    const random = seeded(1969)
    const at = new Float32Array(900 * 3)
    for (let i = 0; i < 900; i++) {
      const y = random() * 2 - 1
      const angle = random() * Math.PI * 2
      const flat = Math.sqrt(1 - y * y)
      at.set([Math.cos(angle) * flat * 590, y * 590, Math.sin(angle) * flat * 590], i * 3)
    }
    return new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3))
  }, [])
  const uniforms = useMemo(() => ({ uSpace: { value: 0 } }), [])
  useFrame(() => {
    const space = ramp(position.current, 0.9, 1.25)
    ;(mesh.current!.material as ShaderMaterial).uniforms.uSpace.value = space
    points.current!.visible = space > 0
    ;(points.current!.material as { opacity?: number }).opacity = space * 0.8
  })
  return (
    <>
      <mesh ref={mesh} raycast={() => null} renderOrder={-2}>
        <sphereGeometry args={[620, 32, 24]} />
        <shaderMaterial
          side={BackSide}
          uniforms={uniforms}
          vertexShader={`
            varying float vHeight;
            void main() { vHeight = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
          fragmentShader={`
            uniform float uSpace; varying float vHeight;
            void main() {
              vec3 evening = mix(vec3(0.036, 0.061, 0.165), vec3(0.016, 0.026, 0.09), smoothstep(0.0, 0.5, vHeight));
              vec3 space = mix(vec3(0.013, 0.016, 0.062), vec3(0.024, 0.028, 0.1), smoothstep(-0.7, 0.4, vHeight));
              gl_FragColor = vec4(mix(evening, space, uSpace), 1.0);
              #include <colorspace_fragment>
            }`}
        />
      </mesh>
      <points ref={points} geometry={geometry} raycast={() => null} renderOrder={-1}>
        <pointsMaterial color="#dbe6ff" size={1.7} sizeAttenuation={false} transparent depthWrite={false} fog={false} />
      </points>
    </>
  )
}
