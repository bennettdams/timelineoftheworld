import { wallColor } from './color'
import { axisTicks, TIMELINE_START, today } from './time'
import type { View } from './view'

const FONT = '"Sofia Sans Extra Condensed Variable", sans-serif'

/** On phones the left edge of the events column is the axis. */
export function axisLayout(root: HTMLElement, events: HTMLElement) {
  const width = root.clientWidth
  const height = root.clientHeight
  const vertical = events.offsetLeft > 0
  const length = vertical ? events.clientHeight : width
  const offset = vertical ? events.offsetTop : 0
  const numeral = vertical
    ? Math.min(events.offsetLeft * 0.53, Math.max(26, length * 0.15))
    : Math.min(150, height * 0.17, width * 0.09)
  const axis = vertical ? events.offsetLeft : Math.round(height - numeral * 1.1 - 64)
  return { width, height, vertical, length, offset, numeral, axis }
}

/** Paints the wall, the axis and its dates. */
export function drawAxis(ctx: CanvasRenderingContext2D, layout: ReturnType<typeof axisLayout>, view: View) {
  const { width, height, vertical, length, offset, numeral, axis } = layout
  const { from, to } = view
  const at = (position: number) => offset + ((position - from) / (to - from)) * length

  const wall = vertical
    ? ctx.createLinearGradient(0, offset, 0, offset + length)
    : ctx.createLinearGradient(0, 0, width, 0)
  const stops = 64
  for (let i = 0; i <= stops; i++) {
    wall.addColorStop(i / stops, wallColor(from + ((to - from) * i) / stops, 0, (to - from) * 0.02))
  }
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, width, height)

  // Time outside the timeline: before it starts and after today.
  ctx.fillStyle = 'rgb(0 0 0 / 0.28)'
  const start = Math.max(0, at(TIMELINE_START))
  const end = Math.min(vertical ? height : width, at(today()))
  if (vertical) {
    ctx.fillRect(0, 0, width, start)
    ctx.fillRect(0, end, width, height - end)
  } else {
    ctx.fillRect(0, 0, start, height)
    ctx.fillRect(end, 0, width - end, height)
  }

  ctx.save()
  if (vertical) {
    ctx.beginPath()
    ctx.rect(0, offset, width, length)
    ctx.clip()
    ctx.textAlign = 'right'
  }
  const { major, minor } = axisTicks(from, to, length, vertical ? numeral + 26 : numeral * 1.85)
  ctx.fillStyle = 'rgb(255 255 255 / 0.45)'
  for (const tick of minor) {
    const pos = Math.round(at(tick.position))
    if (vertical && (pos < start || pos > end)) continue
    if (vertical) ctx.fillRect(axis - 7, pos, 7, 1)
    else ctx.fillRect(pos, axis, 1, 7)
  }

  for (const tick of major) {
    if (tick.position < TIMELINE_START || tick.position > today()) continue
    const pos = Math.round(at(tick.position))
    if (vertical && pos < offset) continue
    ctx.globalAlpha = tick.strength
    ctx.fillStyle = 'rgb(255 255 255 / 0.8)'
    if (vertical) ctx.fillRect(12, pos, axis - 12, 1)
    else ctx.fillRect(pos, axis, 1, numeral * 1.1 + 8)
    const digits = /\d/.test(tick.main)
    const subOffset = numeral * (digits ? 0.86 : 1.03) + 16
    // Keep partial dates out of the footer as the timeline moves.
    if (vertical && pos + (tick.sub ? subOffset : numeral * 0.86) > offset + length) continue
    ctx.fillStyle = 'rgb(255 255 255 / 0.32)'
    ctx.font = `750 ${numeral}px ${FONT}`
    const x = vertical ? axis - 12 : pos + numeral * 0.08
    if (vertical) ctx.fillText(tick.main, x, pos + numeral * 0.86, axis - 20)
    else ctx.fillText(tick.main, x, axis + numeral * 0.92)
    if (tick.sub) {
      ctx.fillStyle = 'rgb(255 255 255 / 0.75)'
      ctx.font = `600 ${vertical ? 14 : Math.max(17, numeral * 0.16)}px ${FONT}`
      // Month names reach further down than digits.
      const drop = digits ? 1.12 : 1.3
      if (vertical) ctx.fillText(tick.sub, x, pos + subOffset, axis - 20)
      else ctx.fillText(tick.sub, x, axis + numeral * drop)
    }
  }
  ctx.globalAlpha = 1

  ctx.fillStyle = 'rgb(255 255 255 / 0.9)'
  if (vertical) ctx.fillRect(axis - 1, start, 2, end - start)
  else ctx.fillRect(start, axis - 1, end - start, 2)
  ctx.restore()
}
