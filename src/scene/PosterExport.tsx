import { useFrame } from '@react-three/fiber'
import { useRef, useEffect } from 'react'

/** In development, open an event with ?poster to save its opening frame. */
export function PosterExport() {
  const captured = useRef<HTMLAnchorElement | null>(null)
  useEffect(() => () => captured.current?.remove(), [])
  useFrame(({ gl, scene, camera }) => {
    if (captured.current || document.fonts.status !== 'loaded') return
    // Include the area around the subject that comes into view on wide and narrow screens.
    const view = camera.clone()
    if (!('aspect' in view)) return
    view.aspect = 2
    view.zoom = 1 / 1.45
    view.updateProjectionMatrix()
    gl.render(scene, view)
    const canvas = document.createElement('canvas')
    canvas.width = 1440
    canvas.height = 720
    canvas.getContext('2d')!.drawImage(gl.domElement, 0, 0, canvas.width, canvas.height)
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/webp', 0.80)
    link.download = 'poster.webp'
    link.innerText = 'Save poster'
    link.className = 'button'
    link.style.cssText = 'position:fixed;top:8px;right:8px;z-index:100;background:#152034;color:white'
    captured.current = link
    document.body.append(link)
  })
  return null
}
