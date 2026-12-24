import { wallColor } from './color'
import { axisTicks, TIMELINE_START, today } from './time'
import type { View } from './view'

const FONT = '"Sofia Sans Extra Condensed Variable", sans-serif'

export type Size = { width: number; height: number }

export function axisLayout({ width, height }: Size) {
  const numeral = Math.min(150, height * 0.17, width * (width < 700 ? 0.185 : 0.09))
  // Room for the dates and, on small screens, a footer with two rows.
  const footer = width < 760 ? 100 : 64
  return { numeral, axisY: Math.round(height - numeral * 1.1 - footer) }
}

/** Paints the wall, the axis and the large dates below it. */
export function drawAxis(ctx: CanvasRenderingContext2D, size: Size, view: View) {
  const { width, height } = size
  const { from, to } = view
  const { numeral, axisY } = axisLayout(size)
  const x = (position: number) => ((position - from) / (to - from)) * width

  const wall = ctx.createLinearGradient(0, 0, width, 0)
  const stops = 64
  for (let i = 0; i <= stops; i++) {
    wall.addColorStop(i / stops, wallColor(from + ((to - from) * i) / stops, 0, (to - from) * 0.02))
  }
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, width, height)

  // Time outside the timeline: before it starts and after today.
  ctx.fillStyle = 'rgb(0 0 0 / 0.28)'
  const start = Math.max(0, x(TIMELINE_START))
  const end = Math.min(width, x(today()))
  ctx.fillRect(0, 0, start, height)
  ctx.fillRect(end, 0, width - end, height)

  const { major, minor } = axisTicks(from, to, width, numeral * 1.85)

  ctx.fillStyle = 'rgb(255 255 255 / 0.45)'
  for (const tick of minor) ctx.fillRect(Math.round(x(tick.position)), axisY, 1, 7)

  ctx.textBaseline = 'alphabetic'
  for (const tick of major) {
    if (tick.position < TIMELINE_START || tick.position > today()) continue
    const left = Math.round(x(tick.position))
    ctx.globalAlpha = tick.strength
    ctx.fillStyle = 'rgb(255 255 255 / 0.8)'
    ctx.fillRect(left, axisY, 1, numeral * 1.1 + 8)
    ctx.fillStyle = 'rgb(255 255 255 / 0.32)'
    ctx.font = `750 ${numeral}px ${FONT}`
    ctx.fillText(tick.main, left + numeral * 0.08, axisY + numeral * 0.92)
    if (tick.sub) {
      ctx.fillStyle = 'rgb(255 255 255 / 0.75)'
      ctx.font = `600 ${Math.max(17, numeral * 0.16)}px ${FONT}`
      // Month names reach further down than digits.
      const drop = /\d/.test(tick.main) ? 1.12 : 1.3
      ctx.fillText(tick.sub, left + numeral * 0.08, axisY + numeral * drop)
    }
  }
  ctx.globalAlpha = 1

  ctx.fillStyle = 'rgb(255 255 255 / 0.9)'
  ctx.fillRect(start, axisY - 1, end - start, 2)
}
