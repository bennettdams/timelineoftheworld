import { Matrix4, Object3D } from 'three'
import { useMemo } from 'react'
import { build } from './kit'
import { BuiltMany } from './Surface'

const helper = new Object3D()

export function placed(x: number, y: number, z: number, turn = 0, size: number | [number, number, number] = 1) {
  helper.position.set(x, y, z)
  helper.rotation.set(0, turn, 0)
  if (typeof size === 'number') helper.scale.setScalar(size)
  else helper.scale.set(...size)
  helper.updateMatrix()
  return helper.matrix.clone()
}

const grove = {
  bark: { finish: 'wood', tile: 1, tint: '#865338' },
  leaves: { finish: 'plaster', tile: 2, tint: '#95a54f' },
  tips: { finish: 'plaster', tile: 1.5, tint: '#bfbe59' },
} as const

/** Rounded clusters of foliage leave the silhouette legible at timeline scale. */
export function Trees({ copies, castShadow = true }: { copies: Matrix4[]; castShadow?: boolean }) {
  const parts = useMemo(() => build(grove, (kit) => {
    kit.drum('bark', 0.085, 0.165, 2.65, { at: [0, 1.325, 0], segments: 8 })
    for (let i = 0; i < 7; i++) {
      const turn = i * 2.4
      const r = 1.02 - 0.07 * i
      const height = 2.56 + i * 0.21
      kit.within({ turn: [0, turn, 0] }, () => {
        if (i < 4) kit.drum('bark', 0.052, 0.09, 1.55, { at: [0.48, 1.99, 0], turn: [0, 0, -0.75], segments: 6 })
        kit.ball('leaves', 0.92, { at: [r, height, 0], segments: 10, shade: 0.65 + 0.064 * i })
        kit.ball('tips', 0.6, { at: [r + 0.15, height + 0.52, 0.46], scale: [1, 0.79, 0.92], segments: 8, shade: 0.72 + 0.05 * i })
        kit.ball('leaves', 0.48, { at: [r + 0.62, height + 0.16, -0.44], segments: 7, shade: 0.83 + 0.048 * i })
      })
    }
    kit.ball('tips', 0.88, { at: [0, 4.12, 0], segments: 11 })
  }), [])
  return <BuiltMany parts={parts} looks={grove} copies={copies} castShadow={castShadow} />
}
