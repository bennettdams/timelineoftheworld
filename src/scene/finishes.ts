import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { seeded } from './motion'

/** Small seamless tiles drawn once, without an image fetch or a texture decoder. */
export type Finish = 'brick' | 'wood' | 'slate' | 'stone' | 'plaster' | 'cloth' | 'clay' | 'metal' | 'contact'
const tiles = new Map<Finish, CanvasTexture>()
const size = 256

// Broken planes of colour, from broad patches down to flecks. Repeat marks
// crossing a boundary on the opposite edge, including the corners.
function flecks(ctx: CanvasRenderingContext2D, random: () => number, count: number, length: number, width: number, tilt: number, scatter: number, opacity: number) {
  for (let i = 0; i < count; i++) {
    const x = random() * size, y = random() * size
    const a = tilt + (random() - 0.5) * scatter
    const w = length * (0.25 + 0.75 * random()), h = width * (0.2 + 0.8 * random())
    const dx = Math.cos(a), dy = Math.sin(a)
    const r = w + h
    const light = random() < 0.62
    ctx.fillStyle = light ? '#fffdf0' : i % 2 ? '#937259' : '#796b83'
    ctx.globalAlpha = opacity * (0.45 + random() * 0.55) * (light ? 1 : 0.29)
    for (let u = x > size - r ? x - size : x; u < size + r; u += size) {
      for (let v = y > size - r ? y - size : y; v < size + r; v += size) {
        ctx.setTransform(dx, dy, -dy, dx, u, v)
        ctx.beginPath()
        ctx.moveTo(-w, h * 0.25)
        ctx.lineTo(-w * 0.38, -h)
        ctx.lineTo(w, -h * 0.46)
        ctx.lineTo(w * 0.68, h * 0.23)
        ctx.lineTo(-w * 0.16, h)
        ctx.fill()
      }
    }
  }
  ctx.resetTransform()
  ctx.globalAlpha = 1
}

function timber(ctx: CanvasRenderingContext2D, random: () => number) {
  // A flowing grain, swept around two knots. The long axis is v in Kit.
  for (let i = 0; i < 165; i++) {
    const x = random() * size
    const start = random() * size
    const length = 28 + random() * 212
    ctx.strokeStyle = i % 2 ? '#fffadc9c' : '#82422b40'
    ctx.lineWidth = i % 7 ? 0.6 + random() * 2.4 : 5
    ctx.beginPath()
    for (const offset of [-size, 0]) {
      for (let t = 0; t <= length; t += 3) {
        const y = start + t + offset
        const wave = Math.sin(y * Math.PI / 128 + x * 0.038)
        const bend = (x - 85) * Math.exp(-(((x - 85) / 22) ** 2 + ((y - 96) / 38) ** 2))
          + (x - 185) * Math.exp(-(((x - 185) / 18) ** 2 + ((y - 195) / 26) ** 2))
        const u = x + (wave * 3 + bend * 1.45) * Math.sin(x * Math.PI / size)
        if (!t) ctx.moveTo(u, y)
        else ctx.lineTo(u, y)
      }
    }
    ctx.stroke()
  }
  flecks(ctx, random, 1500, 14, 0.9, Math.PI / 2, 0.18, 0.6)
}

function courses(ctx: CanvasRenderingContext2D, random: () => number, name: 'brick' | 'slate' | 'stone') {
  const stone = name === 'stone'
  const w = name === 'slate' ? 32 : 64
  ctx.fillStyle = stone ? '#bcb1ad' : '#a29192'
  ctx.fillRect(0, 0, size, size)
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < size / w; col++) {
      const x = col * w - (row % 2) * w / 2
      const y = row * 32
      const bevel = ctx.createLinearGradient(0, y, 0, y + 32)
      const tone = `hsl(32 16% ${82 + random() * 13}%)`
      bevel.addColorStop(0, '#fff')
      bevel.addColorStop(0.13, tone)
      bevel.addColorStop(0.82, tone)
      bevel.addColorStop(1, stone ? '#cdbfba' : '#94837e')
      ctx.fillStyle = bevel
      const inset = stone ? 0.55 : 1.15
      ctx.beginPath()
      ctx.roundRect(x + inset, y + inset, w - inset * 2, 32 - inset * 2, 3)
      if (x < 0) ctx.roundRect(x + size + inset, y + inset, w - inset * 2, 32 - inset * 2, 3)
      ctx.fill()
    }
  }
  flecks(ctx, random, 1060, 15, 5, -0.5, 1.1, 0.44)
  flecks(ctx, random, 3200, 3, 1.8, -0.4, 3, 0.55)
}

export function finish(name: Finish) {
  const cached = tiles.get(name)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const random = seeded(516)
  if (name === 'contact') {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.52, '#ffffff96')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  } else {
    ctx.fillStyle = '#e1dfe2'
    ctx.fillRect(0, 0, size, size)
    if (name === 'wood') timber(ctx, random)
    else if (name === 'brick' || name === 'slate' || name === 'stone') courses(ctx, random, name)
    else if (name === 'cloth') {
      flecks(ctx, random, 650, 27, 5, -1.02, 0.75, 0.41)
      for (const angle of [-1.02, 0.55]) flecks(ctx, random, 2500, 7, 1.4, angle, 0.28, 0.42)
    } else if (name === 'metal') {
      flecks(ctx, random, 1200, 14, 2, 0, 0.32, 0.3)
      flecks(ctx, random, 2500, 2, 1, 0, 3, 0.6)
    } else {
      const clay = name === 'clay'
      flecks(ctx, random, 280, 28, 12, -0.52, 1.4, clay ? 0.22 : 0.32)
      flecks(ctx, random, 1300, 10, 4, -0.52, 2.5, 0.31)
      flecks(ctx, random, 4100, 2.5, 1.4, 0, 3, 0.52)
    }
  }
  const tile = new CanvasTexture(canvas)
  tile.colorSpace = SRGBColorSpace
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.anisotropy = 2
  tiles.set(name, tile)
  return tile
}
