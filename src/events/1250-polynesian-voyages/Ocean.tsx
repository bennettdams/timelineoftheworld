import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { BackSide, BufferGeometry, Float32BufferAttribute, PlaneGeometry, type Group, type Mesh, type PointsMaterial, type ShaderMaterial } from 'three'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { OFFSET } from './canoe'

export type WaterView = {
  seconds: number
  course: number
  shift: number
  clouds: number
  dusk: number
  stars: number
  space: number
}

// The gradients below are painted directly in display colours.
const skyVertex = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`
export const MOON: [number, number, number] = [0.762, 0.111, -0.638]

const noise = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  const vec3 moon = vec3(${MOON.join(',')});
`

const skyFragment = /* glsl */ `
  varying vec3 direction;
  uniform float seconds, clouds, dusk, stars, space;
  ${noise}
  void main() {
    vec3 d = normalize(direction);
    float h = max(0., d.y);
    vec3 horizon = mix(vec3(1.,.58,.42),vec3(1.,.79,.52),dusk);
    vec3 sky = mix(horizon, mix(vec3(.33,.31,.55),vec3(.87,.51,.48),dusk),smoothstep(-.018,.072,h));
    sky = mix(sky, mix(vec3(.044,.094,.252),vec3(.23,.4,.67),dusk),smoothstep(.028,.21,h));
    sky = mix(sky,vec3(.024,.043,.144),smoothstep(.18,.6,h));
    vec2 p = d.xz / (h + .09) * vec2(2.,3.) + vec2(.032*seconds,0.);
    float billow = noise2(p)*.64 + noise2(p*2.7)*.25 + noise2(p*6.)*.11;
    float cover = smoothstep(.54,.65,billow) * smoothstep(.001,.022,h) * (1.-smoothstep(.01,.12,h)) * .54;
    sky = mix(sky,vec3(.29,.25,.46),cover);
    float r = length(d-normalize(moon));
    sky += vec3(.68,.53,.27) * (.65*exp(-r*18.) + .34*exp(-r*60.));
    sky = mix(sky,vec3(1.,.96,.79),1.-smoothstep(.023,.0245,r));
    vec3 cloud = mix(vec3(.14,.20,.35),vec3(.56,.61,.72),billow);
    sky = mix(sky,cloud,clouds);
    vec3 delta = d - normalize(vec3(1.,.048,0.));
    float dist = length(delta);
    float crossLight = exp(-abs(delta.y)*1200.-abs(delta.z)*90.) + exp(-abs(delta.z)*1200.-abs(delta.y)*68.);
    sky = mix(sky, vec3(.083,.136,.31), stars*.78);
    sky += vec3(1.,.84,.46)*stars*(exp(-dist*43.)*.86+crossLight+1.-smoothstep(.005,.007,dist));
    gl_FragColor = vec4(mix(sky,vec3(.036,.065,.17),space),1.);
  }
`

const seaVertex = /* glsl */ `
  varying vec3 point;
  uniform float seconds, clouds;
  void main() {
    point = position;
    float swell = cos(point.x*.82+seconds*1.35);
    point.y = swell * (.115+.12*clouds) + sin(point.z*1.1 + seconds + point.x*.5)*.064;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
  }
`
const seaFragment = /* glsl */ `
  varying vec3 point;
  uniform float seconds, course, shift, clouds, dusk;
  ${noise}
  void main() {
    vec2 p = point.xz;
    vec3 dir = normalize(point-cameraPosition);
    float far = smoothstep(13.,108.,length(p));
    float t = seconds;
    vec2 q = p+vec2(.75*t,.07*t);
    float ripple = noise2(q*vec2(1.25,4.6))*.68 + noise2(q*vec2(3.2,12.)-t*.45)*.32;
    float phase = p.x*.82+t*1.35;
    float swell = cos(phase + .23*sin(p.y*.74+t) + .4*ripple);
    float sheen = .45 + .18*swell + .2*sin(p.y*2.+t+p.x) + .41*(ripple-.5);
    vec3 deep = vec3(.017,.113,.246);
    vec3 crest = mix(vec3(.025,.405,.535), vec3(.16,.62,.68), dusk);
    vec3 sea = mix(deep,crest,smoothstep(.04,.96,sheen));
    sea = mix(sea, vec3(.21,.25,.45),far*.82);
    vec3 reflected = vec3(dir.x,-dir.y,dir.z);
    reflected.y += (ripple-.5)*.65 + .13*sin(phase);
    reflected.xz += vec2(ripple-.5)*.39;
    float glint = length(reflected-normalize(moon));
    sea += (1.-clouds)*mix(vec3(.86,.91,1.),vec3(1.,.71,.38),dusk)*(.44*exp(-glint*7.) + .67*(1.-smoothstep(.02,.085,glint))*(1.-far*.9));
    sea += vec3(.43,.26,.23) * exp(12.*dir.y) * (1.-clouds);
    // Long, pale breakers reveal the fixed direction of the swell.
    float stripe = smoothstep(.89,1.,swell);
    sea += vec3(.33,.56,.58)*stripe*(.10+clouds*.96 + .46*smoothstep(.62,.84,ripple))*(1.-far);
    sea += vec3(.26,.41,.42)*smoothstep(.754,.91,ripple)*(1.-clouds)*(.4+.55*sheen)*(1.-far);
    // Local coordinates of the two hulls, including when the visitor turns them.
    float c=cos(course), s=sin(course);
    vec2 local = mat2(c,-s,s,c)*(p-vec2(0.,shift));
    float x=local.x, z=abs(local.y)-${OFFSET};
    float shadow = (1.-smoothstep(3.,6.,abs(x)))*(1.-smoothstep(.2,1.22,abs(z)));
    sea *= 1.-.62*shadow;
    float wake = abs(z) - .54 - .055*(2.-x) + .12*sin(2.*x+t*4.) + .3*(ripple-.5);
    float foam = 1.-smoothstep(.025,.45,abs(wake));
    foam *= (1.-smoothstep(2.6,4.72,x))*smoothstep(-14.,-3.,x);
    sea = mix(sea,vec3(.73,.97,.97),foam*smoothstep(.35,.68,ripple));
    gl_FragColor = vec4(sea,1.);
  }
`

const water = cachedModel(() => {
  // Concentrate the wave mesh near the boat and stretch the last rows to the horizon.
  const g = new PlaneGeometry(2, 2, 184, 144).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  const spread = (t: number) => t * 26 + 330 * t ** 15
  for (let i = 0; i < p.count; i++) p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)))
  return g
})

const stars = cachedModel(() => {
  const rand = seeded(213)
  const positions: number[] = []
  const colors: number[] = []
  for (let i = 0; i < 14500; i++) {
    const a = rand() * 2 * Math.PI
    const h = rand() * 1.25 - 0.25
    const r = Math.sqrt(1 - h * h)
    if (h < 0.02 || Math.hypot(r * Math.cos(a) - 0.762, h - 0.111, r * Math.sin(a) + 0.638) < 0.033) continue
    positions.push(280 * r * Math.cos(a), 280 * h, 280 * r * Math.sin(a))
    const b = 0.12 + rand() ** 3 * 0.88
    colors.push(b, b, b)
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)).setAttribute('color', new Float32BufferAttribute(colors, 3))
})

export function Ocean({ view }: { view: RefObject<WaterView> }) {
  const sky = useRef<Group>(null)
  const sea = useRef<Mesh>(null)
  const skyPaint = useRef<ShaderMaterial>(null)
  const seaPaint = useRef<ShaderMaterial>(null)
  const field = useRef<PointsMaterial>(null)
  const uniforms = useMemo(() => ({
    seconds: { value: 0 }, clouds: { value: 0 }, dusk: { value: 0 },
    shift: { value: 0 }, course: { value: 0 }, stars: { value: 0 }, space: { value: 0 },
  }), [])
  useFrame(({ camera, size }) => {
    const now = view.current
    sea.current!.visible = !now.space
    for (const key of Object.keys(uniforms) as (keyof WaterView)[]) {
      skyPaint.current!.uniforms[key].value = now[key]
      seaPaint.current!.uniforms[key].value = now[key]
    }
    sky.current!.position.copy(camera.position)
    field.current!.opacity = (1 - now.clouds) * (1 - now.dusk * 0.94) * 0.82
    field.current!.size = Math.max(1.15, size.height / 355)
    sky.current!.rotation.y = -0.5 * ramp(now.space, 0, 1)
  })
  return (
    <>
      <group ref={sky}>
        <mesh raycast={() => null}>
          <sphereGeometry args={[480, 48, 32]} />
          <shaderMaterial ref={skyPaint} side={BackSide} vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} />
        </mesh>
        <points geometry={stars()} raycast={() => null}>
          <pointsMaterial ref={field} sizeAttenuation={false} transparent vertexColors depthWrite={false} fog={false} />
        </points>
      </group>
      <mesh ref={sea} geometry={water()} raycast={() => null}>
        <shaderMaterial ref={seaPaint} uniforms={uniforms} vertexShader={seaVertex} fragmentShader={seaFragment} />
      </mesh>
    </>
  )
}
