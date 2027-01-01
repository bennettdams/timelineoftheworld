import { settle } from './place'
import { axisTicks, TIMELINE_START, today } from './time'
import type { View } from './view'

const FONT = '"Archivo Variable", sans-serif'
const PAPER = '#fff'
const INK = '#000'
/** The scale is there to read the events by, so it stays quieter than they are. */
const SCALE = '#6f7773'
const NOW_RED = '#d7261e'

export type Layout = {
  /** Phones have the rule on the left edge, running downwards. */
  vertical: boolean
  /** Size of the rule along time and across it. */
  length: number
  depth: number
  /** Size of the wall above the rule (or beside it), measured away from the rule. */
  wall: number
}

/** The year of an event, printed below its peg. */
export type Label = { at: number; text: string; open: boolean }

/** A white folding rule that ends today. Its upper edge belongs to the events, its lower edge to the scale. */
export function drawRule(ctx: CanvasRenderingContext2D, { vertical, length, depth }: Layout, view: View, labels: Label[]) {
  const { from, to } = view
  const at = (position: number) => ((position - from) / (to - from)) * length
  const start = Math.max(-20, at(TIMELINE_START))
  const end = Math.min(length + 20, at(today()))

  ctx.clearRect(0, 0, vertical ? depth : length, vertical ? length : depth)
  /** Draws in rule coordinates: `along` time, and `across` from the edge that faces the pictures. */
  const rect = (along: number, across: number, alongSize: number, acrossSize: number) => {
    if (vertical) ctx.fillRect(depth - across - acrossSize, along, acrossSize, alongSize)
    else ctx.fillRect(along, across, alongSize, acrossSize)
  }

  ctx.fillStyle = PAPER
  rect(start, 0, end - start, depth)

  // Low rules, on small windows, have no room for the years.
  const lane = vertical || depth < 90 ? 16 : 56
  const numeral = vertical ? 24 : Math.min(depth - lane - 26, 22 + length * 0.014)
  const small = vertical ? 12 : 14
  const baseline = depth - 21
  const { major, minor } = axisTicks(from, to, length, vertical ? 64 : numeral * 2.1 + small * 3.3)

  ctx.fillStyle = SCALE
  for (const tick of minor) {
    const pos = Math.round(at(tick.position))
    if (pos >= start && pos <= end) rect(pos, depth - 8, 1, 8)
  }
  for (const tick of major) {
    if (tick.position < TIMELINE_START || tick.position > today()) continue
    const pos = Math.round(at(tick.position))
    ctx.globalAlpha = tick.strength
    rect(pos, vertical ? 16 : lane + 4, 2, depth)
    ctx.font = `750 extra-condensed ${numeral}px ${FONT}`
    const width = ctx.measureText(tick.main).width
    const subFont = `600 condensed ${small}px ${FONT}`
    if (vertical) {
      const height = numeral + (tick.sub ? small + 2 : 0)
      if (pos + height + 6 > Math.min(end, length)) continue
      ctx.fillText(tick.main, 12, pos + numeral * 0.96)
      ctx.font = subFont
      // Days carry the month and the year, which need a line each here.
      if (tick.sub) ctx.fillText(tick.sub.split(' ')[0].slice(0, tick.sub.includes(' ') ? 3 : 4), 12, pos + numeral + small)
    } else {
      const x = pos + 8
      if (x + width > end) continue
      ctx.fillText(tick.main, x, baseline)
      ctx.font = subFont
      if (tick.sub && x + width + 5 + ctx.measureText(tick.sub).width < end) ctx.fillText(tick.sub, x + width + 5, baseline)
    }
  }
  ctx.globalAlpha = 1

  // The line the pegs sit on.
  ctx.fillStyle = INK
  rect(start, 0, end - start, 3)

  if (lane > 16) drawLabels(ctx, labels, Math.max(6, start + 6), Math.min(length, end) - 9)

  if (end <= length) {
    ctx.fillStyle = NOW_RED
    rect(end - 3, 0, 5, depth)
    ctx.font = `750 condensed ${vertical ? 16 : 20}px ${FONT}`
    if (vertical) ctx.fillText('Today', 12, end + 22)
    // Near the edge of the screen there is no room for the whole word.
    else if (end + 11 + ctx.measureText('Today').width < length) ctx.fillText('Today', end + 11, baseline)
  }
}

/** Neighbouring years move apart until all of them can be read. A line leads each one back to its peg. */
function drawLabels(ctx: CanvasRenderingContext2D, labels: Label[], min: number, max: number) {
  ctx.font = `750 condensed 15px ${FONT}`
  // Two events in the same year share one label.
  const shown = labels.filter(({ at, text }, i) => i === 0 || labels[i - 1].text !== text || at - labels[i - 1].at > 40)
  const sizes = shown.map(({ text }) => ctx.measureText(text).width)
  const starts = settle(shown.map(({ at }) => at), sizes, 10, min, max)
  shown.forEach(({ at, text }, i) => {
    const open = labels.some((label) => label.open && label.text === text && Math.abs(label.at - at) <= 40)
    const middle = starts[i] + sizes[i] / 2
    ctx.strokeStyle = INK
    ctx.lineWidth = open ? 3 : 1.5
    ctx.beginPath()
    ctx.moveTo(at, 8)
    ctx.lineTo(at, 14)
    ctx.lineTo(middle, 29)
    ctx.lineTo(middle, 34)
    ctx.stroke()
    ctx.fillStyle = INK
    if (open) {
      ctx.beginPath()
      ctx.roundRect(starts[i] - 6, 32, sizes[i] + 12, 22, 4)
      ctx.fill()
      ctx.fillStyle = PAPER
    }
    ctx.fillText(text, starts[i], 48)
  })
}

export type Flow = {
  strip: CanvasImageSource & { width: number }
  /** The picture, along the rule. */
  start: number
  size: number
  /** Its height (or width on phones), which decides how much of the image is cropped. */
  cover: number
  /** The moment it belongs to. */
  from: number
  to: number
  opacity: number
}

/**
 * Pulls the last line of pixels of every picture down to its date, like a slit-scan photograph of time.
 * An event that took years lands on all of them.
 */
export function drawFlows(ctx: CanvasRenderingContext2D, { vertical, length, wall }: Layout, flows: Flow[], reach: number) {
  ctx.clearRect(0, 0, vertical ? wall : length, vertical ? length : wall)
  for (const { strip, start, size, cover, from, to, opacity } of flows) {
    ctx.globalAlpha = opacity
    const middle = (from + to) / 2
    // Broad enough at the end to meet the peg.
    const half = Math.max(4, (to - from) / 2)
    // The same crop as `object-fit: cover` on a 2:1 image.
    const ratio = vertical ? size / Math.max(size, cover / 2) : size / Math.max(size, cover * 2)
    const sourceSize = strip.width * ratio
    const source = (strip.width - sourceSize) / 2
    const left = (t: number) => start + (middle - half - start) * t * t * (3 - 2 * t)
    const right = (t: number) => start + size + (middle + half - start - size) * t * t * (3 - 2 * t)

    ctx.save()
    // Phones have the rule on the left: turn the drawing, so that it still runs from the picture to the rule.
    if (vertical) ctx.transform(0, 1, -1, 0, reach, 0)
    else ctx.translate(0, wall - reach)
    ctx.beginPath()
    // Starts just behind the picture.
    ctx.lineTo(start + size, -1)
    ctx.lineTo(start, -1)
    for (let i = 0; i <= 40; i++) ctx.lineTo(left(i / 40), (i / 40) * reach)
    for (let i = 40; i >= 0; i--) ctx.lineTo(right(i / 40), (i / 40) * reach)
    ctx.clip()
    // The further a flow has to go sideways, the finer the slices. Each one is a little wider than the
    // outline, which then gives it a smooth edge.
    const slope = (1.5 * Math.max(Math.abs(middle - start), Math.abs(middle - start - size))) / reach
    const step = Math.min(2, Math.max(0.5, 3 / slope))
    const spare = 2 + slope * step
    for (let y = -1; y < reach; y += step) {
      const t = Math.max(0, y / reach)
      const a = left(t) - spare
      ctx.drawImage(strip, source, 0, sourceSize, 1, a, y, right(t) + spare - a, step + 1)
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

/** The edge of an image that faces the rule, as one line of pixels. */
export function edgeStrip(image: HTMLImageElement, vertical: boolean) {
  const canvas = document.createElement('canvas')
  const { naturalWidth: width, naturalHeight: height } = image
  canvas.width = vertical ? height : width
  canvas.height = 1
  const ctx = canvas.getContext('2d')!
  if (vertical) {
    ctx.rotate(-Math.PI / 2)
    ctx.scale(-1, 1)
    ctx.drawImage(image, 0, 0, 1, height, 0, 0, 1, height)
  } else {
    ctx.drawImage(image, 0, height - 2, width, 1, 0, 0, width, 1)
  }
  return canvas
}

/** The average colour of a strip, for the peg the picture flows into. */
export function stripColor(strip: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  // Keeps this one pixel off the graphics card, where reading it back is slow.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  // The middle half: the part that shows in a narrow picture.
  ctx.drawImage(strip, strip.width / 4, 0, strip.width / 2, 1, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${r} ${g} ${b})`
}
