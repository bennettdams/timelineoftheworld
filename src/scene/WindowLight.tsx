import { useFrame } from '@react-three/fiber'
import { useMemo, type RefObject } from 'react'
import { DoubleSide, Vector2, type DirectionalLight } from 'three'
import { seeded } from './motion'

type Openings = {
  centres: number[]
  width: number
  height: number
  depth: number
  y: number
  crossbar: number
}

// Slice the lit air parallel to the window. Each slice is depth tested against
// the hall and people, so a figure in front of a shaft stays in silhouette.
const slices = 56
const vertexShader = `
  uniform vec2 slope;
  uniform float centreY;
  varying vec2 offset;
  varying float travel;
  varying float height;
  void main() {
    travel = (float(gl_InstanceID) + 0.5) * (9.5 / ${slices}.0);
    offset = position.xy;
    vec3 local = vec3(offset + slope * travel, travel);
    height = local.y + centreY;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local, 1.);
  }
`
const fragmentShader = `
  uniform vec2 halfSize;
  uniform float crossbar;
  uniform float depth;
  varying vec2 offset;
  varying float travel;
  varying float height;
  uniform float sunlit;
  uniform vec2 slope;
  void main() {
    // At the inner face of the wall the sill and lintel clip the light.
    vec2 inset = slope * depth * .5;
    vec2 aperture = halfSize - abs(inset);
    vec2 p = offset - inset;
    float penumbra = .024 + .017 * travel;
    vec2 edge = smoothstep(vec2(-penumbra), vec2(penumbra), aperture - abs(p));
    float bars = smoothstep(.0, penumbra + .065, abs(offset.x)) *
                 smoothstep(.0, penumbra + .06, abs(offset.y - crossbar));
    float beam = edge.x * edge.y * (.065 + .935 * bars);
    // A brighter core and fine streaks along the direction of the sunlight.
    float across = dot(offset, normalize(vec2(-slope.y, slope.x)));
    float core = exp(-48. * (across + .32) * (across + .32));
    float lanes = .5 + .5 * pow(abs(sin(across * 11.)), 4.);
    float glow = exp(-1.65 * dot(p, p * vec2(1., .52)) - travel * 1.4);
    float density = (beam * (.102 * lanes + .075 * core) * exp(-.144 * travel) + .16 * glow) * sunlit;
    gl_FragColor = vec4(1., .876, .59, density * smoothstep(0., .9, height));
  }
`

// Fixed seeds and the story clock keep the motes still on pause and repeatable on seek.
function dust(openings: Openings) {
  const random = seeded(170)
  const positions = []
  for (const x of openings.centres) {
    for (let i = 0; i < 80; i++) {
      positions.push(x + (random() - 0.4) * openings.width * 0.87, openings.y + (random() * 0.86 - 0.48) * openings.height, random() * 6.7)
    }
  }
  return new Float32Array(positions)
}

const drift = `
  uniform vec2 slope;
  uniform float seconds;
  varying float glint;
  void main() {
    float phase = float(gl_VertexID) * 2.4;
    vec3 mote = position;
    mote.xy += slope * position.z + .08 * vec2(sin(phase + seconds * .63), cos(phase + seconds * .41));
    vec4 view = modelViewMatrix * vec4(mote, 1.);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((37. + 16. * cos(phase)) / -view.z, 1., 5.);
    glint = smoothstep(.2, 1.6, mote.y) * (.44 + .34 * sin(phase + seconds * .94));
  }
`
const sparkle = `
  varying float glint;
  uniform float sunlit;
  void main() {
    float falloff = 1. - smoothstep(.05, .5, length(gl_PointCoord - .5));
    gl_FragColor = vec4(1., .96, .73, falloff * glint * sunlit);
  }
`


/** Back-wall windows facing +z. Use the same dimensions for the holes in
 * the masonry. The light must be behind the wall, pointing into the room. */
export function WindowLight({ openings, back, sun, strength, position, secondsAt }: {
  openings: Openings
  back: number
  sun: RefObject<DirectionalLight | null>
  strength: number
  position: RefObject<number>
  secondsAt: (p: number) => number
}) {
  const particles = useMemo(() => dust(openings), [openings])
  const uniforms = useMemo(() => ({
    seconds: { value: 0 },
    slope: { value: new Vector2() },
    sunlit: { value: 1 },
    centreY: { value: openings.y },
    halfSize: { value: new Vector2(openings.width / 2, openings.height / 2) },
    crossbar: { value: openings.crossbar },
    depth: { value: openings.depth },
  }), [openings])
  useFrame(() => {
    const source = sun.current
    if (!source) return
    const target = source.target.position
    const travel = target.z - source.position.z
    uniforms.slope.value.set(target.x - source.position.x, target.y - source.position.y).divideScalar(travel)
    uniforms.seconds.value = secondsAt(position.current)
    uniforms.sunlit.value = source.intensity / strength
  })
  return <>
    <points position-z={back} frustumCulled={false} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particles, 3]} />
      </bufferGeometry>
      <shaderMaterial transparent depthWrite={false} vertexShader={drift} fragmentShader={sparkle} uniforms={uniforms} />
    </points>
    {openings.centres.map(x => (
      <group key={x} position={[x, openings.y, back]}>
        <mesh position-z={-openings.depth + 0.01} raycast={() => null}>
          <planeGeometry args={[openings.width, openings.height]} />
          <meshBasicMaterial color="#fff9dc" fog={false} />
        </mesh>
        <instancedMesh args={[undefined, undefined, slices]} frustumCulled={false} raycast={() => null}>
          <planeGeometry args={[2.6, 3.3]} />
          <shaderMaterial transparent depthWrite={false} side={DoubleSide} forceSinglePass
            vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} />
        </instancedMesh>
      </group>
    ))}
  </>
}
