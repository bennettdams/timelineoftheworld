import { CanvasTexture } from 'three'
import { cachedModel } from './model'

/** Neutral alpha falloff for contact shadows and lamp halos. */
export const falloff = cachedModel(() => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, '#fff')
  gradient.addColorStop(0.52, '#ffffff96')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  return new CanvasTexture(canvas)
})
