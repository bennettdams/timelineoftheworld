import { carve, carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import type { SurfaceLook } from '../../scene/Surface'

/** People of about 1450, before they are scaled to the room. They face +z. */
export const HIP = 0.72
export const SHOULDER: Vec = [0.232, 1.2, 0]
export const HEAD: Vec = [0, 1.565, 0.018]
export const LEG: Vec = [0.115, 0.66, 0]

export type Dress = {
  cloth: string
  trim: string
  skin: string
  hair: string
  hat: string
  hose?: string
  apron?: string
  sleeve?: string
  head: 'square' | 'round' | 'long' | 'high'
  wears: 'cap' | 'brim' | 'coif' | 'hood'
  /** A gown reaches the feet. A tunic ends above the knee. */
  gown?: boolean
  beard?: boolean
  size: Vec
  /** Short sleeves leave the forearms bare for wet and inky work. */
  bare?: boolean
}

type Name = 'cloth' | 'trim' | 'skin' | 'hair' | 'hat' | 'hose' | 'apron' | 'sleeve' | 'shoe' | 'belt'

export const looksOf = (dress: Dress): Record<Name, SurfaceLook> => ({
  cloth: { tile: 1, tint: dress.cloth },
  trim: { tile: 1, tint: dress.trim },
  skin: { tile: 1, tint: dress.skin },
  hair: { tile: 1, tint: dress.hair },
  hat: { tile: 1, tint: dress.hat },
  hose: { tile: 1, tint: dress.hose ?? '#5b5168' },
  apron: { tile: 1, tint: dress.apron ?? '#c99d6b' },
  sleeve: { tile: 1, tint: dress.sleeve ?? dress.cloth },
  shoe: { tile: 1, tint: '#5e3a2c' },
  belt: { tile: 1, tint: '#5a3427' },
})

/** A skirt that falls in a few broad pleats. */
function pleats(kit: Kit<Name>, name: Name, rows: [y: number, radius: number, depth: number][], count: number) {
  const ring = ([y, radius, depth]: [number, number, number]): Vec[] =>
    Array.from({ length: count * 4 }, (_, i) => {
      const a = (i / (count * 4)) * Math.PI * 2
      const r = radius * (1 + depth * Math.cos(a * count))
      return [Math.sin(a) * r, y, Math.cos(a) * r * 0.82]
    })
  kit.shape(name, carve(rows.map(ring)), { shade: 0.95 })
}

function hat(kit: Kit<Name>, dress: Dress) {
  if (dress.beard) {
    // Broad carved cheeks narrow into a single pointed beard below the mouth.
    const jaw = (w: number, y: number, z: number, back: number): Vec[] => [
      [0, y, z], [w * 0.65, y, z - 0.021], [w, y, back + 0.023], [w * 0.8, y, back],
      [-w * 0.8, y, back], [-w, y, back + 0.023], [-w * 0.65, y, z - 0.021],
    ]
    kit.shape('hair', carve([
      jaw(0.026, -0.371, 0.222, 0.151), jaw(0.098, -0.302, 0.236, 0.036),
      jaw(0.154, -0.142, 0.206, -0.018), jaw(0.151, -0.089, 0.164, -0.02),
    ]), { shade: 0.85 })
    for (const side of [-1, 1]) {
      kit.ball('hair', 0.039, { at: [side * 0.061, -0.093, 0.18], turn: [0, side * 0.21, -side * 0.26], scale: [1.71, 0.68, 0.74], segments: 8, shade: 1.18 })
      kit.ball('hair', 0.064, { at: [side * 0.127, -0.059, 0.047], scale: [0.58, 1.68, 1.04], segments: 8 })
    }
  }
  if (dress.wears === 'cap') {
    kit.lathe('hat', [[0.204, 0.093], [0.246, 0.108], [0.246, 0.166], [0.229, 0.175], [0.237, 0.25], [0.186, 0.303], [0, 0.336]], { at: [0, 0, -0.014], turn: [-0.12, 0, 0.1], scale: [0.98, 1, 1.04], segments: 14 })
  } else if (dress.wears === 'brim') {
    // Soft crown over a thick rolled edge of fur
    kit.lathe('hat', [[0.17, 0.12], [0.276, 0.2], [0.289, 0.265], [0.222, 0.335], [0, 0.365]], { at: [0.025, 0, -0.027], turn: [-0.14, 0, -0.13], segments: 16 })
    kit.ring('trim', 0.195, 0.058, { at: [0, 0.135, -0.022], turn: [Math.PI / 2 - 0.1, 0, 0], scale: [0.96, 1.06, 1], segments: 20 })
  } else if (dress.wears === 'coif') {
    kit.lathe('hat', [[0.229, 0.055], [0.257, 0.074], [0.263, 0.135], [0.248, 0.152], [0.247, 0.183], [0.199, 0.261], [0, 0.314]], { at: [0, 0, -0.014], turn: [-0.16, 0, 0], scale: [1, 1, 1.08], segments: 14 })
    kit.ball('hat', 0.128, { at: [0, 0.018, -0.161], scale: [1.64, 1.21, 0.83], segments: 10 })
    kit.ball('hat', 0.062, { at: [0, -0.04, -0.255], segments: 8 })
  } else {
    // A chaperon: a padded roll with its tail over one shoulder
    kit.ring('hat', 0.18, 0.072, { at: [0, 0.14, -0.02], turn: [Math.PI / 2 - 0.12, 0, 0], segments: 18 })
    kit.lathe('hat', [[0.17, 0.12], [0.16, 0.23], [0, 0.265]], { at: [0, 0, -0.03], segments: 14 })
    kit.box('hat', [0.12, 0.42, 0.06], { at: [-0.205, -0.06, -0.08], turn: [0.1, 0, -0.1], bevel: 0.025, shade: 0.86 })
  }
}

export function tailor(dress: Dress) {
  const looks = looksOf(dress)
  const make = (shape: (kit: Kit<Name>) => void) => build(looks, shape, 31)
  return {
    /** Everything above the hips, which leans as one. */
    body: make((kit) => {
      kit.lathe('cloth', [[0, 0.7], [0.232, 0.7], [0.226, 0.82], [0.268, 1.05], [0.284, 1.2], [0.23, 1.28], [0.1, 1.315], [0, 1.315]], { scale: [1, 1, 0.79], segments: 16, shade: 1 })
      kit.drum('skin', 0.092, 0.119, 0.226, { at: [0, 1.38, 0], segments: 9, bevel: 0, shade: 0.93 })
      kit.lathe('trim', dress.gown ? [[0.2, 1.255], [0.225, 1.3], [0.19, 1.36], [0.12, 1.35]] : [[0.13, 1.285], [0.15, 1.32], [0.125, 1.345], [0.1, 1.33]], { scale: [1, 1, 0.86], segments: 16 })
      kit.drum('belt', 0.243, 0.243, 0.062, { at: [0, 0.8, 0], scale: [1, 1, 0.81], bevel: 0.012 })
      if (dress.gown) kit.box('trim', [0.085, 0.42, 0.03], { at: [0, 1.05, 0.214], turn: [-0.05, 0, 0], bevel: 0.014 })
      if (dress.apron) {
        kit.box('apron', [0.325, 0.397, 0.045], { at: [0, 0.987, 0.21], turn: [0.04, 0, 0], bevel: 0.014, shade: 1 })
        for (const side of [-1, 1]) kit.box('apron', [0.045, 0.236, 0.039], { at: [side * 0.125, 1.232, 0.157], turn: [-0.83, 0, side * 0.12], bevel: 0.01 })
      }
    }),
    skirt: make((kit) => {
      if (dress.gown) {
        pleats(kit, 'cloth', [[0.09, 0.34, 0.075], [0.13, 0.35, 0.075], [0.45, 0.292, 0.06], [0.75, 0.23, 0.02]], 8)
        pleats(kit, 'trim', [[0.055, 0.352, 0.07], [0.075, 0.368, 0.07], [0.145, 0.362, 0.07], [0.165, 0.345, 0.07]], 8)
      } else {
        pleats(kit, 'cloth', [[0.45, 0.312, 0.06], [0.48, 0.318, 0.06], [0.64, 0.27, 0.04], [0.77, 0.229, 0.01]], 8)
      }
      if (dress.apron) {
        const row = (y: number, z: number, w: number): Vec[] => [
          [0, y, z + 0.016], [w, y, z - 0.028], [w, y, z - 0.058], [0, y, z - 0.014], [-w, y, z - 0.058], [-w, y, z - 0.028],
        ]
        kit.shape('apron', carve([row(0.3, 0.318, 0.235), row(0.33, 0.322, 0.238), row(0.62, 0.274, 0.2), row(0.79, 0.216, 0.158)], { smooth: false }), { shade: 0.98 })
      }
    }),
    head: make((kit) => {
      carvedHead(kit, 'skin', 'hair', dress.head, { fringe: false })
      hat(kit, dress)
    }),
    /** The hip is the origin. */
    leg: make((kit) => {
      kit.lathe('hose', [[0, -0.6], [0.056, -0.6], [0.078, -0.36], [0.075, -0.26], [0.1, 0], [0, 0.03]], { segments: 10 })
      kit.ball('shoe', 0.098, { at: [0, -0.585, 0.07], scale: [0.88, 0.76, 1.75], segments: 10 })
      kit.drum('shoe', 0.094, 0.096, 0.04, { at: [0, -0.64, 0.068], scale: [0.92, 1, 1.75], segments: 10, bevel: 0, shade: 0.55 })
    }),
    // Both parts of an arm are one unit long and hang from the origin. They are stretched to fit.
    upperArm: make((kit) => kit.lathe('sleeve', [[0, -1.06], [0.095, -1.06], [0.11, -0.94], [0.126, -0.2], [0.115, 0.08], [0.074, 0.23], [0, 0.28]], { segments: 12, shade: 1 })),
    forearm: make((kit) => {
      if (dress.bare) {
        kit.lathe('sleeve', [[0, -0.3], [0.098, -0.3], [0.112, -0.24], [0.112, -0.1], [0.094, 0.06], [0, 0.12]], { segments: 12, shade: 0.94 })
        kit.lathe('skin', [[0, -1], [0.05, -1], [0.07, -0.3], [0, -0.28]], { segments: 10 })
      } else {
        kit.lathe('sleeve', [[0, -0.94], [0.078, -0.94], [0.088, -0.4], [0.094, 0.06], [0, 0.16]], { segments: 12, shade: 0.94 })
        kit.lathe('trim', [[0, -0.98], [0.088, -0.98], [0.094, -0.92], [0.09, -0.78], [0, -0.76]], { segments: 12 })
      }
    }),
    hand: make((kit) => {
      kit.box('skin', [0.129, 0.167, 0.113], { bevel: 0.038, shade: 0.98 })
      kit.ball('skin', 0.036, { at: [0.052, 0.012, 0.045], turn: [-0.6, 0, -0.3], scale: [0.9, 1.6, 0.9], segments: 7 })
    }),
  }
}
