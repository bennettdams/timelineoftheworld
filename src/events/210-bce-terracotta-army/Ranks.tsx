import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Color, type BufferGeometry, type Group, type InstancedMesh, Matrix4, Object3D, Vector3 } from 'three'
import { cachedModel } from '../../scene/model'
import { ramp, seeded } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { Built, BuiltMany } from '../../scene/Surface'
import { Fired, makeFinish, type Finish } from './Fired'
import { CORRIDORS, DRYING, FILES, FLANK, LENGTH, LOOKS, MIDDLE, PITCH, pitModel, RANK } from './sets'
import { coatsAt } from './story'
import { archer, company, distant, GRIP, halberd, infantry, ROBES, WEAPON_LOOKS } from './warrior'

type Spot = { matrix: Matrix4; robe: string }
const helper = new Object3D()

// Green was the most common colour, followed by purple, red and blue.
function robeFor(chance: number) {
  return chance < 0.38 ? ROBES.green.robe : chance < 0.65 ? ROBES.purple.robe : chance < 0.86 ? ROBES.red.robe : ROBES.blue.robe
}

/** Everybody in the pit except the visitor's own soldier, sorted by how closely he will be seen. */
const muster = cachedModel(() => {
  const random = seeded(8000)
  const near: Spot[][] = [[], [], [], []], middle: Spot[][] = [[], [], [], [], []]
  const front: Spot[] = [], far: Spot[] = []
  const place = (x: number, z: number, yaw = 0): Spot => {
    helper.position.set(x + (random() - 0.5) * 0.05, 0, z + (random() - 0.5) * 0.07)
    helper.rotation.set(0, yaw + (random() - 0.5) * 0.09, 0)
    helper.scale.setScalar(0.96 + random() * 0.08)
    helper.updateMatrix()
    return { matrix: helper.matrix.clone(), robe: robeFor(random()) }
  }
  const rows = Math.floor((LENGTH - 2) / RANK)
  for (let corridor = 0; corridor < CORRIDORS; corridor++) {
    const start = (corridor - (CORRIDORS - 1) / 2) * PITCH
    for (let row = 0; row < rows; row++) for (const file of FILES) {
      const x = start + file, z = -row * RANK
      if (!row && !x) continue
      const spot = place(x, z)
      const face = (row * 3 + file + 5 + corridor) % 4
      if (Math.abs(start) <= PITCH && row < 4) near[face].push(spot)
      else if (Math.abs(start) <= PITCH * 2 && row < 12) middle[face].push(spot)
      else far.push(spot)
    }
  }
  // Along both sides, one of two files faces outwards to guard the flank.
  for (const side of [-1, 1]) for (let row = 0; row < rows; row++) for (const file of [0, 1]) {
    far.push(place(MIDDLE + side * (FLANK + file * 1.05 - 0.4), -row * RANK, file ? side * Math.PI / 2 : 0))
  }
  // Three ranks of lightly dressed soldiers stand across the front.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 68; i++) {
    const x = MIDDLE + (i - 33.5) * 0.92
    ;(Math.abs(x) < 6.5 ? front : Math.abs(x) < 16 ? middle[4] : far).push(place(x, 5.2 + row * 1.25))
  }
  return { near, middle, front, far }
})

/** The first rows of the opened trench. The earth covers most of them. */
const buried = cachedModel(() => {
  const random = seeded(1974)
  const groups: Spot[][] = [[], [], [], []]
  for (const corridor of [-1, 0, 1]) for (let row = 0; row < 9; row++) for (const file of FILES) {
    const x = corridor * PITCH + file
    if (!row && (corridor === 0 && file >= 0)) continue
    // Some have fallen over and are still lost in the ground.
    if (row && random() < 0.2) continue
    const tilt = row && random() < 0.3 ? 0.2 + random() * 0.16 : random() * 0.05
    helper.position.set(x + (random() - 0.5) * 0.16, corridor || row ? 0.05 * random() : 0, -row * RANK + (random() - 0.5) * 0.14)
    helper.rotation.set(tilt * (random() - 0.3), (random() - 0.5) * 0.3, tilt * (random() < 0.5 ? 1 : -1))
    helper.scale.setScalar(0.96 + random() * 0.08)
    helper.updateMatrix()
    groups[(row * 3 + file + 5 + corridor) % 4].push({ matrix: helper.matrix.clone(), robe: robeFor(random()) })
  }
  return groups
})

function Crowd({ geometry, spots, finish, castShadow = true }: { geometry: BufferGeometry; spots: Spot[]; finish: Finish; castShadow?: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const color = new Color()
    spots.forEach(({ matrix, robe }, i) => {
      mesh.current!.setMatrixAt(i, matrix)
      mesh.current!.setColorAt(i, color.set(robe))
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    mesh.current!.instanceColor!.needsUpdate = true
    mesh.current!.computeBoundingSphere()
  }, [spots])
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, spots.length]} castShadow={castShadow} receiveShadow raycast={() => null}>
      {/* The colours of the first instance decide whether the shader is compiled with them. */}
      <Fired look={WEAPON_LOOKS.shaft} finish={finish} many />
    </instancedMesh>
  )
}

/** Half-buried neighbours, bare except for a few traces of paint. */
export function Buried() {
  const finish = useMemo(() => {
    const old = makeFinish()
    old.uTrace.value = 0.36
    return old
  }, [])
  return buried().map((spots, i) => <Crowd key={i} geometry={infantry()[i]} spots={spots} finish={finish} />)
}

/** Unpainted figures in the shade of the potters' shelter. */
export function Drying() {
  const finish = useMemo(makeFinish, [])
  const spots = useMemo(() => DRYING.map(matrix => ({ matrix, robe: ROBES.green.robe })), [])
  return infantry().map((geometry, i) => <Crowd key={i} geometry={geometry} spots={spots.filter((_, j) => j % 4 === i)} finish={finish} />)
}

export function Ranks({ position, marked }: { position: RefObject<number>; marked: boolean }) {
  const { near, middle, front, far } = muster()
  const model = pitModel()
  const finish = useMemo(makeFinish, [])
  const roof = useRef<Group>(null)
  const weapons = useRef<Group>(null)
  const grips = useMemo(() => {
    const grip = new Vector3()
    return [near, middle.slice(0, 4)].map(ranks => ranks.flat().map(({ matrix }) => new Matrix4().makeTranslation(grip.set(...GRIP).applyMatrix4(matrix))))
  }, [near, middle])
  useFrame(() => {
    const p = position.current
    const { trace, lacquer, paint } = coatsAt(p)
    finish.uTrace.value = trace
    finish.uLacquer.value = lacquer
    finish.uPaint.value = paint
    // The roof burned or rotted, and the wooden shafts are gone as well.
    const left = 1 - ramp(p, 4.5, 4.6)
    roof.current!.visible = p > 3.9 && left > 0
    weapons.current!.visible = left > 0
  })
  return <>
    <Part id="walls" labelAt={[3.6, 3.9, 0.4]} hotspot={marked && p3(3.6, 3.4, 0.2)}><Built parts={model.pit} looks={LOOKS} /></Part>
    <group ref={roof}>
      <Part id="roof" labelAt={[0, 9, -96]} hotspot={marked && p3(12, 5, -112)}><Built parts={model.roof} looks={LOOKS} castShadow={false} /></Part>
    </group>
    <Part id="mound" labelAt={[0, 50, -430]} hotspot={marked && p3(0, 14, -372)}><Built parts={model.mound} looks={LOOKS} castShadow={false} receiveShadow={false} /></Part>
    {near.map((spots, i) => <Crowd key={i} geometry={infantry()[i]} spots={spots} finish={finish} />)}
    {middle.map((spots, i) => <Crowd key={i} geometry={company()[i]} spots={spots} finish={finish} castShadow={false} />)}
    <Crowd geometry={archer()} spots={front} finish={finish} />
    <Crowd geometry={distant()} spots={far} finish={finish} castShadow={false} />
    <group ref={weapons}>{grips.map((copies, i) => <BuiltMany key={i} parts={halberd()} looks={WEAPON_LOOKS} copies={copies} castShadow={!i} />)}</group>
  </>
}
const p3 = (x: number, y: number, z: number): [number, number, number] => [x, y, z]
