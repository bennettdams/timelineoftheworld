import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { MeshStandardMaterial, type BufferGeometry } from 'three'

type Props = {
  geometry: BufferGeometry
  color: string
  playing: boolean
  /** Height of the ripples. */
  ripples?: number
  /** Size of the ripples: higher is finer. */
  detail?: number
  position?: [number, number, number]
  rotation?: [number, number, number]
}

/** A water surface with moving ripples that reflects the sky. */
export function Water({ geometry, color, playing, ripples = 0.35, detail = 2.4, ...props }: Props) {
  const material = useMemo(() => {
    const material = new MeshStandardMaterial({ color, roughness: 0.06, metalness: 0 })
    const uniforms = { uTime: { value: 0 }, uRipples: { value: ripples }, uDetail: { value: detail } }
    material.userData.time = uniforms.uTime
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\nuniform float uTime, uRipples, uDetail;
          float wave(vec2 p, vec2 way, float pace) { return sin(dot(p, way) + uTime * pace); }
          float swell(vec2 p) {
            p *= uDetail;
            p += vec2(wave(p, vec2(0.7, 1.1), 0.6), wave(p, vec2(-1.2, 0.6), 0.5)) * 0.2;
            return (wave(p, vec2(2.1, 0.9), 1.4) + wave(p, vec2(-1.3, 2.6), 1.9) * 0.7 + wave(p, vec2(4.3, -2.7), 2.7) * 0.35 + wave(p, vec2(-5.9, -4.7), 3.6) * 0.2) * 0.3;
          }`)
        .replace(
          '#include <normal_fragment_maps>',
          `vec2 e = vec2(0.02, 0.0);
          float here = swell(vPlace.xz);
          vec3 rippled = normalize(vec3(here - swell(vPlace.xz + e.xy), 0.02 / max(uRipples, 0.01) * 5.0, here - swell(vPlace.xz + e.yx)));
          normal = normalize((viewMatrix * vec4(rippled, 0.0)).xyz);`,
        )
    }
    material.customProgramCacheKey = () => 'water'
    return material
  }, [color, ripples, detail])
  useEffect(() => () => material.dispose(), [material])
  useFrame((_, elapsed) => {
    if (playing) material.userData.time.value += Math.min(elapsed, 0.05)
  })
  return <mesh geometry={geometry} material={material} receiveShadow {...props} />
}
