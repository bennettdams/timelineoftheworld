import { useMemo } from 'react'
import { type Matrix4 } from 'three'
import { cachedModel } from '../../scene/model'
import { seeded } from '../../scene/motion'
import { placed, Trees } from '../../scene/nature'
import { Part } from '../../scene/Part'
import { Built, BuiltMany } from '../../scene/Surface'
import { curtainWalls, ground, house, LOOKS, tower, TOWERS } from './architecture'

function streets() {
  const random = seeded(1789)
  const blocks = [3, 4, 3, 2, 3, 4].map((floors, i) => ({
    parts: house(floors, i + 1, i >= 4), copies: [] as Matrix4[],
  }))
  for (const side of [-1, 1]) {
    const turn = -side * Math.PI / 2
    for (let i = -4; i <= 3; i++) {
      if (i === 2 || (side === 1 && i > 2)) continue
      const type = i >= 1 && i % 2 ? 3 : Math.floor(random() * 3)
      blocks[type].copies.push(placed(side * (9.5 + random() * 0.6), 0, i * 4.12, turn, [1.03, 0.67 + random() * 0.26, 1]))
    }
    for (let row = 0; row < 2; row++) {
      const offset = 15 + row * 6.5
      for (let i = -row - 3; i <= row + 3; i++) {
        const along = i * 4.85
        const distant = offset + random() * 1.25
        const scale: [number, number, number] = [1.21, 0.37 + random() * 0.41, 1.1]
        blocks[random() > 0.5 ? 4 : 5].copies.push(placed(side * distant, 0, along, turn, scale))
        if (Math.abs(along) < offset - 3 && (side < 0 || row > 1)) {
          blocks[random() > 0.5 ? 4 : 5].copies.push(placed(along, 0, side * distant, side < 0 ? 0 : Math.PI, scale))
        }
      }
    }
  }
  return blocks
}

const buildCity = cachedModel(() => ({
  blocks: streets(), streets: ground(), tower: tower(), walls: curtainWalls(),
  towers: TOWERS.map(([x, z]) => placed(x, 0, z, 0, [1.35, 1, 1.35])),
  trees: [[-6.2, -4], [-6, -8], [-7.1, 8], [-7, 12], [6.4, -10], [6.7, -7], [7, 8], [10, 14], [12, 16], [11, 18]]
    .map(([x, z], i) => placed(x, 0, z, i * 1.3, 0.58 + (i % 3) * 0.14)),
}))

export function Paris() {
  const city = useMemo(buildCity, [])
  return (
    <>
      <Built parts={city.streets} looks={LOOKS} />
      {city.blocks.map(({ parts, copies }, i) => (
        <BuiltMany key={i} parts={parts} copies={copies} looks={LOOKS} castShadow={i < 4} />
      ))}
      <Trees copies={city.trees} />
      <Part id="fortress" hotspot labelAt={[0, 6.7, -2]}>
        <BuiltMany parts={city.tower} copies={city.towers} looks={LOOKS} />
        <Built parts={city.walls} looks={LOOKS} />
      </Part>
    </>
  )
}
