import { AdditiveBlending } from 'three'
import { falloff } from './finishes'
import type { Vec } from './kit'

/** Small halo in the air immediately around a luminous surface. Keep it
 * attached to the emitter so the depth test hides it behind other objects. */
export function Glow({ at, size, color, opacity }: { at: Vec; size: number; color: string; opacity: number }) {
  return (
    <sprite position={at} scale={[size, size, 1]} raycast={() => null}>
      <spriteMaterial map={falloff()} color={color} blending={AdditiveBlending} opacity={opacity} depthWrite={false} />
    </sprite>
  )
}
