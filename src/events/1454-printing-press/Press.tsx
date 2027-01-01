import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Color, DoubleSide, Euler, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Sphere, Vector3, type Group, type InstancedMesh, type Mesh, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { cachedModel } from '../../scene/model'
import { ramp } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { Built } from '../../scene/Surface'
import * as models from './models'
import { LOOKS } from './models'
import { BAR, BED, carriedAt, CASE, FORME, inkAt, letterAt, LINE, mix, onFrame, PLATEN_DROP, pressAt, secondsAt, SHEET, SHEETS, type SheetPlan } from './story'
import { drawBiblePage, lineZ, raised, type Page, type Piece } from './type'

const buildPress = cachedModel(() => ({
  body: models.pressBody(), screw: models.screw(), platen: models.platen(), bed: models.bed(), frame: models.frame(),
}))
const REST = 1.39

/** The press, with its bed, frame and type. */
export function Press({ position, page }: { position: RefObject<number>; page: Page }) {
  const built = useMemo(buildPress, [])
  const screw = useRef<Group>(null)
  const platen = useRef<Group>(null)
  const bed = useRef<Group>(null)
  const frame = useRef<Group>(null)

  useFrame(() => {
    const now = pressAt(position.current)
    screw.current!.rotation.y = now.bar
    screw.current!.position.y = BAR.y - now.pull * PLATEN_DROP
    platen.current!.position.y = REST - now.pull * PLATEN_DROP
    bed.current!.position.z = now.bedZ
    frame.current!.rotation.x = now.frame
  })

  return (
    <>
      <Part id="press" hotspot labelAt={[0, 3.95, 0.3]}>
        <Built parts={built.body} looks={LOOKS} />
        <group ref={screw}><Built parts={built.screw} looks={LOOKS} /></group>
        <group ref={platen}><Built parts={built.platen} looks={LOOKS} /></group>
      </Part>
      <group ref={bed}>
        <Part id="page" labelAt={[-0.5, 1.75, 0.2]}>
          <Built parts={built.bed} looks={LOOKS} />
          <Letters position={position} page={page} />
        </Part>
        <group ref={frame} position={[0, BED.hingeY, BED.hinge]}>
          <Part id="frame" labelAt={[0.7, 0.3, -1.4]}><Built parts={built.frame} looks={LOOKS} /></Part>
        </group>
      </group>
    </>
  )
}

const block = cachedModel(() => new RoundedBoxGeometry(1, 1, 1, 1, 0.045))
const BRIGHT = new Color('#dfe0ec')
const BLACK = new Color('#1b171e')
const BODY = 0.155
const helper = new Object3D()
const inside = new Matrix4()
/** Reaches from the bed to the case, so that flying letters are always drawn and found. */
const REACH = new Sphere(new Vector3(-2, 1.5, -1), 6)

/** Every letter is a piece of metal of its own. It comes from the case and goes back there. */
function Letters({ position, page }: { position: RefObject<number>; page: Page }) {
  const bodies = useRef<InstancedMesh>(null)
  const faces = useRef<(Mesh | null)[]>([])
  const letters = useMemo(() => page.pieces.map((piece) => ({
    piece,
    shape: piece.char ? raised(piece, page, BODY) : null,
    home: compartment(piece),
  })), [page])
  const face = useMemo(() => new MeshStandardMaterial({ map: page.texture, alphaTest: 0.5, side: DoubleSide, roughness: 0.42, metalness: 0.58 }), [page])
  useEffect(() => () => {
    letters.forEach(({ shape }) => shape?.dispose())
    face.dispose()
  }, [letters, face])

  useLayoutEffect(() => {
    const color = new Color()
    letters.forEach(({ piece }, i) => bodies.current!.setColorAt(i, color.set(piece.char ? '#a3a4b6' : '#77788c')))
    if (bodies.current!.instanceColor) bodies.current!.instanceColor.needsUpdate = true
    bodies.current!.boundingSphere = REACH
  }, [letters])

  useFrame(() => {
    const p = position.current
    letters.forEach(({ piece, home }, i) => {
      const there = letterAt(p, i, letters.length)
      const height = piece.char ? BODY : BODY * 0.66
      // Lift each sort clear of the compositor before crossing to the bed.
      const across = ramp(there, 0.12, 0.92)
      helper.position.set(
        mix(home[0], piece.x + piece.width / 2, across),
        mix(home[1], BED.floor, across) + Math.sin(there * Math.PI) * 1.96,
        mix(home[2], lineZ(page, piece.line), across),
      )
      helper.rotation.set(0, (1 - there) * 2.2, Math.sin(there * Math.PI) * 0.9)
      // In the case it is one of many, and out of sight.
      helper.scale.setScalar(there > 0.001 ? 1 : 0)
      helper.updateMatrix()
      inside.makeScale(piece.width * 0.97, height, page.lineHeight * 0.97).setPosition(0, height / 2, 0).premultiply(helper.matrix)
      bodies.current!.setMatrixAt(i, inside)
      const mesh = faces.current[i]
      if (!mesh) return
      mesh.visible = there > 0.001
      mesh.matrix.copy(helper.matrix)
      mesh.matrixWorldNeedsUpdate = true
    })
    bodies.current!.instanceMatrix.needsUpdate = true
    const ink = inkAt(p)
    face.color.lerpColors(BRIGHT, BLACK, ink)
    face.metalness = 0.58 * (1 - ink)
    face.roughness = mix(0.42, 0.54, ink)
  })

  return (
    <>
      <instancedMesh key={letters.length} ref={bodies} args={[block(), undefined, letters.length]} frustumCulled={false} castShadow receiveShadow>
        <Paint color="#ffffff" material="iron" />
      </instancedMesh>
      {letters.map(({ shape }, i) => shape && (
        <mesh key={i} ref={(mesh) => { faces.current[i] = mesh }} geometry={shape} material={face} matrixAutoUpdate={false} raycast={() => null} />
      ))}
    </>
  )
}

/** The same letter always comes from the same place in the case. */
function compartment({ char }: Piece): [number, number, number] {
  const code = char ? char.codePointAt(0)! : 0
  const row = code % 4
  const column = (code >> 2) % 8
  const along = -0.555 + row * 0.37
  return [CASE[0] + along * Math.cos(0.52), CASE[1] - along * Math.sin(0.52), CASE[2] - 1.13 + column * 0.3225 - BED.outside]
}

const paper = cachedModel(() => {
  const geometry = new PlaneGeometry(SHEET.width, SHEET.length)
  geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(12).fill(1), 3))
  return geometry
})
const print = cachedModel(() => new PlaneGeometry(FORME.width, FORME.length))
const biblePrint = cachedModel(() => new PlaneGeometry(SHEET.width * 0.8, SHEET.length * 0.86))

function Paper({ texture, ink, bible = false }: { texture: Texture; ink?: RefObject<Mesh | null>; bible?: boolean }) {
  return (
    <>
      <mesh geometry={paper()} castShadow receiveShadow><Paint color="#fff1d6" side={DoubleSide} /></mesh>
      <mesh ref={ink} geometry={bible ? biblePrint() : print()} position-z={0.006} raycast={() => null}>
        <meshBasicMaterial map={texture} color="#2a2026" transparent alphaTest={0.08} depthWrite={false} />
      </mesh>
    </>
  )
}

const lying = new Euler()
const from = new Quaternion()
const hanging = new Quaternion()
const flat = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))
const spot = new Vector3()
const goal = new Vector3()
const hangY = LINE.y - (SHEET.length * LINE.scale) / 2 + 0.02

/** From the pile to the frame, under the platen, and up on the line. */
function Sheet({ plan, texture, position }: { plan: SheetPlan; texture: Texture; position: RefObject<number> }) {
  const group = useRef<Group>(null)
  const ink = useRef<Mesh>(null)
  useFrame(() => {
    const p = position.current
    const sheet = group.current!
    const arriving = plan.place ? ramp(p, ...plan.place) : 1
    const leaving = ramp(p, ...plan.lift)
    sheet.visible = arriving > 0
    ink.current!.visible = p >= plan.printed
    if (!sheet.visible) return
    const { frame } = pressAt(Math.min(p, plan.lift[0]))
    spot.set(...onFrame(Math.min(p, plan.lift[0]), 0, SHEET.length / 2 + 0.08, -0.004))
    // Closed, the printed side faces down onto the type.
    from.setFromEuler(lying.set(Math.PI / 2 + frame, 0, 0))
    if (arriving < 1) {
      sheet.position.set(...carriedAt(p, arriving))
      sheet.quaternion.slerpQuaternions(flat, from, arriving)
      sheet.scale.setScalar(mix(0.69, 1, arriving))
      return
    }
    goal.set(plan.slot, hangY, LINE.z)
    sheet.position.lerpVectors(spot, goal, leaving)
    // High enough to clear the press
    sheet.position.y += Math.sin(leaving * Math.PI) * 1.75
    hanging.setFromEuler(lying.set(Math.sin(secondsAt(p) * 1.3 + plan.slot) * 0.025 * leaving, 0, 0))
    sheet.quaternion.slerpQuaternions(from, hanging, leaving)
    sheet.scale.setScalar(mix(1, LINE.scale, leaving))
  })
  return <group ref={group}><Paper texture={texture} ink={ink} /></group>
}

const biblePage = cachedModel(drawBiblePage)

export function Sheets({ position, page }: { position: RefObject<number>; page: Page }) {
  const [bible] = useState(biblePage)
  return (
    <>
      <Part id="sheets" labelAt={[-4.2, 4.65, LINE.z]}>
        {[-5.4, -4.2, -3].map((x, i) => (
          <group key={x} position={[x, hangY + 0.03, LINE.z]} rotation={[0.02 * i - 0.02, 0.05 - 0.04 * i, 0]} scale={LINE.scale}><Paper texture={bible} bible /></group>
        ))}
        {SHEETS.map((plan) => <Sheet key={plan.slot} plan={plan} texture={page.texture} position={position} />)}
      </Part>
    </>
  )
}
