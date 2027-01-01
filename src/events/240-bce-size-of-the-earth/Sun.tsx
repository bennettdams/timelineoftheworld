import { use, useEffect, useMemo, type RefObject } from 'react'
import { Color, ShaderMaterial, type Group } from 'three'
import { falloff } from '../../scene/finishes'
import { HighlightContext } from '../../scene/highlight'
import { Part } from '../../scene/Part'

/** Wider than the distance between the rods, so that parallel rays can leave its surface. */
export const SUN_RADIUS = 5.6

/** A carved golden globe. Neither its size nor its distance is to scale. */
export function Sun({ ref }: { ref: RefObject<Group | null> }) {
  return (
    <group ref={ref}>
      {/* The halo stands behind the globe, so it never veils the land in front. */}
      <sprite position={[0, 1.5, -6]} scale={[24, 24, 1]} raycast={() => null} renderOrder={-1}>
        <spriteMaterial map={falloff()} color="#fff0b8" opacity={0.75} depthWrite={false} fog={false} />
      </sprite>
      <Part id="sun" labelAt={[0, -SUN_RADIUS + 0.4, 2]}><Globe /></Part>
    </group>
  )
}

function Globe() {
  const highlight = use(HighlightContext)
  const material = useMemo(() => new ShaderMaterial({
    uniforms: {
      core: { value: new Color('#ffe07a') },
      limb: { value: new Color('#f79a2b') },
      highlight: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal, vView, vAt;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vView = -at.xyz;
        vAt = normal;
        gl_Position = projectionMatrix * at;
      }`,
    // Broad carved swells, and a warmer rim that keeps the globe round without a light on it.
    fragmentShader: /* glsl */ `
      uniform vec3 core, limb;
      uniform float highlight;
      varying vec3 vNormal, vView, vAt;
      void main() {
        float facing = max(dot(normalize(vNormal), normalize(vView)), 0.0);
        vec3 p = vAt * 7.0;
        p += 0.9 * sin(p.yzx * 1.3 + 1.7);
        float swell = sin(p.x + sin(p.y * 1.1)) * sin(p.z + sin(p.x * 0.9)) * 0.5 + 0.5;
        float glow = smoothstep(0.0, 0.85, facing) * (0.8 + 0.2 * smoothstep(0.25, 0.75, swell));
        gl_FragColor = vec4(mix(limb, core, glow) * (1.0 + highlight * 0.15), 1.0);
        #include <colorspace_fragment>
      }`,
  }), [])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => { material.uniforms.highlight.value = highlight }, [material, highlight])
  return (
    <mesh>
      <sphereGeometry args={[SUN_RADIUS, 64, 48]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}
