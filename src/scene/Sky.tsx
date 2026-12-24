import { useMemo } from 'react'
import { BackSide, BufferAttribute, Color, SphereGeometry } from 'three'

/** Horizon fading to blue. The sphere is always beyond the far edge of the landscape. */
export function Sky({ horizon }: { horizon: string }) {
  const globe = useMemo(() => {
    const geometry = new SphereGeometry(660, 32, 48)
    const position = geometry.getAttribute('position')
    const colors = new BufferAttribute(new Float32Array(position.count * 3), 3)
    const blue = new Color('#81bef4')
    const color = new Color()
    for (let i = 0; i < position.count; i++) {
      const t = Math.min(1, Math.max(0, position.getY(i) / 156))
      color.set(horizon).lerp(blue, Math.sqrt(t))
      colors.setXYZ(i, color.r, color.g, color.b)
    }
    geometry.setAttribute('color', colors)
    return geometry
  }, [horizon])
  return (
    <mesh geometry={globe} raycast={() => null}>
      <meshBasicMaterial vertexColors fog={false} side={BackSide} />
    </mesh>
  )
}
