import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGFormat } from 'three'
import { cachedModel } from '../../scene/model'
import { drawCoastlines } from '../../scene/coastlines'

const WIDTH = 2048
const HEIGHT = 1024

/**
 * How far inland every place is, from 0 at sea to 255 on land, with a soft slope along the coast.
 * Cutting that slope at different heights gives the layers of the land their rounded edge.
 */
export const coast = cachedModel(() => {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  drawCoastlines(ctx)

  const pixels = ctx.getImageData(0, 0, WIDTH, HEIGHT).data
  let field = new Float32Array(WIDTH * HEIGHT)
  for (let i = 0; i < field.length; i++) field[i] = pixels[i * 4]
  for (let pass = 0; pass < 2; pass++) field = blur(blur(field, true), false)

  // Rows start at the south pole. The land needs its value in the green channel, see Globe.tsx.
  const data = new Uint8Array(field.length * 2)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = ((HEIGHT - 1 - y) * WIDTH + x) * 2
      data[i] = data[i + 1] = field[y * WIDTH + x]
    }
  }
  const texture = new DataTexture(data, WIDTH, HEIGHT, RGFormat)
  texture.wrapS = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true

  /** 0 at sea, 1 inland. */
  const landAt = (lon: number, lat: number) => {
    const x = Math.floor(((((lon + 180) % 360) + 360) % 360) / 360 * WIDTH)
    const y = Math.min(HEIGHT - 1, Math.floor(((90 - lat) / 180) * HEIGHT))
    return field[y * WIDTH + x] / 255
  }
  return { texture, landAt }
})

/** Averages five neighbours in one direction. The map wraps around from east to west. */
function blur(field: Float32Array, across: boolean) {
  const result = new Float32Array(field.length)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let sum = 0
      for (let d = -2; d <= 2; d++) {
        const nx = across ? (x + d + WIDTH) % WIDTH : x
        const ny = across ? y : Math.min(HEIGHT - 1, Math.max(0, y + d))
        sum += field[ny * WIDTH + nx]
      }
      result[y * WIDTH + x] = sum / 5
    }
  }
  return result
}
