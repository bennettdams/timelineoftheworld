import { block, lighting, windowWall } from '../../scene/lighting'
import type { RefObject } from 'react'
import type { DirectionalLight } from 'three'
import { WindowLight } from '../../scene/WindowLight'
import { ramp } from '../../scene/motion'
import { BACK, LEFT, LOOKS, RIGHT, WINDOW } from './hall'
import { secondsAt } from './story'

export const senateLight = lighting({
  center: [0, 3.4, 0], size: [24, 8, 16], capture: [-5.3, 1.5, 0.6],
  sky: '#b8cfff', skyPower: 0.66,
  sun: { from: [-0.63, 0.49, -1], color: '#ffe2a8', strength: 4.65 },
  later: [
    { from: [-0.435, 0.533, -1], color: '#ffe2a8', strength: 5.21 },
    { from: [-0.435, 0.533, -1], color: '#ffedcf', strength: 2.74 },
  ],
  reflectors: [
    block([LEFT, -0.35, BACK], [RIGHT, 0, 5.6], LOOKS.floor.tint),
    ...windowWall(LEFT, RIGHT, BACK, 6.6, WINDOW, LOOKS.plaster.tint),
    block([LEFT - 0.3, 0, BACK], [LEFT, 6.6, 5.6], LOOKS.plaster.tint),
    block([RIGHT, 0, BACK], [RIGHT + 0.3, 6.6, -1.75], LOOKS.plaster.tint),
    block([RIGHT, 0, 1.75], [RIGHT + 0.3, 6.6, 5.6], LOOKS.plaster.tint),
    block([-6, 0, -5.8], [8, 1.25, -4], LOOKS.bench.tint),
  ],
})

export function hallPhase(position: number) {
  const t = secondsAt(position)
  return ramp(t, 0, 32) + ramp(t, 32, 45) - ramp(t, 56, 73)
}

export function HallLight({ position, sun }: { position: RefObject<number>; sun: RefObject<DirectionalLight | null> }) {
  return <>
    <hemisphereLight args={['#c0d0ff', '#ffcfab', 1.15]} />
    <directionalLight position={[-5, 6, 4]} intensity={0.56} color="#ffe3be" />
    <pointLight position={[-5.3, 2.95, 1.53]} color="#ffcf89" intensity={6.2} distance={7} />
    <pointLight position={[3.6, 3.45, 2.3]} color="#ffd89a" intensity={12} distance={9} />
    <WindowLight openings={WINDOW} back={BACK} sun={sun} strength={senateLight.sun.strength} position={position} secondsAt={secondsAt} />
  </>
}
