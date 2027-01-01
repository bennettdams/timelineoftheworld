import { build } from '../../scene/kit'
import type { SurfaceLook } from '../../scene/Surface'

export const LOOKS = {
  casing: { material: 'enamel', tint: '#628095', tile: 1 },
  ivory: { material: 'enamel', tint: '#ffe6bd', tile: 1 },
  well: { tint: '#6f503e', tile: 1 },
  reel: { material: 'enamel', tint: '#ffe8c9', tile: 1 },
  hub: { material: 'rubber', tint: '#604e47', tile: 1 },
  panel: { material: 'enamel', tint: '#466177', tile: 1 },
} satisfies Record<string, SurfaceLook>

export function imp() {
  return build(LOOKS, (kit) => {
    kit.box('casing', [1.06, 1.47, 1.16], { at: [0, 0.735, 0], bevel: 0.105 })
    kit.box('panel', [0.83, 0.34, 0.045], { at: [0, 1.11, 0.58], bevel: 0.022 })
    kit.box('panel', [0.83, 0.7, 0.045], { at: [0, 0.535, 0.58], bevel: 0.022 })
    kit.box('casing', [0.79, 0.66, 0.07], { at: [0, 0.53, 0.59], bevel: 0.03 })
  })
}

/** Chunky rounded case, paired reels, recessed door seams and two handles. */
export function host() {
  return build(LOOKS, (kit) => {
    kit.box('ivory', [1.67, 2.14, 1.23], { at: [0, 1.07, 0], bevel: 0.15 })
    kit.box('well', [1.456, 0.88, 0.115], { at: [0, 1.55, 0.6], bevel: 0.05 })
    for (const side of [-1, 1]) {
      kit.box('ivory', [0.704, 0.96, 0.13], { at: [side * 0.367, 0.61, 0.614], bevel: 0.058 })
      kit.box('well', [0.044, 0.26, 0.066], { at: [side * 0.114, 0.82, 0.69] })
      kit.within({ at: [side * 0.36, 1.55, 0.7], turn: [0, 0, side * 0.34] }, () => {
        kit.drum('reel', 0.319, 0.319, 0.115, { turn: [Math.PI / 2, 0, 0], segments: 32 })
        kit.drum('hub', 0.069, 0.069, 0.062, { at: [0, 0, 0.059], turn: [Math.PI / 2, 0, 0], segments: 16 })
        for (let i = 0; i < 3; i++) {
          const angle = i * Math.PI * 2 / 3
          kit.box('hub', [0.114, 0.135, 0.035], {
            at: [Math.sin(angle) * 0.204, Math.cos(angle) * 0.204, 0.047], turn: [0, 0, -angle], bevel: 0.015,
          })
        }
      })
    }
  })
}
