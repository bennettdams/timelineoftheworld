import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { NOISE, noiseTexture } from './noise'

type Vector = [number, number, number]
type Puff = { age: number; at: Vector; drift: Vector; size: number; seed: number; far: number }

type Props = {
  /** Puffs per second. 0 stops new ones, and existing ones fade out. */
  rate: number
  playing: boolean
  /** Where the next puff appears and how it drifts. */
  emit: () => { at: Vector; drift: Vector; size: number }
  life?: number
  color?: string
  /** How thick the smoke is, from 0 to 1. */
  density?: number
  /** How much a puff grows during its life. */
  spread?: number
  /** Starts as a bright flash, for gunfire. */
  flash?: boolean
}

const MAX = 160
const SUN = new Vector3(0.45, 0.8, 0.4).normalize()

/** Smoke and steam: soft clouds that billow, grow and thin out. */
export function Puffs({ rate, playing, emit, life = 2.4, color = '#e9e4dc', density = 0.5, spread = 2.6, flash = false }: Props) {
  const puffs = useRef<Puff[]>([])
  const due = useRef(0)

  const { geometry, material, place, look } = useMemo(() => {
    const plane = new PlaneGeometry(2, 2)
    const geometry = new InstancedBufferGeometry()
    geometry.index = plane.index
    geometry.setAttribute('position', plane.getAttribute('position'))
    const place = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
    const look = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4)
    geometry.setAttribute('aPlace', place) // x, y, z, size
    geometry.setAttribute('aLook', look) // opacity, seed, age, flash
    geometry.instanceCount = 0
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: UniformsUtils.merge([UniformsLib.fog, { uColor: { value: new Color() }, uSun: { value: new Vector3() }, uNoise: { value: null } }]),
      vertexShader: /* glsl */ `
        attribute vec4 aPlace, aLook;
        varying vec2 vAt;
        varying vec4 vLook;
        varying vec3 vSun;
        uniform vec3 uSun;
        #include <fog_pars_vertex>
        void main() {
          vAt = position.xy;
          vLook = aLook;
          vSun = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
          vec4 mvPosition = modelViewMatrix * vec4(aPlace.xyz, 1.0);
          mvPosition.xy += position.xy * aPlace.w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt;
        varying vec4 vLook;
        varying vec3 vSun;
        uniform vec3 uColor;
        #include <common>
        #include <fog_pars_fragment>
        ${NOISE}
        void main() {
          float r = length(vAt);
          if (r > 1.0) discard;
          vec3 q = vec3(vAt * 1.5, vLook.y * 17.0 + vLook.z * 0.35);
          float cloud = fbm(q + fbm(q * 1.7) * 0.8);
          float body = smoothstep(1.0, 0.1, r + (0.5 - cloud) * 1.15);
          float alpha = body * vLook.x;
          if (alpha < 0.004) discard;
          // Lit like a lumpy ball, darker on the side away from the sun.
          vec3 n = normalize(vec3(vAt + (cloud - 0.5) * 0.9, sqrt(max(0.0, 1.0 - r * r)) + 0.25));
          float light = 0.62 + 0.5 * max(dot(n, vSun), 0.0) + (cloud - 0.5) * 0.35;
          vec3 color = uColor * light;
          float burst = vLook.w * smoothstep(0.95, 0.0, r);
          color = mix(color, vec3(9.0, 4.6, 1.5) * (0.4 + cloud), burst);
          gl_FragColor = vec4(color, max(alpha, burst * 0.95));
          #include <fog_fragment>
        }`,
    })
    material.uniforms.uSun.value.copy(SUN)
    material.uniforms.uNoise.value = noiseTexture()
    return { geometry, material, place, look }
  }, [])
  useEffect(() => void material.uniforms.uColor.value.set(color), [material, color])
  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame(({ camera }, elapsed) => {
    const delta = playing ? Math.min(elapsed, 0.05) : 0
    // Nothing moves while paused, so leftover smoke would hang in the air.
    if (rate === 0 && !playing) puffs.current = []
    due.current += rate * delta
    while (due.current >= 1) {
      due.current -= 1
      if (puffs.current.length < MAX) puffs.current.push({ age: 0, seed: Math.random(), far: 0, ...emit() })
    }
    puffs.current = puffs.current.filter((puff) => (puff.age += delta) < life)
    const { x, y, z } = camera.position
    for (const puff of puffs.current) puff.far = (puff.at[0] - x) ** 2 + (puff.at[1] - y) ** 2 + (puff.at[2] - z) ** 2
    puffs.current.sort((a, b) => b.far - a.far)
    puffs.current.forEach(({ age, at, drift, size, seed }, i) => {
      const t = age / life
      const slowed = age * (1 - t * 0.4)
      place.setXYZW(i, at[0] + drift[0] * slowed, at[1] + drift[1] * slowed, at[2] + drift[2] * slowed, size * (0.7 + (spread - 0.7) * Math.sqrt(t)))
      look.setXYZW(i, density * Math.min(1, t * 9) * (1 - t) ** 1.3, seed, age, flash && age < 0.09 ? 1 : 0)
    })
    geometry.instanceCount = puffs.current.length
    place.needsUpdate = true
    look.needsUpdate = true
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} raycast={() => null} renderOrder={3} />
}
