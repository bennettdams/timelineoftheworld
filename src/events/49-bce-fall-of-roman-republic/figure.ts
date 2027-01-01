import { hand as makeHand, lowerArm, sculpt, sculptParts } from '../../scene/sculpt'
import { carve, carvedHead, drape } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import type { SurfaceLook } from '../../scene/Surface'

export const WHITE = { tile: 0.2, tint: '#ffffff' }
export const WAIST_DROP = 0.41
export const SHOULDER: Vec = [-0.245, 1.2, 0]
export const HEAD: Vec = [0, 1.565, 0.045]
export const ELBOW = 0.314
export const WRIST = 0.268

/** Sweep the lower edge from the hip, under the free arm, up over
 * the opposite shoulder. The border is cut from the same surface. */
function wrap(kit: Kit<string>, cloth: string, trim: string) {
  const edge = (t: number, extra: number): Vec[] =>
    Array.from({ length: 36 }, (_, i) => {
      const a = i * Math.PI / 18
      const x = Math.sin(a), z = Math.cos(a)
      const left = Math.max(0, x)
      const drop = 0.75 + 0.058 * x - 0.145 * z - 0.09 * z * z
      const top = 1.178 + 0.18 * x - 0.027 * z
      const y = drop + (top - drop) * t - 0.063 * z * z * Math.sin(t * Math.PI) + 0.044 * x * Math.sin(2 * t * Math.PI)
      const tuck = Math.sin(4 * a + t * 1.8) * (1 - t) * 0.037
      const r = 0.308 - 0.039 * t + 0.068 * left * (1 - t) + extra + tuck
      return [r * x, y, (r * 0.85 + left * 0.024) * z + (1 - t) * 0.037]
    })
  const folds = carve([
    edge(0, -0.052), edge(0.018, 0.031), edge(0.24, 0.02),
    edge(0.39, 0.007), edge(0.475, -0.014), edge(0.5, 0.019), edge(0.55, 0.035),
    edge(0.7, 0.003), edge(0.732, -0.014), edge(0.754, 0.016), edge(0.797, 0.033), edge(0.93, 0.01),
    edge(1, -0.005), edge(1, -0.11),
  ], { closed: false })
  kit.shape(cloth, folds, { shade: 0.98 })
  // Keep a little cool shade inside the two gathers, even in direct sun.
  const position = folds.getAttribute('position')
  const color = folds.getAttribute('color')
  for (let i = 0; i < position.count; i++) {
    const radius = Math.hypot(position.getX(i), position.getZ(i) / 0.85)
    const shade = Math.min(1, Math.max(0.52, (radius - 0.215) * 8.5))
    color.setXYZ(i, shade, shade * 0.97, 0.28 + 0.72 * shade)
  }
  kit.shape(trim, carve([edge(0.08, 0.034), edge(0.206, 0.03)], { closed: false }), { shade: 1 })
}

/** Cloth over Cimber's tucked arm. The hem hangs from the shoulder and
 * the border sweeps up from the leading edge, over two broad pleats. */
function shawl(kit: Kit<string>) {
  const edge = (t: number, extra = 0): Vec[] =>
    Array.from({ length: 36 }, (_, i) => {
      const a = i * Math.PI / 18
      const x = Math.sin(a), z = Math.cos(a)
      const fold = Math.sin(4 * a + t * 2.4) * 0.028 * (1 - t)
      const width = 0.225 - t * 0.092 + fold + extra
      const depth = 0.472 - t * 0.31 + fold + extra
      const drop = -0.626 - 0.185 * z - 0.064 * x
      return [width * x, drop * (1 - t) + 0.096 * t, depth * z - 0.128 * (1 - t)]
    })
  const folds = carve([
    edge(0, -0.044), edge(0.018, 0.016), edge(0.28),
    edge(0.313, -0.018), edge(0.373, 0.032), edge(0.685, 0.018),
    edge(0.725, -0.008), edge(0.76, 0.014), edge(0.935), edge(1, -0.056),
  ])
  kit.shape('shawl', folds, { shade: 0.96 })
  kit.shape('band', carve([edge(0.381, 0.04), edge(0.493, 0.037)], { closed: false }))
}

/** The weight of the folds shifts from one knee to the other. */
function skirt(kit: Kit<string>, cloth: string, trim: string) {
  const edge = (y: number, radius: number): Vec[] =>
    Array.from({ length: 36 }, (_, i) => {
      const a = i * Math.PI / 18
      const tuck = Math.cos(5 * a + y * 3.2) + 0.45 * Math.sin(3 * a - y)
      const r = radius * (1 + (0.134 - y * 0.094) * tuck)
      return [r * Math.sin(a), y + 0.054 * Math.sin(a) + 0.022 * tuck, r * Math.cos(a) * 0.89]
    })
  const rows = [
    edge(0.142, 0.327), edge(0.154, 0.364), edge(0.265, 0.349),
    edge(0.51, 0.302), edge(0.756, 0.267), edge(0.92, 0.251),
  ]
  const occlusion = rows.map(row => row.map(([, y], i) => {
    const crest = Math.cos(5 * i * Math.PI / 18 + y * 3.2)
    return 1 + 0.32 * Math.min(0, crest)
  }))
  kit.shape(cloth, carve(rows, { occlusion }), { shade: 0.86 })
  kit.shape(trim, carve([edge(0.17, 0.369), edge(0.205, 0.364)], { closed: false }))
}

function torso(kit: Kit<string>, tunic: string, skin: string) {
  kit.lathe(tunic, [[0, 0.775], [0.241, 0.79], [0.25, 1.02], [0.278, 1.195], [0.228, 1.27], [0.108, 1.311], [0, 1.311]], { segments: 24, scale: [1, 1, 0.77] })
  kit.drum(skin, 0.091, 0.129, 0.273, { at: [0, 1.384, 0.009], turn: [0.24, 0, 0], segments: 18, bevel: 0 })
}

/** Cut a bell sleeve with a turned lip. Each piece hangs from its own joint. */
function sleeve(kit: Kit<string>, cloth: string, skin: string) {
  const cuff = (y: number, r: number): Vec[] =>
    Array.from({ length: 24 }, (_, i) => {
      const a = i * Math.PI / 12
      const fold = 1 + 0.105 * Math.sin(4 * a + y * 6) + 0.049 * Math.cos(3 * a - y * 7)
      return [r * Math.sin(a) * fold, y + 0.044 * Math.sin(a), r * Math.cos(a) * fold]
    })
  kit.shape(cloth, carve([
    cuff(-0.221, 0.094), cuff(-0.266, 0.139), cuff(-0.271, 0.155),
    cuff(-0.253, 0.163), cuff(-0.235, 0.15), cuff(-0.146, 0.139),
    cuff(-0.084, 0.124), cuff(-0.053, 0.134), cuff(0.025, 0.12),
    cuff(0.066, 0.096), cuff(0.094, 0.045),
  ]), { shade: 0.96 })
  kit.shape(skin, drape([
    [-0.366, 0.032, 0.032, 0], [-0.344, 0.063, 0.061, 0], [-0.304, 0.078, 0.077, 0],
    [-0.238, 0.084, 0.089, 0], [-0.164, 0.09, 0.096, 0],
  ]))
}

function forearm(kit: Kit<string>, skin: string) {
  kit.shape(skin, lowerArm(WRIST), { shade: 1 })
}

function hand(kit: Kit<string>, skin: string) {
  kit.within({ at: [0, -0.077, 0], turn: [0, Math.PI / 2, 0] }, () => makeHand(kit, skin, true, -1))
}

function lap(kit: Kit<string>, cloth: string, hem: string, border: 'ankle' | 'knee') {
  // The cloth pulls taut across one knee and pools between the ankles.
  const row = (y: number, front: number, back: number, width: number, bias: number, extra = 0): Vec[] =>
    Array.from({ length: 36 }, (_, i) => {
      const a = i * Math.PI / 18
      const x = Math.sin(a), z = Math.cos(a)
      const crease = Math.cos(5 * a + y * 3.7) * 0.024 - Math.cos(3 * a - y * 2.4) * 0.023
      const depth = (front - back) / 2
      return [
        (width + crease + extra) * x,
        y + bias * x + 0.029 * z + 0.45 * crease,
        back + depth + (depth + crease + extra) * z,
      ]
    })
  const low = (extra = 0) => row(0.293, 0.617, 0.154, 0.327, 0.108, extra)
  const high = (extra = 0) => row(0.359, 0.608, 0.143, 0.318, 0.106, extra)
  const folds = carve([
    row(0.117, 0.642, 0.134, 0.334, 0.042), row(0.134, 0.666, 0.127, 0.364, 0.043),
    low(), high(), row(0.437, 0.585, 0.126, 0.299, 0.048),
    row(0.456, 0.596, -0.212, 0.331, 0.036), row(0.516, 0.589, -0.229, 0.33, 0.069),
    row(0.56, 0.54, -0.204, 0.302, 0.087), row(0.622, 0.521, -0.191, 0.308, 0.089),
    row(0.712, 0.352, -0.153, 0.258, 0.057), row(0.754, 0.236, -0.094, 0.172, 0.035),
  ])
  kit.shape(cloth, folds, { shade: 0.93 })
  if (border === 'ankle') {
    kit.shape(hem, carve([
      row(0.143, 0.671, 0.122, 0.37, 0.047), row(0.176, 0.661, 0.125, 0.364, 0.06),
    ], { closed: false }))
  } else {
    kit.shape(hem, carve([low(0.006), high(0.006)], { closed: false }))
  }
}

function shoe(kit: Kit<string>, name: string) {
  kit.ball(name, 0.105, { at: [0, 0.069, 0.102], scale: [0.97, 0.79, 1.78], segments: 16 })
  kit.drum(name, 0.072, 0.088, 0.252, { at: [0, 0.193, 0.012], segments: 18, bevel: 0.012 })
  for (const z of [0.096, 0.196]) {
    kit.drum(name, 0.107, 0.107, 0.045, { at: [0, 0.062, z], turn: [Math.PI / 2, 0, 0], scale: [1, 1, z > 0.1 ? 0.74 : 0.9], open: true, arc: [Math.PI / 2, Math.PI], segments: 8, shade: 0.19 })
  }
  kit.drum(name, 0.11, 0.11, 0.047, { at: [0, 0.026, 0.102], scale: [1, 1, 1.76], segments: 12, bevel: 0, shade: 0.14 })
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
  Object.fromEntries(build(looks, (kit) => make(kit as unknown as Kit<string>), 15).map(({ name, geometry }) => [name, sculpt(geometry, name === 'face' ? 0 : 1.16)])) as Record<Name, ReturnType<typeof build>[number]['geometry']>

export const DAGGER_LOOKS = {
  steel: { material: 'iron', tile: 1, tint: '#e6ecf5' },
  grip: { material: 'leather', tile: 1, tint: '#7d4a2a' },
} satisfies Record<string, SurfaceLook>

/** Only the heads need separate geometry for each profile. */
export const PROFILES = ['square', 'long', 'round', 'high'] as const
export const heads = cachedModel(() => PROFILES.map(profile =>
  byName({ face: WHITE, cap: WHITE }, kit => carvedHead(kit, 'face', 'cap', profile)),
))

export const senator = cachedModel(() => ({
  ...byName({ toga: WHITE, stripe: WHITE, skin: WHITE }, kit => {
    torso(kit, 'toga', 'skin')
    wrap(kit, 'toga', 'stripe')
  }),
  ...byName({ shawl: WHITE, band: WHITE }, shawl),
  ...byName({ skirt: WHITE, hem: WHITE }, kit => skirt(kit, 'skirt', 'hem')),
  ...byName({ lap: WHITE, lapHem: WHITE }, kit => lap(kit, 'lap', 'lapHem', 'knee')),
  ...byName({ sleeve: WHITE, elbow: WHITE }, kit => sleeve(kit, 'sleeve', 'elbow')),
  ...byName({ forearm: WHITE }, kit => forearm(kit, 'forearm')),
  ...byName({ hand: WHITE }, kit => hand(kit, 'hand')),
  ...byName({ foot: WHITE }, kit => shoe(kit, 'foot')),
  ...byName(DAGGER_LOOKS, kit => dagger(kit, 'steel', 'grip')),
}))

export const CAESAR_LOOKS = {
  tunic: { material: 'linen', tile: 0.2, tint: '#fff6e6' },
  purple: { material: 'linen', tile: 0.2, tint: '#882654' },
  gold: { material: 'bronze', tile: 1, tint: '#ffc64d' },
  skin: { tile: 1.4, tint: '#eaa15b' },
  hair: { material: 'hair', tile: 1.4, tint: '#d9c9b9' },
  leaf: { tile: 1, tint: '#7f9531' },
  shoe: { material: 'leather', tile: 1, tint: '#df9449' },
  paper: { material: 'paper', tile: 1, tint: '#ffedc4' },
  blood: { tile: 1.2, tint: '#a3161c' },
  ...DAGGER_LOOKS,
} satisfies Record<string, SurfaceLook>

const part = (make: (kit: Kit<keyof typeof CAESAR_LOOKS>) => void) => sculptParts(build(CAESAR_LOOKS, make, 15))
const loose = (make: (kit: Kit<string>) => void) => part((kit) => make(kit as unknown as Kit<string>))

/** The rolled upper edge runs down from the left shoulder across the chest. */
function mantle(kit: Kit<keyof typeof CAESAR_LOOKS>) {
  kit.lathe('purple', [[0, 0.8], [0.255, 0.8], [0.269, 1.218], [0.245, 1.288], [0.115, 1.332], [0.106, 1.318]], { segments: 16, scale: [1, 1, 0.8] })
  const edge = (offset: number, radius: number): Vec[] =>
    Array.from({ length: 36 }, (_, i) => {
      const a = i * Math.PI / 18
      const x = Math.sin(a), z = Math.cos(a)
      const fold = radius + 0.015 * Math.sin(5 * a + offset * 8)
      return [fold * x, 1.18 + 0.13 * x - 0.112 * z + offset, fold * z * 0.91]
    })
  kit.shape('purple', carve([
    edge(-0.094, 0.214), edge(-0.081, 0.344), edge(-0.013, 0.32),
    edge(0.008, 0.29), edge(0.028, 0.315), edge(0.065, 0.29), edge(0.084, 0.177),
  ], { closed: false }))
  kit.shape('gold', carve([edge(-0.074, 0.349), edge(-0.049, 0.342)], { closed: false }))
}

/** Caesar comes in pieces, because his toga is pulled from his shoulder and later over his head. */
export const caesar = cachedModel(() => ({
  torso: loose(kit => torso(kit, 'tunic', 'skin')),
  sash: loose(kit => wrap(kit, 'purple', 'gold')),
  head: part(kit => {
    carvedHead(kit, 'skin', 'hair', 'laurel')
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const a = side * (0.66 + i * 0.554)
      kit.within({ at: [0.195 * Math.sin(a), 0.188 - i * 0.029, 0.223 * Math.cos(a) - 0.03], turn: [0, a, side * 0.88] }, () => {
        kit.lathe('leaf', [[0, -0.086], [0.055, -0.022], [0.049, 0.024], [0, 0.113]], { scale: [1, 1, 0.49], segments: 6, shade: i % 2 ? 0.86 : 1.14 })
      })
    }
  }),
  skirt: loose(kit => skirt(kit, 'purple', 'gold')),
  lap: loose(kit => lap(kit, 'purple', 'gold', 'ankle')),
  sleeve: loose(kit => sleeve(kit, 'purple', 'skin')),
  forearm: loose(kit => forearm(kit, 'skin')),
  hand: loose(kit => hand(kit, 'skin')),
  note: part(kit => kit.drum('paper', 0.032, 0.032, 0.26, { at: [0, -0.083, 0.056], turn: [0.14, 0, 1.28], segments: 8 })),
  shoe: loose(kit => shoe(kit, 'shoe')),
  mantle: part(mantle),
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
