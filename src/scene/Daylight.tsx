import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, type RefObject } from 'react'
import type { DirectionalLight } from 'three'
import type { Lighting } from './lighting'

/** Sample the story clock after the event advances it, including on a seek. */
export function Daylight({ lighting, sunRef, phase, distance }: {
  lighting: Lighting
  phase?: () => number
  sunRef: RefObject<DirectionalLight | null>
  distance: number
}) {
  const field = useMemo(() => lighting.create(), [lighting])
  useEffect(() => () => field.texture.dispose(), [field])
  useFrame(() => {
    const light = sunRef.current
    if (!phase || !light) return
    const keys = lighting.daylight
    const time = Math.max(0, Math.min(keys.length - 1, phase()))
    const i = Math.floor(time), t = time - i
    const a = keys[i], b = keys[i + 1] ?? a
    light.position.lerpVectors(a.direction, b.direction, t).normalize().multiplyScalar(distance).add(light.target.position)
    light.color.copy(a.color).lerp(b.color, t)
    light.intensity = a.power + (b.power - a.power) * t
    field.update(time)
  })
  return <primitive object={field.probes} />
}
