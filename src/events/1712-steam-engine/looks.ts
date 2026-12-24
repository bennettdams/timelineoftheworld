import { DoubleSide } from 'three'
import type { SurfaceLook } from '../../scene/Surface'

const oak = { finish: 'wood', grain: 'v', tile: 1.25 } as const
export const LOOKS = {
  brick: { finish: 'brick', tile: 1.75, tint: '#d78562' },
  sootyBrick: { finish: 'brick', tile: 1.75, tint: '#bb6949' },
  slate: { finish: 'slate', tile: 3, tint: '#747796' },
  stone: { tile: 1, tint: '#c4aa8d' },
  oak: { ...oak, tint: '#bd7841' },
  darkOak: { ...oak, tint: '#8a5133' },
  planks: { ...oak, tint: '#d89e61' },
  copper: { tile: 1, tint: '#d5794c', gloss: 0.64 },
  brass: { tile: 1, tint: '#e9a648', gloss: 0.65 },
  brassInside: { tile: 1, tint: '#77513a', gloss: 0.23, side: DoubleSide },
  iron: { tile: 1, tint: '#484051', gloss: 0.21 },
  steel: { tile: 1, tint: '#a3a2aa', gloss: 0.5 },
  lead: { tile: 1, tint: '#b57d49', gloss: 0.55 },
  cut: { tile: 1, tint: '#ffcb65' },
  coal: { tile: 1, tint: '#494354' },
  leather: { tile: 1, tint: '#6f452d' },
  dark: { tile: 1, tint: '#2c1c23' },
  paving: { tile: 1, tint: '#d4ae83' },
  grass: { tile: 1, tint: '#acaa4e' },
  earth: { tile: 1, tint: '#ffffff' },
} satisfies Record<string, SurfaceLook>
