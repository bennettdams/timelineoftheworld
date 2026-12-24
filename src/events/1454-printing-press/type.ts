import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from 'three'
import { seeded } from '../../scene/motion'
import { FORME } from './story'

/** An open typeface in the manner of the textura that scribes and Gutenberg used. */
export const FONT = '"Pirata One"'
export const OPENING_WORDS = 'In principio creavit deus celum et terram'
export const MOST_LETTERS = 44
const LINES = 4

/** One piece of metal in the page. `char` is empty for the lower blanks that keep words apart. */
export type Piece = { char: string; line: number; x: number; width: number }
export type Page = { pieces: Piece[]; lineHeight: number; texture: CanvasTexture }

function breakLines(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  for (let most = 12; ; most++) {
    const lines: string[] = []
    for (const word of words) {
      // A word that is too long for a line continues on the next.
      for (let rest = word; rest; rest = rest.slice(most)) {
        const part = rest.slice(0, most)
        const last = lines[lines.length - 1]
        if (rest === word && last !== undefined && last.length + 1 + part.length <= most) lines[lines.length - 1] = `${last} ${part}`
        else lines.push(part)
      }
    }
    if (lines.length <= LINES) return lines
  }
}

const PIXELS = 1024 / FORME.width

/** Arranges the words, and draws them once for both the raised type and the printed sheet. */
export function setPage(text: string): Page {
  const lines = breakLines(text)
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round(FORME.length * PIXELS)
  const ctx = canvas.getContext('2d')!
  const measured = 100
  ctx.font = `${measured}px ${FONT}`
  const widths = lines.map((line) => Array.from(line, (char) => ctx.measureText(char).width / measured))
  const widest = Math.max(1, ...widths.map((line) => line.reduce((sum, width) => sum + width, 0)))
  const lineHeight = Math.min(0.42, FORME.length / Math.max(1, lines.length))
  const size = Math.min(lineHeight * 1.05, (FORME.width * 0.98) / widest)

  ctx.font = `${size * PIXELS}px ${FONT}`
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'
  const top = (FORME.length - lineHeight * lines.length) / 2
  const pieces: Piece[] = []
  lines.forEach((line, row) => {
    const blank = (from: number, to: number) => to - from > 0.02 && pieces.push({ char: '', line: row, x: from, width: to - from })
    const edge = FORME.width / 2
    const lineWidth = widths[row].reduce((sum, width) => sum + width * size, 0)
    let x = -lineWidth / 2
    blank(-edge, x)
    Array.from(line).forEach((char, i) => {
      const width = widths[row][i] * size
      if (char === ' ') blank(x, x + width)
      else {
        pieces.push({ char, line: row, x, width })
        ctx.fillText(char, (x + edge) * PIXELS, (top + (row + 0.76) * lineHeight) * PIXELS)
      }
      x += width
    })
    blank(x, edge)
  })
  return { pieces, lineHeight, texture: textureOf(canvas) }
}

export const linesOf = (page: Page) => Math.max(0, ...page.pieces.map(({ line }) => line + 1))

/** Centre of a line on the bed. The first line lies nearest to the viewer, so it comes out on top when the sheet is turned over. */
export const lineZ = (page: Page, line: number) => (linesOf(page) * page.lineHeight) / 2 - (line + 0.5) * page.lineHeight

/** Several thin layers of the drawn letter stand in for its raised shape. The page is upside down here, as it is for the person who sets it. */
export function raised(piece: Piece, page: Page, base: number, height = 0.03, layers = 6) {
  const z = lineZ(page, piece.line)
  const half = page.lineHeight / 2
  const u = (x: number) => x / FORME.width + 0.5
  const v = (at: number) => at / FORME.length + 0.5
  const position: number[] = []
  const uv: number[] = []
  const corners = [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]
  for (let layer = 1; layer <= layers; layer++) {
    for (const [side, end] of corners) {
      position.push((side * piece.width) / 2, base + (layer / layers) * height, end * half)
      uv.push(u(piece.x + (side > 0 ? piece.width : 0)), v(z + end * half))
    }
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(position, 3))
  shape.setAttribute('normal', new Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  shape.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return shape
}

/** The first letter whose mirror image is easy to tell from the original. */
export const letterFor = ({ pieces }: Page) =>
  (pieces.find(({ char }) => /[^AHIMOTUVWXYilomntuvwx]/.test(char)) ?? pieces.find(({ char }) => char))?.char ?? 'g'

/** A single letter, for the tools and the freshly cast type on the bench. */
export function drawLetter(char: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `230px ${FONT}`
  const box = ctx.measureText(char)
  ctx.fillText(char, 128, 128 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  return textureOf(canvas)
}

/** A page of the Bible as it left the press: two columns of 42 lines, with gaps for initials painted by hand. */
export function drawBiblePage() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const random = seeded(1455)
  ctx.fillStyle = '#fff'
  for (const left of [18, 270]) {
    const gap = left === 18 ? 0 : 19
    for (let row = 0; row < 42; row++) {
      const y = 10 + row * 11.8
      const end = left + 224
      let x = left + (row >= gap && row < gap + 6 ? 58 : 0)
      while (x < end) {
        const width = Math.min(end - x, 9 + random() * 34)
        ctx.fillRect(x, y, width, 6.4)
        x += width + 5
      }
    }
  }
  return textureOf(canvas)
}

function textureOf(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
