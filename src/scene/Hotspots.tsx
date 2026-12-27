import { useFrame } from '@react-three/fiber'
import { use, useMemo, type RefObject } from 'react'
import { Vector3 } from 'three'
import { isShown, SelectionContext } from './Part'

/** Project the moving parts into the DOM without a React render per frame. */
export function ProjectHotspots({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  const { hotspots } = use(SelectionContext)
  const point = useMemo(() => new Vector3(), [])
  const placed = useMemo(() => new Map<string, string>(), [])
  useFrame(({ camera, size }) => {
    if (!layer.current) return
    const buttons = layer.current.children
    placed.clear()
    let firstX = 0
    let firstY = 0
    for (const [anchor, id] of hotspots) {
      if (placed.size === 2) break
      if (placed.has(id) || !isShown(anchor)) continue
      anchor.getWorldPosition(point).project(camera)
      const x = Math.round((1 + point.x) * size.width / 2)
      const y = Math.round((1 - point.y) * size.height / 2)
      if (Math.abs(point.z) > 1 || x < 22 || x > size.width - 22 || y < 22 || y > size.height - 70) continue
      if (placed.size && Math.hypot(firstX - x, firstY - y) < 64) continue
      firstX = x
      firstY = y
      placed.set(id, `translate(${x}px, ${y}px)`)
    }
    for (const item of buttons) {
      const button = item as HTMLButtonElement
      const at = placed.get(button.value)
      if (button.hidden !== !at) button.hidden = !at
      if (at && button.style.transform !== at) button.style.transform = at
    }
  })
  return null
}
