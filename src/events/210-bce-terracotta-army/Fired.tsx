import { use, useMemo } from 'react'
import { Color, type Data3DTexture, type WebGLProgramParametersWithUniforms } from 'three'
import type { Parts } from '../../scene/kit'
import { HighlightContext } from '../../scene/highlight'
import { NOISE, noiseTexture } from '../../scene/noise'
import type { SurfaceLook } from '../../scene/Surface'
import { textureSet, type Pattern } from '../../scene/textures'
import { HEIGHT, ROBES } from './warrior'

export const CLAY = { damp: new Color('#8f5f43'), fired: new Color('#c0916c') }

/** Fired clay, a coat of dark lacquer and the pigments on top. The scene changes the values on every frame. */
export type Finish = {
  /** 0 is bare. At 1 the coat covers the whole figure, from the feet up. */
  uLacquer: { value: number }
  uPaint: { value: number }
  /** How much of the old paint still clings to the clay. Around 0.5, half of it is left. */
  uTrace: { value: number }
  uClay: { value: Color }
  /** Nothing is drawn above this height while the body is being built. */
  uTop: { value: number }
  uNoise: { value: Data3DTexture }
}

export const makeFinish = (): Finish => ({
  uLacquer: { value: 0 }, uPaint: { value: 0 }, uTrace: { value: 0 }, uClay: { value: CLAY.fired.clone() }, uTop: { value: 9 }, uNoise: { value: noiseTexture() },
})

const glsl = (hex: string) => {
  const { r, g, b } = new Color(hex)
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`
}
const cloths = Object.values(ROBES).map(({ robe }) => glsl(robe))

// Each soldier in a crowd gets his own robe, collar and trousers.
const crowd = /* glsl */ `
  vRand = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
  vec3 cloths[4] = vec3[4](${cloths.join(', ')});
  int first = int(vRand * 97.0) % 4;
  int z = int(zone + 0.5);
  vPaint = z == 0 ? instanceColor : z == 1 ? cloths[first] : z == 2 ? cloths[(first + 1) % 4]
    : z == 3 ? ${glsl('#5a3b32')} : z == 4 ? ${glsl('#eab091')} : z == 5 ? ${glsl('#33272b')}
    : z == 6 ? ${glsl('#d8492f')} : z == 7 ? ${glsl('#3b3034')} : ${glsl('#a58264')};`

function finishing(finish: Finish, many: boolean) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, finish)
    const varyings = 'varying vec3 vBody;\nvarying vec3 vPaint;\nvarying float vShade;\nvarying float vRand;\n'
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${varyings}${many ? 'attribute float zone;' : 'uniform vec3 diffuse;'}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vBody = position;
        vShade = color.r;
        ${many ? crowd : 'vRand = 0.0;\nvPaint = diffuse;'}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varyings}${NOISE}
        uniform float uLacquer, uPaint, uTrace, uTop;
        uniform vec3 uClay;
        float coat(float amount, float edge) { return smoothstep(edge - 0.02, edge + 0.02, amount * 1.5 - 0.22); }`)
      .replace('#include <color_fragment>', /* glsl */ `
        float broad = fbm(vBody * 2.6 + vRand * 5.0);
        if (vBody.y > uTop + (broad - 0.5) * 0.09) discard;
        vec3 grain = diffuseColor.rgb / max(diffuse, vec3(0.001));
        float edge = vBody.y / ${HEIGHT.toFixed(2)} + (broad - 0.5) * 0.36;
        float chip = 0.4 * broad + 0.6 * fbm(vBody * 8.0 + 3.0 + vRand * 5.0);
        float lacquered = max(coat(uLacquer, edge), smoothstep(0.0, 0.012, uTrace + 0.022 - chip));
        float painted = max(coat(uPaint, edge), smoothstep(0.0, 0.012, uTrace - chip));
        // The dark strokes of the eyes are paint. Bare clay keeps only a shallow cut.
        vec3 surface = mix(uClay * (0.93 + 0.18 * broad) * max(vShade, 0.45), ${glsl('#3a231d')} * max(vShade, 0.45), lacquered);
        diffuseColor.rgb = mix(surface, vPaint * vShade, painted) * grain;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= 1.0 - 0.5 * lacquered * (1.0 - painted);`)
  }
}

type Props = { look: SurfaceLook; finish: Finish; many?: boolean }

/** The shared matte surface with the three coats on top. It lights up on hover like every other part. */
export function Fired({ look, finish, many = false }: Props) {
  const highlight = use(HighlightContext)
  const compile = useMemo(() => finishing(finish, many), [finish, many])
  return (
    <meshStandardMaterial
      key={finish.uNoise.value.uuid}
      color={many ? '#ffffff' : look.tint}
      vertexColors
      {...(many ? null : textureSet(look.material as Pattern))}
      roughness={many ? 0.88 : 1}
      metalness={0}
      emissive="#ffc76d"
      emissiveIntensity={highlight * 0.34}
      onBeforeCompile={compile}
      customProgramCacheKey={() => `fired-${many}`}
    />
  )
}

export function FiredParts<Name extends string>({ parts, looks, finish }: { parts: Parts<Name>; looks: Record<Name, SurfaceLook>; finish: Finish }) {
  return parts.map(({ name, geometry }) => (
    <mesh key={name} geometry={geometry} castShadow receiveShadow><Fired look={looks[name]} finish={finish} /></mesh>
  ))
}
