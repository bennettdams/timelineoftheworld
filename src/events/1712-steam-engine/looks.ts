import { DoubleSide } from 'three'
import type { SurfaceLook } from '../../scene/Surface'

const oak = { material: 'oak', grain: 'v', tile: 1.25 } as const
export const LOOKS = {
  brick: { material: 'brick', tile: 1.75, tint: '#d78562' },
  sootyBrick: { material: 'brick', tile: 1.75, tint: '#bb6949' },
  slate: { material: 'slate', tile: 3, tint: '#747796' },
  stone: { material: 'limestone', tile: 2.25, tint: '#c4aa8d' },
  oak: { ...oak, tint: '#bd7841' },
  darkOak: { ...oak, tint: '#8a5133' },
  planks: { ...oak, tint: '#d89e61' },
  copper: { material: 'bronze', tile: 1, tint: '#d5794c' },
  brass: { material: 'bronze', tile: 1, tint: '#e9a648' },
  brassInside: { material: 'bronze', tile: 1, tint: '#77513a', side: DoubleSide },
  iron: { material: 'iron', tile: 1, tint: '#484051' },
  steel: { material: 'iron', tile: 1, tint: '#a3a2aa' },
  lead: { material: 'iron', tile: 1, tint: '#969098' },
  cut: { tile: 1, tint: '#ffcb65' },
  coal: { material: 'granite', tile: 1, tint: '#494354' },
  leather: { material: 'leather', tile: 1, tint: '#6f452d' },
  dark: { tile: 1, tint: '#2c1c23' },
  paving: { material: 'setts', tile: 2.45, tint: '#d4ae83' },
  grass: { tile: 1, tint: '#acaa4e' },
  earth: { material: 'clay', tile: 1, tint: '#ffffff' },
} satisfies Record<string, SurfaceLook>
