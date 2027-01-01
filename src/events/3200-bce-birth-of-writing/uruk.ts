import { CatmullRomCurve3, DoubleSide, PlaneGeometry, Vector3 } from 'three'
import { chest, reach, sculptParts, stance, wrapSkirt } from '../../scene/sculpt'
import { carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'

const plaster = (tint: string) => ({ tint, tile: 2, material: 'plaster' } as const)
export const city = {
  sand: plaster('#dbac70'), mud: { tint: '#c98952', tile: 2, material: 'clay' as const }, shade: plaster('#72442c'),
  white: plaster('#ffebc1'), brick: plaster('#b26741'), wood: { tint: '#6d4228', tile: 2, material: 'oak' as const },
  leaves: { tint: '#587638', tile: 1, side: DoubleSide }, tips: { tint: '#91a34c', tile: 1, side: DoubleSide },
  linen: { tint: '#ffe0a6', tile: 0.24, material: 'linen' as const },
  sash: { tint: '#a74b29', tile: 0.23, material: 'linen' as const },
  hair: { tint: '#322220', tile: 1 }, skin: { tint: '#a75233', tile: 1 }, gold: plaster('#f4b545'),
}
type City = Kit<keyof typeof city>

function shrine(k: City) {
  k.box('mud', [11.5, 5.2, 8.6], { at: [0, 2.6, 0], bevel: 0.1 })
  for (let i = -5; i <= 5; i++) k.box('sand', [0.87, 5.2, 0.55], { at: [i * 1.04, 2.6, 4.3] })
  for (let i = 0; i < 22; i++) k.box('sand', [0.41, (i + 1) * 0.236, 1.83], { at: [-4.3 + i * 0.39, (i + 1) * 0.118, 5.39] })
  k.box('sand', [11.74, 0.24, 8.96], { at: [0, 5.18, 0] })
  k.box('white', [7.6, 3.36, 5.44], { at: [0, 6.96, 0], bevel: 0.08 })
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      k.box('white', [0.57, 3.56, 0.43], { at: [sign * (0.77 + i * 0.94), 7.07, 2.81] })
      k.box('white', [0.38, 3.56, 0.63], { at: [sign * 3.84, 7.07, 2.4 - i * 1.57] })
    }
  }
  k.box('shade', [1.02, 2.33, 0.12], { at: [0, 6.43, 2.72] })
}

function palm(k: City) {
  const rand = seeded(81)
  k.tube('wood', new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.06, 3.3, 0), new Vector3(0.6, 6.4, 0)]), 0.188, { segments: 10 })
  for (let j = 0; j < 17; j++) {
    const blade = new PlaneGeometry(1, 1, 2, 20)
    const { position, uv } = blade.attributes
    for (let i = 0; i < position.count; i++) {
      const t = uv.getY(i)
      const width = (uv.getX(i) - 0.5) * (i % 6 < 3 ? 0.77 : 0.53) * Math.sin(Math.PI * t)
      position.setXYZ(i, width, Math.sin(t * 2.84) * 0.96 - t * t * 1.26 - Math.abs(width) * 0.62, t * 2.66)
    }
    blade.computeVertexNormals()
    k.within({ at: [0.6, 6.4, 0], turn: [0, j * 2.4, 0] }, () => {
      k.shape(j % 3 ? 'leaves' : 'tips', blade, { turn: [0.13 - j * 0.057, 0, 0], scale: 0.79 + rand() * 0.38 })
    })
  }
}

// A carrier holds a shallow bowl at the waist.
function carrier(k: City) {
  // The farther arm cradles the foot of the bowl. The near thumb hooks the rim.
  stance(k, 'skin', 0.145, 0.175, 0.045)
  wrapSkirt(k, 'linen', 'sash', 0.175, 0.265)
  k.within({ at: [-0.052, -0.035, 0.075], turn: [-0.1, 0.16, -0.08] }, () => {
    k.shape('skin', chest(), { shade: 1 })
    k.within({ at: [0, 1.412, 0.043], turn: [0.19, -0.39, 0.045] }, () => carvedHead(k, 'skin', 'hair', 'square'))
  })
  reach(k, 'skin', -1, [-0.207, 1.08, 0.003], [-0.351, 0.826, 0.111], [-0.145, 0.89, 0.411], true, -0.32)
  reach(k, 'skin', 1, [0.274, 1.04, -0.052], [0.396, 0.836, 0.132], [0.33, 1.032, 0.422], false, -0.82)
  k.within({ at: [0.038, 0.929, 0.416] }, () => {
    k.lathe('mud', [[0, 0], [0.16, 0], [0.183, 0.014], [0.238, 0.058], [0.298, 0.132],
      [0.319, 0.18], [0.334, 0.196], [0.333, 0.21], [0.306, 0.212], [0.289, 0.176]], { segments: 36 })
    k.ball('gold', 0.307, { at: [0, 0.188, 0], scale: [1, 0.31, 1], segments: 24 })
    const rand = seeded(314)
    for (let i = 0; i < 80; i++) {
      const r = Math.sqrt(rand()) * 0.288, a = i * 2.4
      k.ball('gold', 0.014, { at: [r * Math.sin(a), 0.188 + 0.092 * Math.sqrt(1 - (r / 0.307) ** 2), r * Math.cos(a)],
        turn: [0, rand() * 3, 0.35], scale: [1.64, 0.74, 0.84], segments: 8, shade: 0.78 + 0.42 * rand() })
    }
  })
}

function streets(k: City) {
  const rand = seeded(572)
  k.box('sand', [160, 0.3, 160], { at: [0, -0.15, 0], bevel: 0 })
  for (let i = 0; i < 100; i++) {
    const angle = i * 2.4
    const radius = 15 + rand() * 28
    const h = 2.8 + rand() * 3.52
    const x = radius * Math.cos(angle), z = radius * Math.sin(angle)
    if (z < -6 && x < -5 && x > -21) continue
    k.within({ at: [x, 0, z], turn: [0, rand() * 0.49, 0] }, () => {
      k.box(i % 3 ? 'sand' : 'mud', [5.4, h, 5.6], { at: [0, h / 2, 0], bevel: 0.06 })
      k.box('shade', [1.1, 2.27, 0.13], { at: [0.82, 1.13, 2.81], bevel: 0 })
      for (let j = -2; j <= 2; j++) k.box('wood', [0.2, 0.2, 0.53], { at: [j, h - 0.42, 2.8], bevel: 0 })
    })
  }
  k.box('mud', [8, 1.88, 3.3], { at: [-7.6, 0.94, -10.59] })
  k.box('mud', [38, 1.75, 0.88], { at: [0, 0.875, -8.7] })
  k.box('sand', [38, 0.23, 1], { at: [0, 1.78, -8.7] })
}

export const palms: Vec[] = [[-11.25, 0, -7.7], [-14.2, 0, -10.2], [7, 0, -11.2], [9.4, 0, -9], [3.7, 0, -16.3]]
export const uruk = cachedModel(() => ({
  streets: build(city, streets), palm: build(city, palm), temple: build(city, shrine), carrier: sculptParts(build(city, carrier)),
}))
