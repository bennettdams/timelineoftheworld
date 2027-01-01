import { block, lighting } from '../../scene/lighting'
import type { Vec } from '../../scene/kit'
import { LOOKS, TOWERS, TOWER_HEIGHT } from './architecture'

// Only static architecture belongs in the bounce calculation. Use simple
// volumes for broad reflectors, leaving the gate and the street open.
function reflector(min: Vec, max: Vec, material: keyof typeof LOOKS) {
  return block(min, max, LOOKS[material].tint)
}
const city = [
  reflector([-40, -1, -40], [40, 0, 40], 'paving'),
  reflector([-2.6, 0, -10], [2.6, 5.2, 0.98], 'stone'),
  ...TOWERS.map(([x, z]) => reflector([x - 1.35, 0, z - 1.35], [x + 1.35, TOWER_HEIGHT + 0.4, z + 1.35], 'stone')),
  reflector([-9.4, 0, 8.75], [-0.8, 0.95, 9.15], 'stone'),
  reflector([0.8, 0, 8.75], [9.4, 0.95, 9.15], 'stone'),
  reflector([-1.3, 2.16, 8.6], [1.3, 2.45, 9.3], 'trim'),
  reflector([-12, 0, -17], [-8.1, 3.7, 15], 'plaster'),
  reflector([8.1, 0, -17], [12, 3.7, 7], 'plaster'),
]

export const courtyard = lighting({
  center: [0, 4.8, 4.8], size: [24, 10.2, 34], resolution: [14, 6, 20],
  reflectors: city, capture: [0, 0.72, 6], sky: '#98bdff',
  sun: { from: [-1.12, 0.88, 0.52], color: '#ffe1af', strength: 4.25 },
  later: [
    { from: [-0.12, 1.42, 0.52], color: '#fff3de', strength: 3.48 },
    { from: [1.22, 0.75, 0.52], color: '#ffc88d', strength: 4.55 },
  ],
})
