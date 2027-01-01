import { carve, drape } from '../../scene/character'
import type { Kit, Vec } from '../../scene/kit'
import { fingers } from '../../scene/sculpt'
import type { Piece } from './figure'

/** One continuous profile from the wrist into the elbow. The swell sits
 * towards the elbow, with a flatter underside and a narrow wrist. */
function forearm(kit: Kit<Piece>) {
  const ring = (y: number, width: number, depth: number, offset = 0): Vec[] =>
    Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8
      const x = Math.sin(a), z = Math.cos(a)
      return [width * x, y, offset + depth * z * (1 - 0.06 * z)]
    })
  const arm = carve([
    ring(-0.1, 0.014, 0.013), ring(-0.089, 0.018, 0.017),
    ring(-0.076, 0.019, 0.018), ring(-0.05, 0.024, 0.023, 0.001),
    ring(-0.029, 0.028, 0.027, 0.002), ring(-0.012, 0.029, 0.028, 0.001),
    ring(0.005, 0.027, 0.026), ring(0.018, 0.02, 0.019), ring(0.025, 0.009, 0.009),
  ])
  kit.shape('arm', arm, { shade: 1 })
  // Warm half-tone beneath the cuff and at the crook of the elbow.
  const pos = arm.getAttribute('position'), color = arm.getAttribute('color')
  for (let i = 0; i < pos.count; i++) {
    const shade = Math.min(1, Math.max(0, (pos.getY(i) + 0.039) / 0.047))
    color.setXYZ(i, 1 - 0.19 * shade, 1 - 0.38 * shade, 1 - 0.36 * shade)
  }

  // A guard's coat continues past the elbow to a turned-back wrist cuff.
  kit.shape('coatArm', drape([
    [-0.093, 0.022, 0.021, 0], [-0.09, 0.029, 0.028, 0.02],
    [-0.068, 0.032, 0.03, 0.04], [-0.064, 0.027, 0.026, 0.035],
    [-0.053, 0.028, 0.027, 0.045], [-0.013, 0.034, 0.034, 0.04],
    [0.013, 0.032, 0.031, 0.025], [0.024, 0.017, 0.016, 0],
  ], 4))
}

function sleeve(kit: Kit<Piece>) {
  // Broad gathers running diagonally down from the shoulder. The raised
  // lip of the roll casts a thin shadow back onto the bunched linen.
  const row = (y: number, radius: number, tuck: number, tilt: number): Vec[] =>
    Array.from({ length: 20 }, (_, i) => {
      const a = i * Math.PI / 10
      const x = Math.sin(a), z = Math.cos(a)
      const pleat = Math.cos(3 * a + y * 18) + 0.42 * Math.sin(4 * a + y * 8)
      const r = radius + tuck * pleat
      return [x * r, y + tilt * (x + 0.38 * z) + tuck * pleat, z * r]
    })
  const linen = carve([
    row(-0.108, 0.028, 0, 0.004), row(-0.111, 0.038, 0.001, 0.004),
    row(-0.107, 0.044, 0.001, 0.005), row(-0.098, 0.046, 0.001, 0.005),
    row(-0.084, 0.047, 0.0015, 0.008), row(-0.08, 0.044, 0.001, 0.008),
    row(-0.079, 0.038, 0.001, 0.008), row(-0.069, 0.041, 0.004, 0.009),
    row(-0.056, 0.047, 0.005, 0.01), row(-0.027, 0.048, 0.003, 0.006),
    row(-0.006, 0.046, 0.002, 0.002), row(0.012, 0.039, 0.001, 0),
    row(0.025, 0.027, 0, 0), row(0.031, 0.012, 0, 0),
  ])
  kit.shape('sleeve', linen, { shade: 1 })
  const pos = linen.getAttribute('position'), color = linen.getAttribute('color')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const y = pos.getY(i) - (x + z * 0.38) * 0.18
    const light = y < -0.082 ? 1.07 : y > -0.025 ? 1
      : Math.max(0.56, Math.min(1, 1 - (0.047 - Math.hypot(x, z)) * 58))
    color.setXYZ(i, light, light, 0.2 + light * 0.8)
  }
}

// At street scale retain the same wrist, cuff and shoulder silhouette,
// with fewer intermediate sections on parts only a few pixels wide.
export function distantArms(kit: Kit<Piece>) {
  kit.shape('sleeve', drape([
    [-0.109, 0.039, 0.039, 0.03], [-0.091, 0.046, 0.046, 0.06],
    [-0.078, 0.039, 0.039, 0.05], [-0.047, 0.049, 0.049, 0.095],
    [-0.006, 0.046, 0.046, 0.055], [0.026, 0.022, 0.022, 0],
  ], 3))
  kit.lathe('arm', [[0.017, -0.097], [0.019, -0.077], [0.028, -0.027], [0.028, 0.006], [0.014, 0.023]], { segments: 9 })
  kit.lathe('coatArm', [[0.025, -0.091], [0.031, -0.067], [0.027, -0.064], [0.034, -0.006], [0.025, 0.021]], { segments: 9 })
  for (const piece of ['hand', 'palm'] as const) {
    kit.ball(piece, 0.025, { segments: 7, scale: piece === 'palm' ? [0.61, 1.53, 1] : [1, 1.08, 1] })
    kit.ball(piece, 0.011, { at: [0.018, 0, 0.017], segments: 5 })
  }
}

export function arms(kit: Kit<Piece>) {
  sleeve(kit)
  forearm(kit)
  fingers(kit, 'palm', true)
  fingers(kit, 'hand', false)
}
