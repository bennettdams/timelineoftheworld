import { use } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { HighlightContext } from '../../scene/highlight'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// One original mural across each run of six slabs. Leave the concrete visible at the seams.
const graffiti = cachedModel(() => paint(960, 440, ctx => {
  const random = seeded(8342)
  const ink = '#18223c'
  ctx.lineCap = ctx.lineJoin = 'round'
  function stroke(path: string, color: string, width: number) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(new Path2D(path))
  }
  for (let i = 0; i < 80; i++) {
    const x = random() * 960
    const y = 116 + random() * 214
    ctx.fillStyle = ['#e75354', '#ef9651', '#207887', '#39476f', '#3cbbb1'][i % 5]
    ctx.beginPath()
    ctx.arc(x, y, random() * 79 + 10, 0, 2 * Math.PI)
    ctx.fill()
    ctx.fillRect(x, y, 2 + random() * 3, 35 + random() * 110)
  }
  stroke('M20 300Q500 50 909 220 M64 320L786 237', ink, 63)
  stroke('M110 350 Q415 293 789 297 L505 335', '#f1454b', 22)
  stroke('M150 365 Q415 310 741 318', '#ffbc32', 6)
  const letters = [
    'M0 149 L8 0 L94 -8 M7 65 L67 58',
    'M0 150 L5 0 Q148 -27 22 75 L89 151',
    'M81 -5 L8 1 L0 149 L72 145 M1 75 L58 69',
    'M9 0 L5 150',
    'M0 6 L-2 156 M0 84 L70 74 M80 0 L66 153',
    'M76 -4 L10 3 L0 151 L70 141 M6 73 L62 64',
    'M10 1 L8 150',
    'M0 5 L106 -4 M54 0 L43 154',
  ]
  for (const [width, color, shadow] of [[47, ink, 8], [31, '#f08031', 3], [24, '#ffe166', 0], [6, '#fffac1', -5]] as const) {
    letters.forEach((letter, i) => {
      ctx.save()
      ctx.translate([89, 205, 324, 432, 491, 604, 703, 754][i] + shadow, 133 - i * 5 + shadow)
      ctx.transform(1, -0.07, -0.2, 1, 0, 0)
      stroke(letter, color, width)
      ctx.restore()
    })
  }
  stroke('M49 89L19 60 M74 76L69 29 M829 332L892 309 M857 353L896 341', '#fdf9ea', 9)
  for (let i = 1; i < 6; i++) ctx.clearRect(i * 160 - 2, 0, 4, 440)
}))

const peace = cachedModel(() => paint(960, 440, ctx => {
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const [i, color] of ['#ee4f59', '#ff9b37', '#ffe56d', '#47b59a', '#4785cd'].entries()) {
    ctx.strokeStyle = color
    ctx.lineWidth = 38
    const y = 86 + i * 37
    ctx.stroke(new Path2D(`M0 ${y + 60} Q230 ${y + 180} 480 ${y} T960 ${y}`))
  }
  for (const [color, width] of [['#203454', 44], ['#fdf1d0', 22]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(232, 224, 152, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.stroke(new Path2D('M232 72V376 M122 325L232 224L342 325'))
  }
  const heart = new Path2D('M656 338 C390 165 603 60 656 161 C764 1 915 149 656 338Z')
  ctx.strokeStyle = '#57294b'
  ctx.lineWidth = 28
  ctx.stroke(heart)
  ctx.fillStyle = '#f44257'
  ctx.fill(heart)
  for (let i = 1; i < 6; i++) ctx.clearRect(i * 160 - 2, 0, 4, 440)
}))

export function Mural({ x, slogan }: { x: number; slogan?: boolean }) {
  const highlight = use(HighlightContext)
  return (
    <mesh position={[x, 1.65, 0.163]} receiveShadow>
      <planeGeometry args={[7.2, 3.3]} />
      <meshStandardMaterial map={slogan ? graffiti() : peace()} alphaTest={0.45} emissive="#ffc76d" emissiveIntensity={highlight * 0.36} />
    </mesh>
  )
}

// The broadcast is framed on the travel announcement and the desk microphones.
const transmission = cachedModel(() => paint(512, 368, ctx => {
  ctx.fillStyle = '#98c4da'
  ctx.fillRect(0, 0, 512, 368)
  function fill(color: string, path: string) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(path))
  }
  fill('#314467', 'M-10 340 L40 54Q46 18 174 -4H340Q437 22 454 51L522 340Z')
  fill('#eff5f3', 'M168 0L260 225L339 0Z')
  fill('#973f4a', 'M230 0L245 36L222 179H306L272 36L285 0Z')
  fill('#172845', 'M148 0L90 77L142 84L111 112L247 237Z M358 0L405 81L364 89L389 112L269 226Z')
  ctx.translate(127, 120)
  ctx.rotate(-0.09)
  ctx.fillStyle = '#fff9df'
  ctx.fillRect(0, 0, 238, 237)
  ctx.fillStyle = '#7290a4'
  ctx.fillRect(75, 20, 85, 10)
  for (let y = 50; y < 200; y += 16) ctx.fillRect(29, y, y % 5 ? 172 : 125, 5)
  ctx.resetTransform()
  fill('#dfa481', 'M38 278L99 214Q124 202 149 217L185 240Q191 259 152 249L128 290L73 322Z M484 268L405 184Q383 174 358 201L335 235Q339 252 369 229L395 282L451 319Z')
  ctx.fillStyle = '#836160'
  ctx.fillRect(0, 318, 512, 50)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(256 + side * 197, 341)
    ctx.rotate(side * 0.29)
    ctx.fillStyle = '#112139'
    ctx.fillRect(-6, -171, 12, 179)
    ctx.beginPath()
    ctx.roundRect(-26, -210, 52, 92, 23)
    ctx.fill()
    ctx.fillStyle = '#617593'
    ctx.fillRect(-21, -148, 42, 6)
    ctx.restore()
  }
  ctx.fillStyle = '#10233933'
  for (let y = 0; y < 368; y += 5) ctx.fillRect(0, y, 512, 2)
}))

export function Screen() {
  return (
    <mesh position={[-0.32, 2.12, 0.813]}>
      <planeGeometry args={[2.38, 1.71]} />
      <meshBasicMaterial map={transmission()} />
    </mesh>
  )
}
