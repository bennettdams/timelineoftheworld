import { useMemo } from 'react'
import { BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DodecahedronGeometry, Matrix4, RepeatWrapping } from 'three'
import { drawCoastlines } from '../../scene/coastlines'
import { build } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { NOISE, noiseTexture } from '../../scene/noise'
import { BuiltMany, Surface } from '../../scene/Surface'
import { bumps, landscape } from '../../scene/terrain'

const stone = { rock: { material: 'regolith' as const, tint: '#77757b', tile: 1 } }
const ground = { tint: '#acaab0', tile: 1, material: 'regolith' } as const

const plain = cachedModel(() => {
  const random = seeded(720)
  const pits = [
    [-6.4, 1, 2.1], [6.8, 1.8, 1.7], [-2.4, 6, 0.63], [5.8, 6, 0.76], [0.2, -8, 2.9],
    [-10, -6.5, 3.4], [3.8, -4.7, 0.93], [-5, 5, 1.1], [3.8, 3.9, 0.52],
  ]
  function height(x: number, z: number) {
    const d = Math.hypot(x, z)
    const rough = ramp(d, 6.7, 11)
    const hills = ramp(d, 12, 45)
    let y = rough * (0.33 * bumps(x, z) + 0.14 * bumps(2 * x, 2 * z) + 0.04 * bumps(6 * x, 6 * z))
    y += hills * (1.7 + 1.64 * bumps(0.61 * x, 0.57 * z) + 0.78 * bumps(x, z))
    for (const [cx, cz, r] of pits) {
      const t = Math.hypot(cx - x, cz - z) / r
      if (t < 1.4) y += r * (0.1 * (1 - ramp(t, 0.88, 1.4)) - 0.35 * (1 - ramp(t, 0.16, 0.94)))
    }
    return y
  }
  const land = landscape({ size: 25, divisions: 228, reach: 105, height, tile: 1 })
  const pos = land.getAttribute('position')
  const colors = land.getAttribute('color')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const value = 0.86 + 0.13 * bumps(x, z) + 0.06 * bumps(5 * x, 5 * z) + 0.09 * random() + Math.min(0, pos.getY(i)) * 0.46
    colors.setXYZ(i, value, value, value * 1.04)
  }
  const rocks = build(stone, k => k.shape('rock', new DodecahedronGeometry(1)))
  const copies: Matrix4[] = []
  for (let i = 0; i < 1450; i++) {
    const angle = 2 * Math.PI * random()
    const d = 0.5 + random() * 25
    const x = Math.cos(angle) * d
    const z = Math.sin(angle) * d
    if (z > 3.5 && z < 7 && x > -1 && x < 3.6) continue
    const size = 0.014 + random() ** 5 * (d < 5 ? 0.07 : d < 8 ? 0.22 : 0.52)
    const matrix = new Matrix4().makeRotationY(angle * 7).multiply(new Matrix4().makeRotationX(angle))
    matrix.premultiply(new Matrix4().makeScale(size * (0.74 + random() * 1.13), size * (0.32 + random() * 0.59), size))
    copies.push(matrix.setPosition(x, height(x, z) - size * 0.07, z))
  }
  return { land, rocks, copies }
})

const stars = cachedModel(() => {
  const random = seeded(11)
  const points = []
  const colors = []
  const color = new Color('#bcd5ff')
  for (let i = 0; i < 10800; i++) {
    const a = random() * Math.PI * 2
    const y = random() * 2 - 1
    const r = Math.sqrt(1 - y * y)
    points.push(430 * Math.cos(a) * r, 430 * y, 430 * Math.sin(a) * r)
    const brightness = 0.07 + random() ** 4 * 0.8
    colors.push(color.r * brightness, color.g * brightness, color.b * brightness)
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    .setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
})

const atlas = cachedModel(() => {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  drawCoastlines(ctx)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  return texture
})

export function Earth() {
  const uniforms = useMemo(() => ({ atlas: { value: atlas() }, uNoise: { value: noiseTexture() } }), [])
  return (
    <mesh rotation={[0.14, 0.67, -0.33]} raycast={() => null}>
      <sphereGeometry args={[1, 64, 48]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
          varying vec3 n, p;
          varying vec2 coord;
          void main(){
            n = normalMatrix * normal;
            p = normal;
            coord = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }`}
        fragmentShader={`
          ${NOISE}
          uniform sampler2D atlas;
          varying vec3 n, p;
          varying vec2 coord;
          void main(){
            vec3 normal = normalize(n);
            float day = smoothstep(-.16, .6, dot(normal, normalize(vec3(-.86,.52,.33))));
            vec3 sea = vec3(.022, .21, .64);
            vec3 land = mix(vec3(.12,.37,.31), vec3(.71,.55,.31), smoothstep(.34,.68,fbm(p*3.)));
            vec3 globe = mix(sea, land, texture2D(atlas, coord).r);
            vec3 curl = p * vec3(3.,7.,3.) + fbm(p*3.) * 2.;
            float cloud = smoothstep(.47, .67, fbm(curl) + .17*(fbm(curl*4.)-.5));
            globe = mix(globe, vec3(.95), max(cloud,smoothstep(.87,.98,abs(p.y))));
            float rim = pow(1.-max(0.,dot(normal,normalize(vec3(.15,-.17,1.)))), 3.);
            gl_FragColor = vec4(globe*(.038 + .96*day) + vec3(.28,.65,1.)*rim*(.25+day), 1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}

export function Space() {
  return (
    <>
      <mesh raycast={() => null}>
        <sphereGeometry args={[540, 20, 12]} />
        <meshBasicMaterial color="#050816" fog={false} side={BackSide} />
      </mesh>
      <points geometry={stars()} raycast={() => null}>
        <pointsMaterial size={1.4} sizeAttenuation={false} fog={false} vertexColors />
      </points>
    </>
  )
}

export function Moon() {
  const { land, rocks, copies } = plain()
  return (
    <>
      <Space />
      <group position={[-45, 47, -306]} scale={19}><Earth /></group>
      <mesh geometry={land} receiveShadow raycast={() => null}>
        <Surface look={ground} />
      </mesh>
      <BuiltMany parts={rocks} copies={copies} looks={stone} />
    </>
  )
}
