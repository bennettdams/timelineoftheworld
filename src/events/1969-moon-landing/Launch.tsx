import { Glow } from '../../scene/Glow'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { BackSide, Color, LineCurve3, Matrix4, Vector3, type Group, type InstancedMesh, type MeshBasicMaterial, type PointLight } from 'three'
import { build, type Kit, type Vec } from '../../scene/kit'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built, BuiltMany } from '../../scene/Surface'
import { flag, looks } from './eagle'

const paint = {
  ...looks,
  tower: { material: 'enamel' as const, tint: '#c14127', tile: 1 },
  concrete: { material: 'concrete' as const, tint: '#aaa6a0', tile: 3 },
  grass: { tint: '#90a65b', tile: 1 },
  brush: { tint: '#54744f', tile: 1 },
  vapor: { tint: '#fffdfa', tile: 1 },
  water: { material: 'water' as const, tint: '#428ba8', tile: 1 },
}
const quarter = Math.PI / 2
type Tools = Kit<keyof typeof paint>

function beam(k: Tools, metal: keyof typeof paint, a: Vec, b: Vec, radius = 0.026) {
  k.tube(metal, new LineCurve3(new Vector3(...a), new Vector3(...b)), radius, { segments: 1, sides: 6 })
}

// Alternating roll patterns let tracking cameras see how the rocket was turning.
function band(k: Tools, radius: number, y: number, height: number, stagger = 0) {
  for (let i = 0; i < 4; i++) {
    k.drum('black', radius, radius, height, { at: [0, y, 0], open: true, segments: 8, arc: [quarter * i + stagger, quarter / 2] })
  }
}

function booster(k: Tools) {
  k.drum('white', 0.54, 0.54, 3.48, { at: [0, 1.99, 0], segments: 48 })
  band(k, 0.546, 0.99, 1.46)
  band(k, 0.546, 3.44, 0.53, quarter / 2)
  for (let i = 0; i < 4; i++) {
    k.within({ turn: [0, i * quarter, 0] }, () => {
      k.box('silver', [0.049, 2.96, 0.046], { at: [0, 1.83, 0.548] })
      k.drum('white', 0.04, 0.263, 0.9, { at: [0, 0.69, 0.45], segments: 16 })
      k.box('black', [0.046, 0.48, 0.26], { at: [0, 0.5, 0.7], turn: [0.48, 0, 0] })
      k.drum('graphite', 0.085, 0.178, 0.32, { at: [0, 0.155, 0.414], segments: 16 })
      k.ring('silver', 0.166, 0.016, { at: [0, 0.015, 0.414], turn: [quarter, 0, 0] })
    })
  }
  k.drum('black', 0.093, 0.17, 0.29, { at: [0, 0.14, 0] })
  for (const y of [0.28, 1.06, 1.13, 3.18, 3.68]) k.drum('silver', 0.551, 0.551, 0.035, { at: [0, y, 0] })
  k.within({ at: [0.204, 2.88, 0.507], turn: [0, 0.39, 0], scale: 0.24 }, () => flag(k))
  // Painted vehicle markings, raised just enough to stand clear of the cylinder.
  k.within({ at: [0.204, 2.24, 0.51], turn: [0, 0.39, 0] }, () => {
    for (const x of [-0.059, 0.059]) k.box('red', [0.032, 0.15, 0.015], { at: [x, 0.23, 0] })
    for (const y of [0.154, 0.078, 0, -0.078, -0.233]) k.box('red', [0.14, 0.031, 0.015], { at: [0, y, 0] })
    for (const s of [-1, 1]) {
      k.box('red', [0.031, 0.081, 0.016], { at: [s * 0.054, -s * 0.04, 0] })
      k.box('red', [0.032, 0.18, 0.016], { at: [s * 0.036, -0.22, 0], turn: [0, 0, s * 0.33] })
    }
  })
}

function upper(k: Tools) {
  k.drum('black', 0.54, 0.54, 0.32, { at: [0, 3.89, 0] })
  k.drum('white', 0.54, 0.54, 2.03, { at: [0, 5.065, 0], segments: 48 })
  band(k, 0.545, 4.27, 0.44)
  band(k, 0.545, 5.9, 0.35, quarter / 2)
  k.drum('white', 0.355, 0.54, 0.55, { at: [0, 6.35, 0] })
  k.drum('white', 0.355, 0.355, 1.19, { at: [0, 7.22, 0] })
  band(k, 0.36, 6.84, 0.41)
  k.drum('black', 0.36, 0.36, 0.14, { at: [0, 7.76, 0] })
  k.drum('white', 0.21, 0.35, 0.59, { at: [0, 8.115, 0] })
  k.drum('silver', 0.21, 0.21, 0.46, { at: [0, 8.64, 0] })
  k.drum('white', 0.07, 0.22, 0.3, { at: [0, 9.02, 0] })
  for (let i = 0; i < 4; i++) {
    k.within({ turn: [0, i * quarter, 0] }, () => {
      k.box('white', [0.061, 1.98, 0.044], { at: [0, 5.06, 0.543] })
      k.box('silver', [0.045, 1.07, 0.041], { at: [0, 7.18, 0.354] })
      beam(k, 'white', [0, 9.05, 0.13], [0, 9.54, 0.045], 0.02)
      k.drum('graphite', 0.06, 0.138, 0.24, { at: [0, 3.65, 0.28], segments: 12 })
    })
  }
  for (const y of [4.1, 4.48, 5.69, 5.75, 6.07]) k.drum('silver', 0.549, 0.549, 0.028, { at: [0, y, 0] })
  k.drum('black', 0.105, 0.105, 0.07, { at: [0, 9.53, 0] })
  k.drum('white', 0.072, 0.083, 0.49, { at: [0, 9.8, 0] })
  k.drum('silver', 0.012, 0.076, 0.18, { at: [0, 10.12, 0] })
}

function towerFloor(k: Tools) {
  k.box('tower', [1.32, 0.082, 1.3], { bevel: 0.009 })
  k.box('graphite', [0.54, 0.9, 0.76], { at: [-0.21, 0.45, 0] })
  for (let i = 0; i < 4; i++) {
    k.within({ turn: [0, i * quarter, 0] }, () => {
      k.box('tower', [0.092, 0.9, 0.092], { at: [-0.566, 0.45, 0.566], bevel: 0.007 })
      beam(k, 'tower', [-0.56, 0, 0.56], [0.56, 0.9, 0.56], 0.041)
      beam(k, 'tower', [-0.56, 0.9, 0.56], [0.56, 0, 0.56], 0.029)
      beam(k, 'silver', [-0.64, 0.16, 0.64], [0.64, 0.16, 0.64], 0.012)
    })
  }
}

const site = cachedModel(() => {
  const pad = build(paint, k => {
    k.drum('water', 95, 95, 0.25, { at: [0, -1.67, 0], segments: 48 })
    k.drum('grass', 16, 16, 0.22, { at: [0, -1.46, 0], scale: [1.4, 1, 0.72] })
    // A service road winds past the propellant tanks towards the coast.
    k.box('concrete', [1.32, 0.04, 12], { at: [-4.6, -1.32, -4.59], turn: [0, 0.21, 0] })
    for (const x of [-10.4, -8.6, 3.5]) {
      k.box('concrete', [1.37, 0.49, 1.03], { at: [x, -1.1, -6.94] })
      k.box('white', [1.44, 0.08, 1.09], { at: [x, -0.84, -6.94] })
      for (const dx of [-0.39, 0, 0.39]) k.box('blue', [0.26, 0.18, 0.05], { at: [x + dx, -1.07, -6.42] })
    }
    for (const x of [-7, 6.9]) {
      k.ring('silver', 0.871, 0.022, { at: [x, -0.25, -2.9], turn: [quarter, 0, 0] })
      k.drum('white', 0.2, 0.23, 0.08, { at: [x, 0.61, -2.9] })
    }
    k.box('concrete', [24, 0.04, 2.3], { at: [0, -1.32, 1.85] })
    k.box('concrete', [9.4, 0.52, 6.4], { at: [-0.4, -1.1, 0], bevel: 0.13 })
    k.box('graphite', [5.1, 0.72, 4.05], { at: [-0.75, -0.53, 0], bevel: 0.055 })
    k.box('silver', [5.22, 0.11, 4.15], { at: [-0.75, -0.14, 0] })
    for (let i = 0; i < 16; i++) {
      const x = -3.32 + i * 0.34
      beam(k, 'gold', [x, -0.09, 2.05], [x, 0.096, 2.05], 0.013)
    }
    beam(k, 'gold', [-3.32, 0.09, 2.05], [1.82, 0.09, 2.05], 0.014)
    k.box('black', [1.9, 0.08, 2.2], { at: [0, -0.086, 0] })
    for (let i = 0; i < 14; i++) {
      k.box('black', [0.24, 0.21, 0.04], { at: [-3.02 + i * 0.35, -0.44, 2.03] })
    }
    for (const x of [-0.64, 0.64]) {
      for (const z of [-0.6, 0.6]) k.box('silver', [0.29, 0.42, 0.29], { at: [x, 0.06, z] })
    }
    for (const x of [-2.61, -2.44, -2.27]) beam(k, 'white', [x, 0, 0.41], [x, 9.8, 0.41], 0.044)
    k.box('tower', [1.36, 0.14, 1.35], { at: [-2.1, 9.9, -0.34] })
    k.box('tower', [3.42, 0.18, 0.29], { at: [-2.96, 10.29, -0.34] })
    beam(k, 'graphite', [-4.6, 10.36, -0.34], [-2.18, 10.81, -0.34])
    beam(k, 'tower', [-2.18, 9.96, -0.34], [-2.18, 10.84, -0.34], 0.079)
    for (const x of [-7, 6.9]) {
      k.ball('white', 0.87, { at: [x, -0.25, -2.9] })
      k.drum('silver', 0.56, 0.56, 0.7, { at: [x, -1, -2.9] })
      beam(k, 'silver', [x, -0.85, -2.9], [0, -0.85, -2.9], 0.1)
    }
    for (const x of [4.5, 5.3, 6.1]) {
      k.drum('white', 0.32, 0.32, 1.45, { at: [x, -0.61, -5] })
      k.drum('red', 0.331, 0.331, 0.12, { at: [x, -0.26, -5] })
    }
  })
  const arms = build(paint, k => {
    for (const [y, length] of [[1.14, 1.03], [3.55, 1.03], [4.32, 1.03], [5.99, 1.03], [6.8, 1.22], [7.73, 1.22], [8.98, 1.36]]) {
      k.box('tower', [length, 0.12, 0.32], { at: [length / 2, y, 0] })
      beam(k, 'tower', [0, y - 0.4, 0], [length * 0.68, y, 0], 0.043)
      k.box('white', [0.17, 0.19, 0.33], { at: [length, y, 0] })
    }
  })
  const random = seeded(39)
  const shrubs = Array.from({ length: 205 }, (_, i) => {
    const turn = i * Math.PI * 2 / 205
    const radius = 0.21 + random() * 0.54
    const depth = 0.76 + random() * 0.19
    return new Matrix4().makeScale(radius * 1.5, radius * 0.61, radius)
      .setPosition(22 * depth * Math.cos(turn), -1.36, 11.35 * depth * Math.sin(turn))
  })
  return {
    brush: build(paint, k => k.ball('brush', 1, { segments: 8 })), shrubs,
    pad, arms, first: build(paint, booster), second: build(paint, upper),
    floor: build(paint, towerFloor),
    floors: Array.from({ length: 11 }, (_, i) => new Matrix4().makeTranslation(-2.1, 0.9 * i, -0.34)),
  }
})

const clouds = cachedModel(() => {
  const random = seeded(1969)
  const copies: Matrix4[] = []
  for (const [x, y, z] of [[-19, 7, -21], [14, 5, -17], [-11, 3.2, -24], [21, 12, -22], [8, 17, -23], [-17, 26, -16]]) {
    for (let i = -5; i <= 5; i++) {
      const r = (0.53 + random()) * (1.9 - Math.abs(i) * 0.22)
      copies.push(new Matrix4().makeScale(r * 1.72, r * 0.77, r).setPosition(x + 1.28 * i, y + r * 0.26, z + random() * 3))
    }
  }
  return { copies, puff: build(paint, k => k.ball('vapor', 1, { segments: 14 })) }
})

export function Clouds() {
  const { copies, puff } = clouds()
  return (
    <group rotation-y={0.434}>
      <BuiltMany parts={puff} copies={copies} looks={paint} castShadow={false} receiveShadow={false} />
    </group>
  )
}

// All puffs are functions of the mission clock, including when rewinding.
function Exhaust({ position }: { position: RefObject<number> }) {
  const smoke = useRef<InstancedMesh>(null)
  const puffs = useMemo(() => {
    const random = seeded(39)
    return Array.from({ length: 160 }, () => ({
      angle: random() * Math.PI * 2, start: random() * 0.19, speed: 9 + random() * 19, size: 0.54 + random() * 0.9,
    }))
  }, [])
  const matrix = useMemo(() => new Matrix4(), [])
  const color = useMemo(() => new Color(), [])
  useFrame(() => {
    const t = position.current
    puffs.forEach(({ angle, start, speed, size }, i) => {
      const age = Math.max(0, t - start)
      const r = size * ramp(age, 0, 0.14) * (1 + age * 3)
      const d = 0.35 + age * speed
      matrix.makeScale(r, r * 0.76, r).setPosition(Math.cos(angle) * d, -0.58 + age * age * speed, Math.sin(angle) * d)
      smoke.current!.setMatrixAt(i, matrix)
      smoke.current!.setColorAt(i, color.set(d < 1.8 ? '#ffb24c' : '#f7ede1'))
    })
    smoke.current!.instanceMatrix.needsUpdate = true
    smoke.current!.instanceColor!.needsUpdate = true
  })
  return (
    <instancedMesh ref={smoke} args={[undefined, undefined, puffs.length]} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[1, 12, 9]} />
      <meshStandardMaterial />
    </instancedMesh>
  )
}

export function Launch({ position }: { position: RefObject<number> }) {
  const { pad, first, second, floor, floors, arms, brush, shrubs } = site()
  const ground = useRef<Group>(null)
  const swing = useRef<Group>(null)
  const rocket = useRef<Group>(null)
  const stage = useRef<Group>(null)
  const flame = useRef<Group>(null)
  const upperSky = useRef<MeshBasicMaterial>(null)
  const light = useRef<PointLight>(null)
  useFrame(() => {
    const t = position.current
    const rise = 58 * Math.max(0, t - 0.09) ** 2
    upperSky.current!.opacity = 0.97 * ramp(t, 0.43, 0.99)
    const split = ramp(t, 0.68, 0.96)
    const follow = rise - 0.63 * ramp(t, 0.08, 0.33) + 1.65 * split
    ground.current!.position.y = -0.81 - follow
    ground.current!.visible = t < 0.76
    swing.current!.rotation.y = quarter * ramp(t, 0.012, 0.14)
    rocket.current!.position.y = rise - follow - 0.81
    rocket.current!.rotation.z = -0.24 * ramp(t, 0.45, 1)
    stage.current!.position.y = -split * 12
    stage.current!.rotation.z = 0.26 * split
    const fire = ramp(t, 0, 0.09) * (1 - ramp(t, 0.65, 0.68)) + 0.69 * ramp(t, 0.72, 0.77)
    flame.current!.position.y = t < 0.7 ? 0.02 : 3.56
    const width = t < 0.7 ? 1 : 0.73
    flame.current!.scale.set(width, fire * (1 + Math.sin(t * 207) * 0.047), width)
    flame.current!.visible = fire > 0
    light.current!.intensity = 17 * fire
  })
  return (
    <>
      <mesh raycast={() => null}>
        <sphereGeometry args={[510, 16, 12]} />
        <meshBasicMaterial ref={upperSky} transparent depthWrite={false} color="#08132d" side={BackSide} fog={false} />
      </mesh>
      <group ref={ground}>
        <Clouds />
        <BuiltMany parts={brush} copies={shrubs} looks={paint} castShadow={false} />
        <Built parts={pad} looks={paint} />
        <BuiltMany parts={floor} copies={floors} looks={paint} />
        <group ref={swing} position={[-1.52, 0, -0.18]}><Built parts={arms} looks={paint} /></group>
        <Exhaust position={position} />
      </group>
      <group ref={rocket}>
        <Part id="saturn" hotspot labelAt={[1.57, 6.92, 0]}>
          <group ref={stage}><Built parts={first} looks={paint} /></group>
          <Built parts={second} looks={paint} />
        </Part>
        <group ref={flame}>
          <pointLight ref={light} distance={6.5} color="#ff9c3d" />
          <Glow at={[0, -0.75, 0]} size={5.3} color="#ffb45c" opacity={0.87} />
          <mesh position-y={-2.95} raycast={() => null}>
            <cylinderGeometry args={[0.67, 0.025, 6, 24]} />
            <meshBasicMaterial color="#ff7412" transparent opacity={0.53} depthWrite={false} />
          </mesh>
          <mesh position-y={-2.28} raycast={() => null}>
            <cylinderGeometry args={[0.55, 0.035, 4.65, 18]} />
            <meshBasicMaterial color="#ffcc47" />
          </mesh>
          <mesh position-y={-1.42} raycast={() => null}>
            <cylinderGeometry args={[0.42, 0.035, 2.93, 24]} />
            <meshBasicMaterial color="#fff8d2" />
          </mesh>
        </group>
      </group>
    </>
  )
}
