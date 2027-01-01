import '@fontsource-variable/sofia-sans-extra-condensed/wght.css'
import type { ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

const FONT = '700 88px "Sofia Sans Extra Condensed Variable", sans-serif'

type Props = Omit<ThreeElements['sprite'], 'scale'> & {
  text: string
  /** Height in scene units. */
  size: number
  color?: string
  background?: string
}

/** Text that always faces the camera, and stays visible even with something in front of it. */
export function TextSprite({ text, size, color = '#ffffff', background, ...props }: Props) {
  // Drawn again once the font has arrived.
  const [fontReady, setFontReady] = useState(() => document.fonts.check(FONT))
  useEffect(() => {
    let mounted = true
    document.fonts.load(FONT).then(() => mounted && setFontReady(true))
    return () => {
      mounted = false
    }
  }, [])

  const { texture, ratio } = useMemo(() => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    ctx.font = FONT
    const textWidth = Math.ceil(ctx.measureText(text).width)
    // Changing the size clears the canvas, including the font.
    canvas.height = 112
    canvas.width = Math.max(background ? 112 : 0, textWidth + 36)
    if (background) {
      ctx.fillStyle = background
      ctx.beginPath()
      ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 14)
      ctx.fill()
    }
    ctx.font = FONT
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 6)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return { texture, ratio: canvas.width / canvas.height }
  }, [text, color, background, fontReady])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite scale={[size * ratio, size, 1]} raycast={() => null} renderOrder={10} {...props}>
      <spriteMaterial map={texture} toneMapped={false} transparent depthTest={false} depthWrite={false} fog={false} />
    </sprite>
  )
}
