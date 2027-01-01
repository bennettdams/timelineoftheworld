import { createContext, use } from 'react'
import type { Texture } from 'three'
import { HighlightContext } from './highlight'
import type { SurfaceLook } from './Surface'
import { textureSet, type Pattern } from './textures'

export const Reflections = createContext<Texture | null>(null)

// Painted metal and enamel reflect at the dielectric coating. Only exposed
// metal tints the reflections. Roughness maps carry the local wear.
const smooth = { glass: 0.22, leather: 0.59, hair: 0.71, enamel: 0.34, rubber: 0.8, ink: 0.44, water: 0.18 }
export type MaterialKind = Pattern | keyof typeof smooth

function isSmooth(kind: MaterialKind): kind is keyof typeof smooth {
  return kind in smooth
}

export function Surface({ look, plain = false }: { look: SurfaceLook; plain?: boolean }) {
  const highlight = use(HighlightContext)
  const environment = use(Reflections)
  const kind = look.material
  const metalness = kind === 'bronze' ? 0.84 : kind === 'iron' ? 0.78 : kind === 'foil' ? 0.87 : 0
  const reflective = metalness > 0 || kind === 'glass' || kind === 'water' || kind === 'enamel'
  const maps = kind && !isSmooth(kind) ? textureSet(kind) : null
  return (
    <meshStandardMaterial
      color={look.tint}
      vertexColors={!plain}
      {...maps}
      roughness={!kind ? 0.87 : isSmooth(kind) ? smooth[kind] : 1}
      metalness={metalness}
      envMap={reflective ? environment : null}
      envMapIntensity={metalness ? 1.24 : 0.82}
      emissive={look.glow ?? '#ffc76d'}
      emissiveIntensity={highlight * 0.34}
      side={look.side}
    />
  )
}
