import { BufferAttribute, PlaneGeometry } from 'three'

/** Smooth random hills between -1 and 1. */
export const bumps = (x: number, z: number) =>
  Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27 - 0.4) * 0.5 + Math.sin(x * 0.13 - z * 0.17) * 0.35 + Math.sin(x * 0.71 + z * 0.53) * 0.15

type Options = {
  /** Side length of the finely divided square in the middle. */
  size: number
  divisions?: number
  /** The land continues this far, in ever larger pieces. */
  reach: number
  height: (x: number, z: number) => number
  tile: number
}

/** A piece of land that is detailed in the middle and coarse at the horizon. */
export function landscape({ size, divisions = 120, reach, height, tile }: Options) {
  const geometry = new PlaneGeometry(2, 2, divisions, divisions).rotateX(-Math.PI / 2)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const stretch = (t: number) => t * (size / 2) + Math.sign(t) * Math.abs(t) ** 7 * (reach - size / 2)
  for (let i = 0; i < position.count; i++) {
    const x = stretch(position.getX(i))
    const z = stretch(position.getZ(i))
    position.setXYZ(i, x, height(x, z), z)
    uv.setXY(i, x / tile, -z / tile)
  }
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(position.count * 3).fill(1), 3))
  geometry.computeVertexNormals()
  return geometry
}
