import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { use, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Vector3, type Group } from 'three'
import { Glow } from '../../scene/Glow'
import type { Vec } from '../../scene/kit'
import { block, ground, lighting } from '../../scene/lighting'
import { usePlaying } from '../../scene/motion'
import { Part, SelectionContext } from '../../scene/Part'
import { Puffs } from '../../scene/Puffs'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact, Surface } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { excavator, looseBrush, potters, WORK_LOOKS } from './people'
import { Buried, Drying, Ranks } from './Ranks'
import { EDGE, fragments, LENGTH, LOOKS, makeEarth, MIDDLE, PITCH, trenchGround, WALL, yardModel } from './sets'
import { Soldier, type Choice } from './Soldier'
import { coatsAt, DURATIONS, END, INSPECT, OPENING, placeAt, secondsInAir, STAGES, stageAt, viewAt } from './story'
import { BEARDS, FACES, ROBES, type Robe } from './warrior'

const CAMERA = { position: OPENING.from, target: OPENING.to, minDistance: 1.8, maxDistance: 150, lowest: 0.02, fov: 32 }
const SHADOWS: Vec = [0, 1, -1.5]

const wallAt = (x: number, height: number, back: number, front: number) =>
  block([x - WALL.width / 2 + 0.05, 0, back], [x + WALL.width / 2 - 0.05, height, front], LOOKS.rammed.tint)

const trenchLight = lighting({
  center: [0, 2, -1.5], size: [19, 6, 15], sky: '#bcd6ff', skyPower: 0.6,
  sun: { from: [-0.95, 0.92, 0.95], color: '#ffe0ae', strength: 3.9 },
  reflectors: [
    ground(0, LOOKS.earth.tint),
    block([-50, 0, -50], [50, 1.4, -2], LOOKS.earth.tint),
    ...[-1.5, -0.5, 0.5, 1.5].map(i => wallAt(MIDDLE + i * PITCH, 2.3, -16, 2)),
  ],
})
const yardLight = lighting({
  center: [0, 2, -1.5], size: [18, 6, 15], sky: '#c3d6ff', skyPower: 0.56,
  sun: { from: [-1, 0.8, 0.72], color: '#ffd9a0', strength: 3.9 },
  reflectors: [ground(0, LOOKS.earth.tint), block([-7.7, 0, -8.4], [-3.3, 2.7, -4], LOOKS.mudbrick.tint), block([0.8, 3, -6.5], [7.2, 3.9, -2.9], LOOKS.thatch.tint)],
})
const pitLight = lighting({
  // Three samples across each corridor and none inside a wall. Along the corridors little changes.
  center: [MIDDLE, 2.5, -75], size: [38 * PITCH / 3, 7, 260], resolution: [39, 7, 12], capture: [0.5, 2.5, -5], sky: '#bdd5ff', skyPower: 0.64,
  sun: { from: [-0.72, 1.2, 0.95], color: '#ffe4b8', strength: 3.8 },
  reflectors: [
    block([-60, -1, -LENGTH - 10], [60, 0, 12], LOOKS.brick.tint),
    block([-200, -1, 12], [200, 5, 102], LOOKS.earth.tint),
    ...Array.from({ length: 10 }, (_, i) => wallAt(MIDDLE + (i - 4.5) * PITCH, WALL.height, -LENGTH, 1.2)),
    block([-160, 0, -300], [MIDDLE - EDGE, 5, 60], LOOKS.earth.tint), block([MIDDLE + EDGE, 0, -300], [160, 5, 60], LOOKS.earth.tint),
  ],
})
const LIGHTS = { trench: trenchLight, yard: yardLight, pit: pitLight }

/** Parts of the soldier that carry a marker in each step. Later on, his surroundings need the markers. */
const MARKED = [['hair', 'armour'], ['armour', 'stamp'], [], ['hands', 'hair'], []]

const FACE_NAMES = { square: 'Square', round: 'Round', long: 'Long', high: 'Broad' }
const BEARD_NAMES = { none: 'Clean-shaven', moustache: 'Moustache', beard: 'Beard' }

export default function Scene(props: SceneProps) {
  const { selectedId } = props
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [stage, setStage] = useState(0)
  const [ended, setEnded] = useState(false)
  const [choice, setChoice] = useState<Choice>({ face: 'square', beard: 'moustache', robe: 'green' })
  const position = useRef(0)
  /** The camera follows the story until the visitor takes over. */
  const guided = useRef(true)
  /** A single action, such as adding the next part, plays up to this moment. */
  const until = useRef<number | null>(null)
  const [acting, setActing] = useState(false)

  // A part chosen from the text may belong to another moment. Show it there without losing our place.
  const inspected = selectedId ? INSPECT[selectedId] : undefined
  const elsewhere = inspected && !inspected.shows(position.current) ? inspected.at : null
  const place = placeAt(elsewhere ?? step)

  function goTo(target: number) {
    position.current = target
    guided.current = true
    until.current = null
    setActing(false)
    setStep(Math.min(END - 1, Math.floor(target)))
    if (target >= 2 && target < 3) setStage(stageAt(target - 2))
    setEnded(target >= END)
  }

  /** Play on to one moment within this step, then stop. */
  function act(from: number, to: number) {
    props.onSelect(null)
    goTo(from)
    setPlaying(false)
    until.current = to
    setActing(true)
  }

  function restore(robe: Robe) {
    setChoice({ ...choice, robe })
    props.onSelect(null)
    if (step === 1) act(1.6, 1.98)
  }

  function controls() {
    if (step === 0) return <button type="button" onClick={() => act(position.current > 0.9 ? 0 : position.current, Math.min(0.97, (position.current > 0.9 ? 0 : position.current) + 0.33))}>Brush away earth</button>
    if (step === 1) return <>
      <span>Robe</span>
      {(Object.keys(ROBES) as Robe[]).map(robe => (
        <button key={robe} type="button" aria-pressed={choice.robe === robe} onClick={() => restore(robe)}>{robe[0].toUpperCase() + robe.slice(1)}</button>
      ))}
    </>
    if (step === 2) return <>
      {stage >= 4 && <>
        <label>Face
          <select value={choice.face} onChange={event => { setChoice({ ...choice, face: event.target.value as Choice['face'] }); act(2.72, 2.87) }}>
            {FACES.map(face => <option key={face} value={face}>{FACE_NAMES[face]}</option>)}
          </select>
        </label>
        <label>Beard
          <select value={choice.beard} onChange={event => { setChoice({ ...choice, beard: event.target.value as Choice['beard'] }); if (position.current < 2.87) act(2.86, 2.87) }}>
            {BEARDS.map(beard => <option key={beard} value={beard}>{BEARD_NAMES[beard]}</option>)}
          </select>
        </label>
      </>}
      {stage < STAGES.length - 1
        ? <button type="button" onClick={() => act(2 + STAGES[stage + 1].at, 2 + (STAGES[stage + 2]?.at ?? 1) - 0.005)}>{['Lay the coils', 'Add the armour', 'Add the arms', 'Add the head', 'Fire the clay'][stage]}</button>
        : <button type="button" onClick={() => act(2, 2 + STAGES[1].at - 0.005)}>Start again</button>}
    </>
    if (step === 3) return null
    return <>
      <button type="button" onClick={() => act(4.4, 4.45)}>As they were made</button>
      <button type="button" onClick={() => act(4.5, 4.8)}>As they are found</button>
      <button type="button" onClick={() => { goTo(3); setPlaying(false) }}>Find your soldier</button>
    </>
  }

  const tools = !selectedId && controls()
  return (
    <SceneFrame
      {...props}
      camera={CAMERA}
      lighting={LIGHTS[place]}
      fill={<>
        <hemisphereLight args={['#cfe0ff', '#e2a86c', place === 'pit' ? 1.05 : 0.9]} />
        {place === 'yard' && <pointLight position={[-4.3, 0.8, -4]} color="#ff8b3d" intensity={7} distance={5} />}
      </>}
      haze={place === 'pit' ? { color: '#e9dcc6', zenith: '#7db4e6', near: 45, far: 620 } : { color: '#ecd9b8', zenith: '#80b6e6', near: 13, far: place === 'yard' ? 62 : 75 }}
      shadowSize={13}
      shadowCenter={SHADOWS}
      step={step}
      position={position}
      playing={playing}
      ended={ended}
      onScrub={at => { props.onSelect(null); goTo(at); setPlaying(false) }}
      onChooseStep={chosen => { props.onSelect(null); goTo(chosen); setPlaying(true) }}
      onPlayingChange={next => {
        props.onSelect(null)
        if (ended) goTo(0)
        until.current = null
        setActing(false)
        setPlaying(next)
      }}
      notice={step === 2 ? STAGES[stage] : undefined}
      tools={tools && <div className="control-group">{tools}</div>}
      overlay={<AirClock position={position} hidden={selectedId !== null} />}
    >
      <Clock
        position={position} until={until} step={step} stage={stage}
        running={(playing || acting) && !ended && selectedId === null}
        onStep={next => { setStep(next); guided.current = true }}
        onStage={setStage}
        onArrive={() => setActing(false)}
        onEnd={() => { setEnded(true); setPlaying(false) }}
      />
      <Story position={position} elsewhere={elsewhere} selectedId={selectedId} guided={guided} place={place} step={step} choice={choice} playing={playing || acting} />
    </SceneFrame>
  )
}

type ClockProps = {
  position: RefObject<number>
  until: RefObject<number | null>
  running: boolean
  step: number
  stage: number
  onStep: (step: number) => void
  onStage: (stage: number) => void
  onArrive: () => void
  onEnd: () => void
}

/** Moves the story forward. Everything else reads its place from `position`. */
function Clock({ position, until, running, step, stage, onStep, onStage, onArrive, onEnd }: ClockProps) {
  useFrame((_, elapsed) => {
    if (!running) return
    const goal = until.current
    const next = Math.min(goal ?? END, position.current + Math.min(elapsed, 0.05) / DURATIONS[step])
    position.current = next
    if (goal !== null && next >= goal) {
      until.current = null
      onArrive()
    }
    if (next >= END) return onEnd()
    if (Math.floor(next) !== step) onStep(Math.floor(next))
    if (next >= 2 && next < 3 && stageAt(next - 2) !== stage) onStage(stageAt(next - 2))
  }, -2)
  return null
}

type StoryProps = {
  position: RefObject<number>
  elsewhere: number | null
  selectedId: string | null
  guided: RefObject<boolean>
  place: 'trench' | 'yard' | 'pit'
  step: number
  choice: Choice
  playing: boolean
}

function Story({ position, elsewhere, selectedId, guided, place, step, choice, playing }: StoryProps) {
  /** What the scene shows. It differs from the story only while a part from another moment is on stage. */
  const shown = useRef(position.current)
  useFrame(() => { shown.current = Math.min(elsewhere ?? position.current, 4.9999) }, -1)
  return <>
    <Director shown={shown} selectedId={selectedId} guided={guided} />
    <Soldier position={shown} choice={choice} marked={MARKED[step]} />
    {place === 'trench' && <Trench position={shown} />}
    {place === 'yard' && <Yard position={shown} playing={playing} />}
    {place === 'pit' && <Ranks position={shown} marked={step === 4} />}
  </>
}

type Controls = { target: Vector3; addEventListener: (type: 'start', listener: () => void) => void; removeEventListener: (type: 'start', listener: () => void) => void }

/** Moves the camera with the story. Dragging or zooming takes over from it. */
function Director({ shown, selectedId, guided }: { shown: RefObject<number>; selectedId: string | null; guided: RefObject<boolean> }) {
  const camera = useThree(state => state.camera)
  const controls = useThree(state => state.controls) as unknown as Controls | null
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const goal = useMemo(() => new Vector3(), [])
  const last = useRef<string>(placeAt(shown.current))
  const inspecting = useRef(selectedId)
  const free = useRef(false)

  useEffect(() => {
    if (!controls) return
    const takeOver = () => {
      free.current = true
      if (!inspecting.current) guided.current = false
    }
    controls.addEventListener('start', takeOver)
    return () => controls.removeEventListener('start', takeOver)
  }, [controls, guided])

  useFrame((_, elapsed) => {
    if (!controls) return
    if (inspecting.current !== selectedId) {
      inspecting.current = selectedId
      free.current = false
    }
    const place = placeAt(shown.current)
    const cut = place !== last.current
    last.current = place
    const close = selectedId ? INSPECT[selectedId]?.view : undefined
    if (!cut && (close ? free.current : !guided.current)) return
    const { from, to } = close ?? viewAt(shown.current)
    const follow = still || cut ? 1 : 1 - Math.exp(-(close ? 3.4 : 4.5) * Math.min(elapsed, 0.1))
    camera.position.lerp(goal.set(...from), follow)
    controls.target.lerp(goal.set(...to), follow)
  })
  return null
}

function Trench({ position }: { position: RefObject<number> }) {
  const { onSelect } = use(SelectionContext)
  const earth = useMemo(makeEarth, [])
  useEffect(() => () => earth.geometry.dispose(), [earth])
  const tool = useRef<Group>(null)
  const over = useRef(false)
  const last = useRef(0)
  useFrame(() => {
    const p = position.current
    if (p < last.current - 0.02) earth.reset()
    last.current = p
    // The digging has begun before the visitor arrives.
    earth.write(Math.min(1, 0.36 + p * 0.75))
    if (p >= 1) over.current = false
    tool.current!.visible = over.current
  })
  const sweep = (event: ThreeEvent<PointerEvent>) => {
    if (position.current >= 1) return
    event.stopPropagation()
    // Turning the view should not dig.
    if (event.buttons && event.type === 'pointermove') return
    const { x, y, z } = event.point
    over.current = true
    tool.current!.position.set(x, y + 0.13, z)
    tool.current!.rotation.set(-0.5, 0.4, 0.5 * Math.sin(performance.now() / 70))
    earth.sweep(x, z, event.type === 'pointerdown' ? 0.6 : 0.07)
  }
  /** What is still buried cannot be picked through the earth. */
  const cover = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta < 6) onSelect(null)
  }
  return <>
    <mesh geometry={trenchGround()} receiveShadow castShadow raycast={() => null}><Surface look={LOOKS.earth} /></mesh>
    <mesh geometry={earth.geometry} receiveShadow castShadow onClick={cover} onPointerOver={event => event.stopPropagation()} onPointerMove={sweep} onPointerDown={sweep} onPointerOut={() => { over.current = false }}><Surface look={LOOKS.earth} /></mesh>
    <group ref={tool} visible={false} scale={1.5}><Built parts={looseBrush()} looks={WORK_LOOKS} /></group>
    <Built parts={fragments()} looks={LOOKS} />
    <Built parts={excavator()} looks={WORK_LOOKS} />
    <Contact at={[-1.12, 1.05, 0.95]} size={[1.1, 1.1]} opacity={0.32} />
    <Buried />
  </>
}

function Yard({ position, playing }: { position: RefObject<number>; playing: boolean }) {
  const model = yardModel()
  const fire = useRef<Group>(null)
  useFrame(() => {
    const t = position.current * 40
    fire.current!.scale.setScalar(1 + 0.05 * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 8.3))
  })
  return <>
    <Built parts={model.yard} looks={LOOKS} />
    <Built parts={model.heads} looks={LOOKS} />
    <Contact at={[3.9, 0.015, -4.6]} size={[8, 4]} opacity={0.4} />
    <Contact at={[-5.4, 0.015, -6]} size={[6.6, 6.6]} opacity={0.45} />
    <Drying />
    <Part id="potters" labelAt={[1.15, 2, 0.35]} hotspot={[-2.1, 1.55, -0.3]}><Built parts={potters()} looks={WORK_LOOKS} /></Part>
    <Contact at={[1.1, 0.015, 0.36]} size={[1.2, 1.2]} />
    <Contact at={[-2.35, 0.015, -0.6]} size={[1.2, 1.2]} />
    <group ref={fire} position={[-4.2, 0.55, -4.35]}>
      <Glow at={[0, 0, 0]} size={1.5} color="#ff8a32" opacity={0.75} />
      <Glow at={[0, -0.06, 0.05]} size={0.75} color="#ffd78a" opacity={0.8} />
    </group>
    <Puffs rate={3.2} playing={playing} life={5} density={0.3} color="#e7ddd0" spread={3.4}
      emit={() => ({ at: [-5.5, 3.5, -6.2], drift: [0.28 + Math.random() * 0.1, 0.62, -0.05], size: 0.36 })} />
  </>
}

/** Time since the earth came off, while the paint is falling. */
function AirClock({ position, hidden }: { position: RefObject<number>; hidden: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const time = useRef<HTMLSpanElement>(null)
  const note = useRef<HTMLSpanElement>(null)
  // Written directly to the page, because it changes on every frame.
  useEffect(() => {
    let frame = 0
    const update = () => {
      const p = position.current
      const seconds = Math.floor(secondsInAir(p))
      box.current!.style.display = hidden || p < 1 || p > 1.42 || coatsAt(p).lacquer > 0.2 ? 'none' : ''
      const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      if (time.current!.textContent !== text) time.current!.textContent = text
      const words = seconds < 15 ? 'in the open air' : seconds < 240 ? 'the lacquer curls' : 'the paint has flaked off'
      if (note.current!.textContent !== words) note.current!.textContent = words
      frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [position, hidden])
  return (
    <div className="scene-counter" aria-hidden="true" ref={box} style={{ display: 'none' }}>
      <span className="scene-counter-year" ref={time} />
      <span ref={note} />
    </div>
  )
}
