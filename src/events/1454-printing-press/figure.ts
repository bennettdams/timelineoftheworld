import { carve, carvedHead, drape } from '../../scene/character'
import { hand, lowerArm, sculptParts } from '../../scene/sculpt'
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
  cloth: { material: 'linen', tile: 0.23, tint: dress.cloth },
  trim: { material: 'linen', tile: 0.23, tint: dress.trim },
  skin: { tile: 1, tint: dress.skin },
  hair: { material: 'hair', tile: 1, tint: dress.hair },
  hat: { material: 'linen', tile: 0.23, tint: dress.hat },
  hose: { material: 'linen', tile: 0.23, tint: dress.hose ?? '#5b5168' },
  apron: { material: 'linen', tile: 0.23, tint: dress.apron ?? '#c99d6b' },
  sleeve: { material: 'linen', tile: 0.23, tint: dress.sleeve ?? dress.cloth },
  shoe: { material: 'leather', tile: 1, tint: '#5e3a2c' },
  belt: { material: 'leather', tile: 1, tint: '#5a3427' },
})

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
    kit.shape('hat', drape([
      [0.092, 0.211, 0.235, 0.02], [0.143, 0.231, 0.246, 0.04], [0.166, 0.213, 0.235, 0.04],
      [0.216, 0.247, 0.276, 0.05, -0.047], [0.278, 0.176, 0.199, 0.05, -0.086],
      [0.306, 0.088, 0.1, 0.02, -0.118],
    ]), { turn: [-0.12, 0, 0.15] })
  } else if (dress.wears === 'brim') {
    // Soft crown over a thick rolled edge of fur
    kit.lathe('hat', [[0.17, 0.12], [0.276, 0.2], [0.289, 0.265], [0.222, 0.335], [0, 0.365]], { at: [0.025, 0, -0.027], turn: [-0.14, 0, -0.13], segments: 16 })
    kit.ring('trim', 0.195, 0.058, { at: [0, 0.135, -0.022], turn: [Math.PI / 2 - 0.1, 0, 0], scale: [0.96, 1.06, 1], segments: 20 })
  } else if (dress.wears === 'coif') {
    kit.shape('hat', drape([
      [0.055, 0.204, 0.231, 0.02], [0.083, 0.228, 0.247, 0.02], [0.134, 0.232, 0.254, 0.035],
      [0.152, 0.216, 0.233, 0.04], [0.204, 0.238, 0.249, 0.093, -0.057],
      [0.27, 0.148, 0.197, 0.096, -0.081], [0.297, 0.072, 0.112, 0.045, -0.115],
    ]), { turn: [-0.25, 0, 0] })
    kit.ball('hat', 0.128, { at: [0, 0.018, -0.161], scale: [1.64, 1.21, 0.83], segments: 18 })
    kit.ball('hat', 0.062, { at: [0, -0.04, -0.255], segments: 8 })
  } else {
    // A chaperon: a padded roll with its tail over one shoulder
    kit.ring('hat', 0.18, 0.072, { at: [0, 0.14, -0.02], turn: [Math.PI / 2 - 0.12, 0, 0], segments: 18 })
    kit.lathe('hat', [[0.17, 0.12], [0.16, 0.23], [0, 0.265]], { at: [0, 0, -0.03], segments: 14 })
    kit.box('hat', [0.12, 0.42, 0.06], { at: [-0.205, -0.06, -0.08], turn: [0.1, 0, -0.1], bevel: 0.025, shade: 0.86 })
  }
}

// Double the facing back around the edges so the apron has a turned hem.
// Pleats fall from the ties and fan out as the fabric clears the knees.
function apron(y: number, z: number, width: number, fold: number): Vec[] {
  const edge = (i: number, back: boolean): Vec => {
    const t = i / 9 - 1
    const f = fold * Math.sin(9 * t + y * 1.8)
    return [t * width, y + 0.6 * f + t * fold, z - width * 0.326 * t * t + f - (back ? 0.016 : 0)]
  }
  return Array.from({ length: 38 }, (_, i) => edge(i < 19 ? i : 37 - i, i >= 19))
}

export function tailor(dress: Dress) {
  const looks = looksOf(dress)
  const make = (shape: (kit: Kit<Name>) => void) => sculptParts(build(looks, shape, 31))
  return {
    /** Everything above the hips, which leans as one. */
    body: make((kit) => {
      kit.shape('cloth', drape([
        [0.7, 0.236, 0.19, 0.04], [0.8, 0.224, 0.177, 0.026],
        [0.843, 0.229, 0.184, 0.039], [0.875, 0.254, 0.196, 0.062],
        [0.921, 0.242, 0.193, 0.042, 0, 0.8], [1.052, 0.264, 0.21, 0.04],
        [1.177, 0.283, 0.222, 0.027], [1.248, 0.265, 0.193, 0.017],
        [1.304, 0.164, 0.114, 0.013], [1.316, 0.108, 0.095, 0],
      ], 7))
      kit.drum('skin', 0.092, 0.119, 0.226, { at: [0, 1.38, 0], segments: 18, bevel: 0, shade: 0.93 })
      kit.lathe('trim', dress.gown ? [[0.2, 1.255], [0.225, 1.3], [0.19, 1.36], [0.12, 1.35]] : [[0.13, 1.285], [0.15, 1.32], [0.125, 1.345], [0.1, 1.33]], { scale: [1, 1, 0.86], segments: 16 })
      kit.drum('belt', 0.243, 0.243, 0.062, { at: [0, 0.8, 0], scale: [1, 1, 0.81], bevel: 0.012 })
      if (dress.gown) kit.box('trim', [0.085, 0.42, 0.03], { at: [0, 1.05, 0.214], turn: [-0.05, 0, 0], bevel: 0.014 })
      if (dress.apron) {
        kit.shape('apron', carve([
          apron(0.777, 0.224, 0.164, 0.007), apron(0.836, 0.227, 0.174, 0.013),
          apron(0.965, 0.239, 0.163, 0.009), apron(1.151, 0.242, 0.157, 0.004),
          apron(1.181, 0.241, 0.157, 0.003),
        ]))
        for (const side of [-1, 1]) kit.box('apron', [0.045, 0.236, 0.039], { at: [side * 0.125, 1.232, 0.157], turn: [-0.83, 0, side * 0.12], bevel: 0.01 })
      }
    }),
    skirt: make((kit) => {
      if (dress.gown) {
        kit.shape('cloth', drape([[0.09, 0.359, 0.3, 0.13, 0, 0.95], [0.16, 0.351, 0.292, 0.125], [0.45, 0.294, 0.245, 0.08], [0.75, 0.23, 0.19, 0.02]]))
        kit.shape('trim', drape([[0.08, 0.366, 0.308, 0.13], [0.15, 0.361, 0.299, 0.125]]))
      } else {
        kit.shape('cloth', drape([[0.44, 0.342, 0.28, 0.117, 0, 0.98], [0.48, 0.334, 0.27, 0.11], [0.64, 0.268, 0.22, 0.06], [0.77, 0.229, 0.19, 0.01]]))
      }
      if (dress.apron) {
        kit.shape('apron', carve([
          apron(0.295, 0.342, 0.241, 0.024), apron(0.313, 0.347, 0.244, 0.024),
          apron(0.465, 0.326, 0.223, 0.022), apron(0.609, 0.275, 0.204, 0.018),
          apron(0.766, 0.229, 0.174, 0.012), apron(0.801, 0.221, 0.167, 0.007),
        ]))
      }
    }),
    head: make((kit) => {
      carvedHead(kit, 'skin', 'hair', dress.head, { fringe: false })
      hat(kit, dress)
    }),
    /** The hip is the origin. */
    leg: make((kit) => {
      kit.shape('hose', drape([
        [-0.607, 0.058, 0.065, 0], [-0.512, 0.06, 0.061, 0.014, 0.012],
        [-0.41, 0.084, 0.084, 0.014, 0.028], [-0.332, 0.072, 0.075, 0.02, 0.063],
        [-0.293, 0.088, 0.09, 0, 0.068], [-0.212, 0.093, 0.096, 0.01, 0.036],
        [-0.06, 0.106, 0.118, 0.015], [0.035, 0.102, 0.097, 0.01],
      ]))
      kit.ball('shoe', 0.098, { at: [0, -0.585, 0.07], scale: [0.88, 0.76, 1.75], segments: 18 })
      kit.drum('shoe', 0.094, 0.096, 0.04, { at: [0, -0.64, 0.068], scale: [0.92, 1, 1.75], segments: 18, bevel: 0, shade: 0.55 })
    }),
    // Both parts of an arm are one unit long and hang from the origin. They are stretched to fit.
    upperArm: make((kit) => kit.shape('sleeve', drape([
      [-1.12, 0.071, 0.078, 0.019], [-1, 0.106, 0.11, 0.054], [-0.93, 0.115, 0.12, 0.074],
      [-0.866, 0.105, 0.11, 0.063, 0, 0.67], [-0.749, 0.136, 0.134, 0.116, -0.015],
      [-0.668, 0.127, 0.118, 0.094, 0, 0.8], [-0.406, 0.137, 0.135, 0.085],
      [-0.21, 0.147, 0.139, 0.066], [0, 0.131, 0.132, 0.038],
      [0.172, 0.107, 0.11, 0.03], [0.28, 0.054, 0.054, 0.013],
    ], 6), { shade: 1 })),
    forearm: make((kit) => {
      if (dress.bare) {
        kit.shape('skin', lowerArm(0.303), { scale: [1, 1 / 0.33, 1] })
        kit.shape('sleeve', drape([
          [-0.327, 0.088, 0.087, 0.026], [-0.3, 0.109, 0.104, 0.034], [-0.22, 0.116, 0.112, 0.06],
          [-0.173, 0.103, 0.104, 0.041, 0, 0.65], [-0.111, 0.118, 0.115, 0.064],
          [-0.04, 0.117, 0.107, 0.048], [0.1, 0.083, 0.088, 0.03],
        ]))
      } else {
        kit.shape('sleeve', drape([
          [-0.93, 0.072, 0.071, 0.033], [-0.758, 0.081, 0.078, 0.048], [-0.63, 0.095, 0.085, 0.075],
          [-0.426, 0.091, 0.09, 0.043], [-0.246, 0.107, 0.11, 0.078],
          [-0.151, 0.097, 0.096, 0.062, 0, 0.69], [-0.076, 0.112, 0.107, 0.073], [0.18, 0.074, 0.071, 0.038],
        ]))
        kit.shape('trim', drape([[-0.964, 0.081, 0.081, 0], [-0.93, 0.09, 0.089, 0.024],
          [-0.77, 0.095, 0.094, 0.021], [-0.743, 0.09, 0.089, 0]]))
      }
    }),
    hand: make(kit => hand(kit, 'skin', false)),
  }
}
