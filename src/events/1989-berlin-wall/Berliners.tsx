import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { Color, Matrix4, Object3D, type InstancedMesh } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { carvedHead, drape } from '../../scene/character'
import { hand, sculpt } from '../../scene/sculpt'
import { build, type Kit } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Surface } from '../../scene/Surface'

const white = { tint: '#ffffff', tile: 0.24, material: 'linen' } as const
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
    return sculpt(mergeGeometries(parts.map(({ name, geometry }) => {
      // A constant UV keeps the cloth weave off faces and hands in the merged mesh.
      if (name === 'skin' || name === 'hair') geometry.getAttribute('uv').array.fill(0)
      const color = new Color(palette[name])
      const shades = geometry.getAttribute('color')
      for (let j = 0; j < shades.count; j++) {
        const s = shades.getX(j)
        shades.setXYZ(j, s * color.r, s * color.g, s * color.b)
      }
      return geometry
    })))
  }
  const body = piece(k => {
    const hem = i === GUARD ? 0.48 : 0.53 + 0.051 * (i % 3)
    k.shape('coat', drape([
      [hem, 0.252, 0.216, 0.039], [hem + 0.035, 0.268, 0.226, 0.04],
      [hem + 0.079, 0.257, 0.215, 0.039], [0.76, 0.26, 0.213, 0.06],
      [0.804, 0.244, 0.192, 0.033, 0, 0.69], [0.854, 0.267, 0.217, 0.081, 0.01],
      [0.899, 0.252, 0.2, 0.063, 0, 0.78], [0.962, 0.268, 0.213, 0.057, 0.006],
      [1.123, 0.28, 0.217, 0.036], [1.194, 0.293, 0.222, 0.025],
      [1.248, 0.278, 0.196, 0.03], [1.3, 0.195, 0.15, 0.017],
      [1.354, 0.129, 0.113, 0],
    ], 6))
    k.shape('coat', drape([[hem, 0.025, 0.013, 0, 0.219], [0.79, 0.024, 0.015, 0, 0.212],
      [0.862, 0.026, 0.016, 0, 0.233], [0.92, 0.023, 0.018, 0, 0.21],
      [1.257, 0.025, 0.017, 0, 0.216]], 3), { shade: 0.68 })
    k.shape('scarf', drape([
      [1.205, 0.174, 0.203, 0.026, 0.018], [1.236, 0.224, 0.237, 0.059, 0.012],
      [1.272, 0.239, 0.232, 0.056], [1.298, 0.22, 0.221, 0.035, 0, 0.72],
      [1.331, 0.221, 0.233, 0.048], [1.358, 0.178, 0.169, 0.029],
    ]), { turn: [0, 0.24 * i, 0] })
    if (i !== GUARD) {
      // The short end comes out beneath the knot and falls over the chest.
      k.shape('scarf', drape([
        [-0.059, 0.071, 0.045, 0.04, 0, 0.72], [-0.037, 0.086, 0.055, 0.05],
        [0.023, 0.092, 0.058, 0.073], [0.058, 0.062, 0.042, 0.058],
      ]), { at: [0.071, 1.229, 0.22], turn: [0, 0.24, -0.23] })
      k.shape('scarf', drape([
        [-0.39, 0.076, 0.033, 0.122, 0.047], [-0.36, 0.08, 0.037, 0.097, 0.046],
        [-0.26, 0.063, 0.031, 0.119, 0.026], [-0.12, 0.066, 0.032, 0.103, 0.01, 0.87],
        [-0.06, 0.074, 0.044, 0.068], [0.013, 0.068, 0.049, 0.05],
      ], 4), { at: [0.057, 1.246, 0.21], turn: [0.031, 0.282, 0.23 + i * 0.035] })
    } else {
      k.drum('scarf', 0.27, 0.27, 0.074, { at: [0, 0.79, 0], scale: [1, 1, 0.83], segments: 24 })
    }
  })
  const head = piece(k => {
    carvedHead(k, 'skin', 'hair', (['round', 'long', 'square'] as const)[i % 3], { fringe: i !== GUARD && i % 2 !== 0 })
    if (i === GUARD) {
      k.drum('coat', 0.265, 0.213, 0.133, { at: [0, 0.196, 0], segments: 24 })
      k.ball('scarf', 0.188, { at: [0, 0.132, 0.164], scale: [1, 0.096, 0.72] })
    } else if (i % 2 === 0) {
      k.shape('scarf', drape([
        [0.079, 0.233, 0.245, 0.01], [0.094, 0.244, 0.254, 0.018],
        [0.152, 0.244, 0.252, 0.019], [0.169, 0.231, 0.236, 0.012],
        [0.176, 0.222, 0.226, 0.029], [0.232, 0.209, 0.214, 0.048, -0.024],
        [0.31, 0.134, 0.14, 0.057, -0.066], [0.343, 0.043, 0.058, 0.063, -0.105],
      ], 6), { at: [0, 0, -0.018], turn: [-0.105, 0, 0.062] })
    } else {
      k.ball('hair', 0.197, { at: [0, -0.035, -0.122], scale: [1, 1.48, 0.66], segments: 16 })
    }
  })
  const sleeve = piece(k => {
    k.shape('coat', drape([
      [-0.35, 0.064, 0.076, 0.02], [-0.31, 0.097, 0.11, 0.031],
      [-0.272, 0.11, 0.116, 0.069], [-0.244, 0.101, 0.102, 0.057, 0, 0.68],
      [-0.199, 0.119, 0.123, 0.092, -0.008], [-0.128, 0.117, 0.113, 0.063],
      [-0.042, 0.127, 0.132, 0.051], [0.033, 0.117, 0.125, 0.043],
      [0.083, 0.093, 0.097, 0.026], [0.111, 0.038, 0.052, 0],
    ]))
  })
  const forearm = piece(k => {
    k.shape('coat', drape([
      [-0.266, 0.069, 0.072, 0.014], [-0.248, 0.08, 0.083, 0.02],
      [-0.211, 0.083, 0.084, 0.02, 0, 0.73], [-0.191, 0.101, 0.099, 0.056],
      [-0.125, 0.105, 0.11, 0.077], [-0.09, 0.092, 0.096, 0.045, 0, 0.7],
      [-0.052, 0.105, 0.109, 0.086], [0.013, 0.108, 0.102, 0.049],
      [0.073, 0.068, 0.073, 0.023],
    ]))
    k.within({ at: [0, -0.315, 0] }, () => hand(k, 'skin', i === GUARD || i % 2 === 1))
  })
  const thigh = piece(k => {
    k.shape('pants', drape([
      [-0.36, 0.075, 0.079, 0.028], [-0.319, 0.106, 0.112, 0.038],
      [-0.254, 0.104, 0.111, 0.052, 0.013, 0.8], [-0.201, 0.115, 0.12, 0.064],
      [-0.049, 0.119, 0.132, 0.036], [0.072, 0.124, 0.133, 0.029],
    ], 4))
  })
  const shin = piece(k => {
    k.shape('pants', drape([
      [-0.302, 0.088, 0.083, 0.026], [-0.263, 0.104, 0.109, 0.077],
      [-0.211, 0.089, 0.091, 0.037, 0, 0.75], [-0.126, 0.11, 0.107, 0.064, -0.012],
      [-0.068, 0.095, 0.091, 0.048], [-0.039, 0.106, 0.107, 0.058],
      [0.047, 0.097, 0.099, 0.025],
    ], 4))
    k.shape('pants', drape([
      [-0.365, 0.095, 0.171, 0, 0.061], [-0.34, 0.106, 0.182, 0, 0.063],
      [-0.311, 0.104, 0.18, 0, 0.064], [-0.28, 0.099, 0.157, 0, 0.053],
      [-0.235, 0.091, 0.098, 0],
    ]), { shade: 0.27 })
  })
  return { body, head, sleeve, forearm, thigh, shin }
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
const torso = new Matrix4()
const limb = new Matrix4()
const tip = new Matrix4()
const pivot = new Matrix4().makeTranslation(0, -0.69, 0)
const pieces = ['body', 'head', 'sleeve', 'forearm', 'thigh', 'shin'] as const
type Piece = typeof pieces[number]
const copies = (piece: Piece) => piece === 'body' || piece === 'head' ? 1 : 2

function pose(out: Matrix4, base: Matrix4, x: number, y: number, z: number,
  lean: number, turn: number, tilt: number) {
  joint.position.set(x, y, z)
  joint.rotation.set(lean, turn, tilt, 'YXZ')
  joint.updateMatrix()
  return out.multiplyMatrices(base, joint.matrix)
}

type Clock = RefObject<number>

export function Berliners({ time }: { time: Clock }) {
  return outfits.map((_, i) => <Group key={i} outfit={i} time={time} />)
}

function Group({ outfit, time }: { outfit: number; time: Clock }) {
  const meshes = useRef<Partial<Record<Piece, InstancedMesh>>>({})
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
      const sway = Math.sin(t * 11 + phase)
      const brisk = Math.abs(stride)
      const guard = outfit === GUARD
      const wait = (1 - joy) * (1 - brisk)
      const weight = 0.036 * Math.sin(phase) * wait - 0.039 * stride
      const lean = guard ? 0.018 : 0.091 + brisk * 0.14 - joy * (0.13 + 0.067 * sway)
      const twist = 0.154 * Math.sin(phase) + 0.196 * stride + joy * sway * 0.116
      const tilt = 0.057 * Math.cos(phase) + 0.086 * joy * sway
      const floor = y === 0 && Math.abs(x - 1) < 3 ? -0.04 : y
      parent.position.set(x, floor - 0.036 * stride ** 2, z)
      parent.rotation.set(0, turn, 0)
      parent.scale.set(width, height, 1)
      parent.updateMatrix()
      pose(torso, parent.matrix, weight, 0.69, 0, lean, twist, tilt).multiply(pivot)
      const parts = meshes.current
      parts.body!.setMatrixAt(count, torso)
      const glance = 0.29 * Math.sin(t * 3 + phase) + (guard ? 0.26 : 0.11) * Math.cos(phase)
      parts.head!.setMatrixAt(count, pose(tip, torso, 0, 1.497, 0.018,
        -lean * 0.68 - joy * 0.164, glance - twist * 0.54, -tilt * 0.52))
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        const n = count * 2 + j
        const swing = side * stride
        const bend = 0.09 + 0.044 * Math.sin(phase) + 0.242 * Math.max(swing, 0)
        parts.thigh!.setMatrixAt(n, pose(limb, parent.matrix, side * 0.119, 0.675, 0,
          swing * 0.43 - bend - side * weight * 3, 0.12 * side, side * (0.033 + wait * 0.043)))
        parts.shin!.setMatrixAt(n, pose(tip, limb, 0, -0.31, 0, bend * 1.81, 0, 0))

        // One arm can stay low while the other waves. Bend from the elbow
        // for the waiting crowd and turn the guards' palms towards the queue.
        const leading = j === (index + outfit) % 2
        const signal = guard && leading
        const raised = joy * (leading ? 1 : phase < 2.98 ? 0.89 : 0.21)
        const wave = Math.sin(t * 13 + phase + j * 1.68)
        const fold = wait * (leading ? 0.48 + 0.35 * Math.cos(phase) : 0.14)
        const lift = signal ? 0.934 : 0.09 + 0.48 * swing + 0.3 * fold + 0.31 * raised
        const flare = 0.162 + 0.111 * fold + raised * (1.856 + 0.29 * wave)
        parts.sleeve!.setMatrixAt(n, pose(limb, torso, side * 0.256, 1.176, 0,
          -lift, -side * fold * 0.36, side * flare))
        const flex = signal ? 1.061 : 0.363 + 1.31 * fold + 0.38 * brisk - raised * 0.16
        parts.forearm!.setMatrixAt(n, pose(tip, limb, 0, -0.289, 0,
          -flex, -side * (0.35 + fold * 0.8), side * (raised * (0.7 - 0.33 * wave) - 0.26 * fold)))
      }
      count++
    }
    for (const piece of pieces) {
      const mesh = meshes.current[piece]!
      mesh.count = count * copies(piece)
      mesh.instanceMatrix.needsUpdate = true
    }
  })
  return pieces.map(piece => (
    <instancedMesh key={piece} ref={mesh => { meshes.current[piece] = mesh ?? undefined }}
      args={[geometry[piece], undefined, group.length * copies(piece)]} frustumCulled={false} castShadow receiveShadow>
      <Surface look={white} />
    </instancedMesh>
  ))
}
