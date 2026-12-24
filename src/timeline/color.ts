import type { Category } from '../events/schema'

/**
 * Every moment in history has its own wall colour, like the rooms of a museum.
 * The timeline and the event pages share it, so the colour tells you when you are.
 * Axis position, then lightness, chroma and hue (OKLCH).
 */
const WALLS: [number, number, number, number][] = [
  [-3200, 0.41, 0.085, 36],
  [-1200, 0.42, 0.075, 62],
  [0, 0.39, 0.055, 105],
  [900, 0.37, 0.06, 158],
  [1500, 0.36, 0.062, 200],
  [1712, 0.36, 0.08, 243],
  [1789, 0.36, 0.1, 14],
  [1880, 0.36, 0.085, 345],
  [1969, 0.35, 0.095, 295],
  [2030, 0.35, 0.09, 275],
]

type Lab = [number, number, number]

const LABS = WALLS.map(([position, lightness, chroma, hue]): [number, Lab] => {
  const angle = (hue * Math.PI) / 180
  return [position, [lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)]]
})

function wallAt(position: number): Lab {
  const next = LABS.findIndex(([end]) => end > position)
  if (next === 0) return LABS[0][1]
  if (next === -1) return LABS[LABS.length - 1][1]
  const [start, a] = LABS[next - 1]
  const [end, b] = LABS[next]
  const t = (position - start) / (end - start)
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Lab
}

/** `soften` averages over that many years, so short eras do not turn into stripes when zoomed out. */
export function wallColor(position: number, lighter = 0, soften = 0) {
  const samples = soften ? [-1, -0.5, 0, 0.5, 1].map((offset) => wallAt(position + offset * soften)) : [wallAt(position)]
  const [l, a, b] = [0, 1, 2].map((i) => samples.reduce((sum, lab) => sum + lab[i], 0) / samples.length)
  return `oklab(${(l + lighter).toFixed(4)} ${a.toFixed(4)} ${b.toFixed(4)})`
}

export const categoryColor: Record<Category, string> = {
  politics: 'oklch(0.82 0.13 55)',
  technology: 'oklch(0.85 0.1 215)',
  science: 'oklch(0.86 0.14 135)',
  culture: 'oklch(0.8 0.12 345)',
  society: 'oklch(0.9 0.13 98)',
}
