import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { seeded } from './motion'

/** Small seamless tiles drawn once, without an image fetch or a texture decoder. */
export type Finish = 'brick' | 'wood' | 'slate' | 'contact'
const tiles = new Map<Finish, CanvasTexture>()

export function finish(name: Finish) {
  const cached = tiles.get(name)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  const size = 256
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const random = seeded(516)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  if (name === 'contact') {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.52, '#ffffff96')
    gradient.addColorStop(1, '#ffffff00')
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  } else if (name === 'wood') {
    for (let i = 0; i < 76; i++) {
      ctx.strokeStyle = i % 2 ? '#9a58291a' : '#72351d0e'
      ctx.lineWidth = 0.6 + random() * 2.8
      ctx.beginPath()
      for (let y = 0; y <= size; y += 4) {
        ctx.lineTo(i * 3.4 + 2.8 * Math.sin(i * 0.17 + y * Math.PI / 128), y)
      }
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = name === 'brick' ? '#b49591' : '#afaab1'
    ctx.fillRect(0, 0, size, size)
    const w = name === 'brick' ? 64 : 32
    for (let row = 0; row < 8; row++) {
      for (let x = -(row % 2) * w / 2; x < size; x += w) {
        const light = 86 + random() * 14
        ctx.beginPath()
        ctx.roundRect(x + 1, row * 32 + 1, w - 2, 30, 4)
        const bevel = ctx.createLinearGradient(0, row * 32, 0, row * 32 + 32)
        bevel.addColorStop(0, '#fff')
        bevel.addColorStop(0.18, `hsl(35 35% ${light}%)`)
        bevel.addColorStop(0.84, `hsl(35 35% ${light}%)`)
        bevel.addColorStop(1, '#b8a7a3')
        ctx.fillStyle = bevel
        ctx.fill()
      }
    }
  }
  const tile = new CanvasTexture(canvas)
  tile.colorSpace = SRGBColorSpace
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.anisotropy = 2
  tiles.set(name, tile)
  return tile
}
