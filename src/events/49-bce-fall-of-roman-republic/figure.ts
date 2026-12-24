import { carve, carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import type { SurfaceLook } from '../../scene/Surface'

export const WHITE = { tile: 1, tint: '#ffffff' }
export const WAIST_DROP = 0.41
export const SHOULDER: Vec = [-0.235, 1.202, 0]
export const HAND: Vec = [0, -0.55, 0.13]
export const HEAD: Vec = [0, 1.565, 0.018]

/** A broad fold around the body. The edge rises towards the left shoulder and
 * dips in a shallow arc across the chest. The stripe follows the same cut. */
function fold(kit: Kit<string>, cloth: string, trim: string, wrap: boolean) {
  const edge = (r: number, y: number, slope: number, valley = 0): Vec[] =>
    Array.from({ length: 20 }, (_, i) => {
      const a = i * Math.PI / 10
      const x = Math.sin(a)
      const z = Math.cos(a)
      const width = wrap ? r : r * (1 + 0.042 * Math.sin(5 * a + y))
      return [width * x, y + slope * x - valley * z * z, width * z * 0.81]
    })
  if (wrap) {
    kit.shape(cloth, carve([
      edge(0.288, 0.964, 0.17, 0.095), edge(0.329, 0.989, 0.174, 0.098),
      edge(0.333, 1.034, 0.176, 0.1), edge(0.315, 1.096, 0.18, 0.083),
      edge(0.322, 1.127, 0.176, 0.08), edge(0.303, 1.168, 0.17, 0.078),
      edge(0.255, 1.175, 0.15, 0.075),
    ], { closed: false }), { shade: 0.9 })
    kit.shape(trim, carve([edge(0.334, 1.016, 0.175, 0.1), edge(0.336, 1.051, 0.177, 0.098)], { closed: false }))
  } else {
    kit.shape(cloth, carve([
      edge(0.295, 0.095, 0.018), edge(0.326, 0.13, 0.018), edge(0.328, 0.168, 0.018),
      edge(0.284, 0.78, -0.015), edge(0.266, 0.928, 0),
    ]), { shade: 0.85 })
    kit.shape(trim, carve([edge(0.332, 0.17, 0.018), edge(0.329, 0.207, 0.018)], { closed: false }))
  }
}

function torso(kit: Kit<string>, tunic: string, robe: string, skin: string) {
  kit.lathe(tunic, [[0, 0.785], [0.289, 0.785], [0.295, 0.81], [0.27, 1.06], [0.283, 1.21], [0.23, 1.28], [0.106, 1.31], [0, 1.31]], { segments: 14, scale: [1, 1, 0.79] })
  kit.drum(skin, 0.092, 0.119, 0.226, { at: [0, 1.37, 0], segments: 9, bevel: 0 })
  // The left arm gathers the loose end of the toga against the chest.
  const drape = (x: number, y: number, z: number, r: number, depth: number): Vec[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI / 6
      return [x + r * Math.sin(a), y + 0.044 * Math.cos(a), z + depth * Math.cos(a)]
    })
  kit.shape(robe, carve([
    drape(0.252, 0.68, 0.101, 0.107, 0.175), drape(0.257, 0.702, 0.099, 0.128, 0.19),
    drape(0.26, 0.943, 0.117, 0.105, 0.207), drape(0.255, 0.999, 0.108, 0.113, 0.19),
    drape(0.238, 1.055, 0.026, 0.094, 0.138), drape(0.216, 1.23, -0.009, 0.1, 0.115),
    drape(0.201, 1.287, -0.009, 0.072, 0.076),
  ]), { shade: 0.82 })
  kit.ball(skin, 0.072, { at: [0.172, 1.006, 0.283], scale: [1.17, 0.93, 0.8], segments: 8 })
  kit.ball(skin, 0.034, { at: [0.15, 1.055, 0.291], scale: [1.24, 0.95, 0.8], segments: 6 })
}

function arm(kit: Kit<string>, sleeve: string, skin: string) {
  kit.lathe(sleeve, [[0, -0.232], [0.117, -0.232], [0.12, -0.212], [0.103, 0.014], [0.074, 0.068], [0, 0.089]], { segments: 10 })
  kit.drum(skin, 0.076, 0.068, 0.18, { at: [0, -0.25, 0.009], turn: [-0.18, 0, 0], segments: 8, bevel: 0.012 })
  kit.drum(skin, 0.074, 0.052, 0.26, { at: [0, -0.391, 0.072], turn: [-0.46, 0, 0], segments: 8, bevel: 0.016 })
  kit.box(skin, [0.124, 0.208, 0.093], { at: HAND, turn: [-0.42, 0, 0], bevel: 0.043, shade: 0.97 })
  kit.ball(skin, 0.037, { at: [0.043, -0.537, 0.162], turn: [-0.75, 0, 0], scale: [1, 1.62, 0.84], segments: 6 })
}

function lap(kit: Kit<string>, cloth: string, hem: string) {
  // One continuous fall of cloth over both knees, with a bevel on the front edge.
  const row = (y: number, z: number, w: number, back: number): Vec[] => [
    [0, y, z - 0.012], [w * 0.65, y, z], [w, y, z - 0.07], [w, y, back + 0.06],
    [w * 0.75, y, back], [-w * 0.75, y, back], [-w, y, back + 0.06], [-w, y, z - 0.07], [-w * 0.65, y, z],
  ]
  kit.shape(cloth, carve([
    row(0.117, 0.538, 0.276, 0.266), row(0.144, 0.553, 0.29, 0.247),
    row(0.424, 0.524, 0.28, 0.219), row(0.43, 0.524, 0.28, -0.172),
    row(0.571, 0.516, 0.28, -0.194), row(0.659, 0.445, 0.269, -0.199),
    row(0.682, 0.31, 0.236, -0.166),
  ]))
  kit.shape(hem, carve([row(0.149, 0.558, 0.293, 0.241), row(0.187, 0.554, 0.292, 0.238)], { closed: false }))
}

function shoe(kit: Kit<string>, name: string) {
  kit.ball(name, 0.1, { at: [0, 0.079, 0.083], scale: [0.97, 0.79, 1.68], segments: 9 })
  kit.drum(name, 0.103, 0.102, 0.045, { at: [0, 0.031, 0.08], scale: [1, 1, 1.7], segments: 10, bevel: 0, shade: 0.48 })
}

function dagger(kit: Kit<string>, steel: string, grip: string) {
  // Runs along -y from the hand, wide enough to read from across the hall.
  kit.drum(grip, 0.021, 0.021, 0.15, { at: [0, 0, 0], segments: 8 })
  kit.ball(grip, 0.034, { at: [0, 0.085, 0], segments: 8 })
  kit.box(grip, [0.13, 0.026, 0.045], { at: [0, -0.08, 0], bevel: 0.01 })
  kit.box(steel, [0.062, 0.22, 0.016], { at: [0, -0.2, 0], bevel: 0.006, shade: 1 })
  kit.drum(steel, 0.036, 0.001, 0.13, { at: [0, -0.37, 0], scale: [1, 1, 0.25], segments: 4, bevel: 0, shade: 1 })
}

const byName = <Name extends string>(looks: Record<Name, SurfaceLook>, make: (kit: Kit<string>) => void) =>
  Object.fromEntries(build(looks, (kit) => make(kit as unknown as Kit<string>), 15).map(({ name, geometry }) => [name, geometry])) as Record<Name, ReturnType<typeof build>[number]['geometry']>

export const DAGGER_LOOKS = {
  steel: { gloss: 0.45, tile: 1, tint: '#e6ecf5' },
  grip: { tile: 1, tint: '#7d4a2a' },
} satisfies Record<string, SurfaceLook>

/** Only the heads need separate geometry for each profile. */
export const PROFILES = ['square', 'long', 'round', 'high'] as const
export const heads = cachedModel(() => PROFILES.map(profile =>
  byName({ face: WHITE, cap: WHITE }, kit => carvedHead(kit, 'face', 'cap', profile)),
))

export const senator = cachedModel(() => ({
  ...byName({ toga: WHITE, stripe: WHITE, skin: WHITE }, kit => {
    torso(kit, 'toga', 'toga', 'skin')
    fold(kit, 'toga', 'stripe', true)
  }),
  ...byName({ skirt: WHITE, hem: WHITE }, kit => fold(kit, 'skirt', 'hem', false)),
  ...byName({ lap: WHITE, lapHem: WHITE }, kit => lap(kit, 'lap', 'lapHem')),
  ...byName({ sleeve: WHITE, hand: WHITE }, kit => arm(kit, 'sleeve', 'hand')),
  ...byName({ foot: WHITE }, kit => shoe(kit, 'foot')),
  ...byName(DAGGER_LOOKS, kit => dagger(kit, 'steel', 'grip')),
}))

export const CAESAR_LOOKS = {
  tunic: { tile: 0.7, tint: '#fff6e6' },
  purple: { tile: 0.7, tint: '#80245b' },
  gold: { gloss: 0.32, tile: 1, tint: '#ffc64d' },
  skin: { tile: 1.4, tint: '#d99156' },
  hair: { tile: 1.4, tint: '#d9c9b9' },
  leaf: { tile: 1, tint: '#7f9531' },
  shoe: { tile: 1, tint: '#a63c2c' },
  paper: { tile: 1, tint: '#ffedc4' },
  blood: { tile: 1.2, tint: '#a3161c' },
  ...DAGGER_LOOKS,
} satisfies Record<string, SurfaceLook>

const part = (make: (kit: Kit<keyof typeof CAESAR_LOOKS>) => void) => build(CAESAR_LOOKS, make, 15)
const loose = (make: (kit: Kit<string>) => void) => part((kit) => make(kit as unknown as Kit<string>))

/** Caesar comes in pieces, because his toga is pulled from his shoulder and later over his head. */
export const caesar = cachedModel(() => ({
  torso: loose(kit => torso(kit, 'tunic', 'purple', 'skin')),
  sash: loose(kit => fold(kit, 'purple', 'gold', true)),
  head: part(kit => {
    carvedHead(kit, 'skin', 'hair', 'laurel')
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const a = side * (0.68 + i * 0.435)
      kit.within({ at: [0.198 * Math.sin(a), 0.175 - i * 0.023, 0.223 * Math.cos(a) - 0.03], turn: [0, a, side * 0.88] }, () => {
        kit.lathe('leaf', [[0, -0.086], [0.045, -0.022], [0.039, 0.024], [0, 0.113]], { scale: [1, 1, 0.49], segments: 6, shade: i % 2 ? 0.86 : 1.14 })
      })
    }
  }),
  skirt: loose(kit => fold(kit, 'purple', 'gold', false)),
  lap: loose(kit => lap(kit, 'purple', 'gold')),
  arm: loose(kit => arm(kit, 'purple', 'skin')),
  palm: part(kit => {
    kit.box('skin', [0.142, 0.213, 0.071], { at: [0, 0.076, 0], bevel: 0.034 })
    kit.ball('skin', 0.036, { at: [0.075, 0.038, 0.023], scale: [0.82, 1.65, 1], turn: [0.4, 0, -0.5], segments: 8 })
  }),
  note: part(kit => kit.drum('paper', 0.032, 0.032, 0.26, { at: [0.164, 1.017, 0.313], turn: [0.14, 0, 1.28], segments: 8 })),
  shoe: loose(kit => shoe(kit, 'shoe')),
  mantle: part(kit => kit.lathe('purple', [[0, 0.8], [0.302, 0.8], [0.302, 1.218], [0.245, 1.288], [0.115, 1.332], [0.106, 1.318]], { segments: 16, scale: [1, 1, 0.8] })),
  hood: part(kit => kit.lathe('purple', [[0, 1.21], [0.296, 1.236], [0.24, 1.51], [0.256, 1.69], [0.195, 1.813], [0.119, 1.856], [0, 1.868]], { segments: 14, scale: [1, 1, 1.19] })),
  dagger: loose((kit) => dagger(kit, 'steel', 'grip')),
  stain: part((kit) => {
    // Flat patches that follow the curve of the chest
    kit.ball('blood', 0.075, { scale: [1, 1, 0.4], segments: 12 })
    kit.ball('blood', 0.045, { at: [0.05, -0.05, 0.012], scale: [1, 1.2, 0.5], segments: 8 })
    for (const [x, length] of [[-0.02, 0.18], [0.02, 0.27], [0.055, 0.15]]) kit.drum('blood', 0.013, 0.018, length, { at: [x, -length / 2 - 0.02, 0.014 + x * 0.25], segments: 6 })
  }),
  pool: part((kit) => {
    for (const [x, z, r] of [[0, 0, 0.4], [0.33, 0.12, 0.25], [-0.34, 0.07, 0.24], [0.1, 0.26, 0.24], [0.56, 0.2, 0.12]]) kit.drum('blood', r, r, 0.012, { at: [x, 0.012, z], bevel: 0, segments: 22, shade: 0.9 })
  }),
}))
