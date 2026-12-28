import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { Color, Matrix4, Object3D, type InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { carvedHead, drape } from '../../scene/character'
import { build, type Kit } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Surface } from '../../scene/Surface'

const white = { tint: '#ffffff', tile: 1, finish: 'cloth' } as const
const outfits = [
  ['#f0af78', '#512f2d', '#db4136', '#ffbd47', '#283652'],
  ['#be7854', '#281f26', '#218989', '#eac4a3', '#3e3244'],
  ['#f2ba8b', '#a34d25', '#435ca6', '#ec5c38', '#233349'],
  ['#f2ad78', '#d48539', '#eb9829', '#883143', '#3c4b65'],
  ['#df986b', '#39303b', '#823553', '#7ec3c7', '#403345'],
  ['#e7aa7b', '#543732', '#525846', '#343836', '#353a37'],
]
const GUARD = 5
type Cloth = 'skin' | 'hair' | 'coat' | 'scarf' | 'pants'

// Bake the palette into the vertex colours so each moving limb takes just one draw per outfit.
const figures = cachedModel(() => outfits.map(([skin, hair, coat, scarf, pants], i) => {
  const palette = { skin, hair, coat, scarf, pants }
  function piece(make: (k: Kit<Cloth>) => void) {
    const parts = build({ skin: white, hair: white, coat: white, scarf: white, pants: white }, make)
    return mergeGeometries(parts.map(({ name, geometry }) => {
      const color = new Color(palette[name])
      const shades = geometry.getAttribute('color')
      for (let j = 0; j < shades.count; j++) {
        const s = shades.getX(j)
        shades.setXYZ(j, s * color.r, s * color.g, s * color.b)
      }
      return geometry
    }))
  }
  const body = piece(k => {
    k.lathe('coat', [[0, 0.59], [0.255, 0.59], [0.268, 0.63], [0.245, 0.69], [0.257, 0.72], [0.236, 0.87], [0.283, 1.18], [0.248, 1.27], [0.12, 1.33], [0, 1.33]], { scale: [1, 1, 0.77], segments: 10 })
    k.box('pants', [0.022, 0.54, 0.027], { at: [0, 0.96, 0.193], turn: [0.055, 0, 0], bevel: 0 })
    k.within({ at: [0, 1.493, 0], turn: [0, 0.2 * (i % 3 - 1), 0] }, () => {
      carvedHead(k, 'skin', 'hair', (['round', 'long', 'square'] as const)[i % 3])
      if (i === GUARD) {
        k.drum('coat', 0.265, 0.213, 0.133, { at: [0, 0.196, 0], segments: 10 })
        k.box('scarf', [0.36, 0.035, 0.21], { at: [0, 0.129, 0.168] })
      } else if (i % 2 === 0) {
        k.ball('scarf', 0.223, { at: [0, 0.13, -0.02], scale: [1, 0.82, 1], segments: 10 })
        k.drum('scarf', 0.235, 0.235, 0.09, { at: [0, 0.128, -0.016], segments: 12 })
      } else {
        k.ball('hair', 0.197, { at: [0, -0.035, -0.122], scale: [1, 1.48, 0.66], segments: 9 })
      }
    })
    k.drum('scarf', 0.208, 0.228, 0.12, { at: [0, 1.302, 0], segments: 12 })
    if (i !== GUARD) k.box('scarf', [0.123, 0.35, 0.063], { at: [0.096, 1.119, 0.208], turn: [0, 0, 0.18] })
  })
  const arm = piece(k => {
    k.shape('coat', drape([
      [-0.47, 0.085, 0.087, 0.03, 0.096], [-0.41, 0.099, 0.099, 0.06, 0.07],
      [-0.26, 0.111, 0.109, 0.092, 0.01], [-0.2, 0.1, 0.103, 0.064],
      [-0.017, 0.11, 0.12, 0.046], [0.068, 0.084, 0.092, 0.044], [0.102, 0.035, 0.057, 0],
    ], 4))
    k.ball('skin', 0.086, { at: [0, -0.516, 0.113], scale: [0.86, 1.21, 1], segments: 8 })
    k.ball('skin', 0.044, { at: [0, -0.468, 0.18], segments: 6 })
  })
  const leg = piece(k => {
    k.shape('pants', drape([
      [-0.592, 0.094, 0.102, 0.035], [-0.529, 0.1, 0.112, 0.076], [-0.464, 0.086, 0.094, 0.03],
      [-0.316, 0.095, 0.099, 0.045, 0.033], [-0.249, 0.099, 0.111, 0.051, 0.032], [0.068, 0.115, 0.135, 0.02],
    ], 4))
    k.ball('pants', 0.103, { at: [0, -0.598, 0.062], scale: [1, 0.74, 1.74], segments: 9, shade: 0.35 })
    k.drum('pants', 0.107, 0.108, 0.039, { at: [0, -0.655, 0.062], scale: [1, 1, 1.71], segments: 10, bevel: 0, shade: 0.17 })
  })
  return { body, arm, leg }
}))

const people = cachedModel(() => {
  const random = seeded(5169)
  return outfits.map((_, outfit) => Array.from({ length: outfit === GUARD ? 2 : 16 }, (_, index) => {
    const row = (index + outfit * 3) % 12
    return {
      row, index, phase: random() * 6.28, height: 0.91 + random() * 0.15, width: 0.9 + random() * 0.24,
      lane: (outfit * 3 + row) % 5 - 2, offset: random() * 0.24 - 0.12,
    }
  }))
})

const parent = new Object3D()
const joint = new Object3D()
const world = new Matrix4()
type Clock = RefObject<number>

export function Berliners({ time }: { time: Clock }) {
  return outfits.map((_, i) => <Group key={i} outfit={i} time={time} />)
}

function Group({ outfit, time }: { outfit: number; time: Clock }) {
  const body = useRef<InstancedMesh>(null)
  const arm = useRef<InstancedMesh>(null)
  const leg = useRef<InstancedMesh>(null)
  const geometry = figures()[outfit]
  const group = people()[outfit]
  const last = useRef(-1)
  useFrame(() => {
    const t = time.current
    if (t === last.current) return
    last.current = t
    let count = 0
    for (const { index, phase, row, lane, offset, width, height } of group) {
      let x = 0, z = 0, y = 0, turn = 0, joy = 0, stride = 0
      if (outfit === GUARD) {
        if (t >= 4) continue
        x = index ? 3.43 : -1.6
        z = -0.19
        turn = (index ? -2.29 : 2.46) + 0.43 * Math.sin(t * 5 + phase)
      } else if (index < 12) {
        // Five lanes converge at the barrier, then fan out on the west side.
        if (t < 1) continue
        const arrival = 1 - ramp(t, 0.86 + row * 0.04, 1.45 + row * 0.04)
        const crossing = ramp(t, 2.09 + row * 0.045, 3.17 + row * 0.11)
        z = -0.92 - row * 0.98 - arrival * 13 + crossing * 14 + offset
        x = 1 + lane * (0.826 + 0.33 * ramp(z, 1, 6)) + offset
        turn = lane * 0.19 * ramp(z, 0.1, 3) + offset * 1.8
        joy = ramp(z, -0.1, 2.4)
        stride = Math.max(Math.sin(arrival * Math.PI), Math.sin(crossing * Math.PI)) * Math.sin(z * 5 + phase)
        if (t >= 4) {
          if (row % 3 || lane === 0) continue
          x = 1 + Math.sign(lane) * (2.47 + Math.abs(lane) * 1.15) + offset * 2
          z = row - 4.5 + offset * 5
          turn = lane > 0 ? -1.25 : 1.52
          stride = joy = 0
        }
      } else if (index < 14) {
        if (t < 3 || t >= 4) continue
        x = index === 12 ? -2.62 - outfit * 1.12 : 4.88 + outfit * 1.13
        y = 3.59
        turn = offset * 4 + (index === 12 ? 0.33 : -0.49)
        joy = 1
      } else {
        if (t < 2 || t >= 4) continue
        x = 1 + (index === 14 ? -1 : 1) * (3.18 + outfit * 0.39)
        z = 1.49 + outfit * 0.94 + offset
        turn = index === 14 ? 2.25 : -2.25
        joy = 1
      }
      const sway = Math.sin(t * 19 + phase)
      const wave = joy * (0.5 + 0.5 * sway)
      parent.position.set(x, y + (y === 0 && Math.abs(x - 1) < 3 ? -0.04 : 0) + 0.033 * stride ** 2, z)
      parent.rotation.set(0, turn, wave * 0.038)
      parent.scale.set(width, height, 1)
      parent.updateMatrix()
      body.current!.setMatrixAt(count, parent.matrix)
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        joint.position.set(side * 0.12, 0.675, 0)
        joint.rotation.set(side * stride * 0.39, 0, side * 0.027)
        joint.updateMatrix()
        leg.current!.setMatrixAt(count * 2 + j, world.multiplyMatrices(parent.matrix, joint.matrix))
        const lift = (j === 0 || phase < 3.7) ? joy : 0
        joint.position.set(side * 0.263, 1.19, 0)
        joint.rotation.set(-0.15 - side * stride * 0.33, 0, side * (0.13 + lift * (2.04 + 0.36 * sway)))
        joint.updateMatrix()
        arm.current!.setMatrixAt(count * 2 + j, world.multiplyMatrices(parent.matrix, joint.matrix))
      }
      count++
    }
    body.current!.count = count
    arm.current!.count = leg.current!.count = count * 2
    for (const mesh of [body.current!, arm.current!, leg.current!]) mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={body} args={[geometry.body, undefined, group.length]} frustumCulled={false} castShadow receiveShadow><Surface look={white} /></instancedMesh>
      <instancedMesh ref={arm} args={[geometry.arm, undefined, group.length * 2]} frustumCulled={false} castShadow receiveShadow><Surface look={white} /></instancedMesh>
      <instancedMesh ref={leg} args={[geometry.leg, undefined, group.length * 2]} frustumCulled={false} castShadow receiveShadow><Surface look={white} /></instancedMesh>
    </>
  )
}
