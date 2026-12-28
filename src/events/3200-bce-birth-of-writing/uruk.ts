import { CatmullRomCurve3, DoubleSide, PlaneGeometry, Vector3 } from 'three'
import { carvedHead } from '../../scene/character'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'

const plaster = (tint: string) => ({ tint, tile: 2, finish: 'plaster' } as const)
export const city = {
  sand: plaster('#dbac70'), mud: plaster('#c98952'), shade: plaster('#72442c'),
  white: plaster('#ffebc1'), brick: plaster('#b26741'), wood: plaster('#6d4228'),
  leaves: { tint: '#587638', tile: 1, side: DoubleSide }, tips: { tint: '#91a34c', tile: 1, side: DoubleSide },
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
  for (const side of [-1, 1]) {
    k.drum('skin', 0.096, 0.069, 0.56, { at: [side * 0.123, 0.31, side * 0.07], turn: [-side * 0.25, 0, 0] })
    k.box('skin', [0.17, 0.13, 0.27], { at: [side * 0.123, 0.067, side * 0.15 + 0.06], bevel: 0.05 })
    k.tube('skin', new CatmullRomCurve3([new Vector3(side * 0.21, 1.12, 0), new Vector3(side * 0.33, 0.86, 0.07), new Vector3(side * 0.25, 1, 0.42)]), 0.077, { segments: 8 })
    k.ball('skin', 0.093, { at: [side * 0.25, 1, 0.42] })
    k.ball('skin', 0.046, { at: [side * 0.23, 1.08, 0.43] })
  }
  k.drum('skin', 0.279, 0.19, 0.46, { at: [0, 0.94, 0], scale: [1, 1, 0.63], bevel: 0.065 })
  k.drum('skin', 0.12, 0.136, 0.21, { at: [0, 1.21, 0] })
  k.drum('white', 0.22, 0.33, 0.53, { at: [0, 0.56, 0], scale: [1, 1, 0.82] })
  k.drum('brick', 0.238, 0.254, 0.09, { at: [0, 0.76, 0], scale: [1, 1, 0.82] })
  k.drum('mud', 0.336, 0.171, 0.224, { at: [0, 1.04, 0.41] })
  k.ball('gold', 0.309, { at: [0, 1.15, 0.41], scale: [1, 0.3, 1] })
  k.within({ at: [0, 1.44, 0], turn: [0.12, 0, 0] }, () => carvedHead(k, 'skin', 'hair', 'square'))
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
  streets: build(city, streets), palm: build(city, palm), temple: build(city, shrine), carrier: build(city, carrier),
}))
