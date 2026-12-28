import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Vector3, type DirectionalLight } from 'three'
import { cachedModel } from '../../scene/model'
import { ramp, usePlaying } from '../../scene/motion'
import { placed, Trees } from '../../scene/nature'
import { Part } from '../../scene/Part'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { Caesar } from './Caesar'
import { ELBOW, HEAD, heads, senator, SHOULDER, WRIST } from './figure'
import { Figures } from './Figures'
import { CHAIR, hall, LOOKS, outside, pedestal, STATUE } from './hall'
import { COMPANIONS, CONSPIRATORS, OPENING, secondsAt, SENATORS, STEP_SECONDS, viewAt } from './story'

const CAMERA = { position: OPENING.from, target: OPENING.to, minDistance: 4, maxDistance: 40, lowest: 0.05, fov: 32 }

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const position = useRef(0)
  const sun = useRef<DirectionalLight>(null)
  /** The camera follows the story until the visitor takes over, and again after choosing a step. */
  const guided = useRef(true)

  const goTo = (target: number) => {
    position.current = target
    guided.current = true
    setStep(Math.floor(target))
    setEnded(false)
  }

  return (
    <SceneFrame
      {...props}
      camera={CAMERA}
      sun={{ from: [-8.55 / 22, 1, 18.5 / 22], color: '#ffe1b3', strength: 2.12, ref: sun }}
      fill={<HallLight position={position} sun={sun} />}
      haze={{ color: '#c2c7ee', near: 24, far: 53 }}
      shadowSize={11}
      shadowCenter={[0, 1, 0]}
      step={step}
      position={position}
      onChooseStep={goTo}
      onScrub={goTo}
      playing={playing}
      ended={ended}
      onPlayingChange={(next) => {
        if (ended) goTo(0)
        setPlaying(next)
      }}
    >
      <Clock
        position={position}
        // The morning waits while someone is reading about a part.
        running={playing && !ended && props.selectedId === null}
        step={step}
        onStep={setStep}
        onEnd={() => setEnded(true)}
      />
      <Director position={position} guided={guided} />
      <Rome />
      <Part id="caesar"><Caesar position={position} /></Part>
      <Part id="conspirators"><Figures people={CONSPIRATORS} position={position} /></Part>
      <Part id="senators"><Figures people={SENATORS} position={position} /></Part>
      <Part id="antony"><Figures people={COMPANIONS} position={position} /></Part>
    </SceneFrame>
  )
}

/** The cutaway omits the roof. Its edge and rafters still shade the rear
 * benches. The same clock drives the sunlight, including when scrubbing. */
function HallLight({ position, sun }: { position: RefObject<number>; sun: RefObject<DirectionalLight | null> }) {
  useFrame(() => {
    if (!sun.current) return
    const t = secondsAt(position.current)
    const morning = ramp(t, 0, 22)
    const cloud = ramp(t, 32, 45) - ramp(t, 56, 73)
    sun.current.position.set(-8.55 + morning * 1.35, 23, 18.5 - morning * 3.8)
    sun.current.intensity = 2.12 + 0.31 * morning - 1.02 * cloud
  })

  return <>
    <hemisphereLight args={['#99b4ff', '#cbc2ef', 1.44]} />
    <directionalLight position={[2, 2, -5]} intensity={0.91} color="#ffddaa" />
    <directionalLight position={[-2, -3, 2]} intensity={0.41} color="#ffac74" />
    {/* Warm spill from the marble around the chair and the high clerestory. */}
    <pointLight position={[-4.88, 2.62, 1.74]} color="#ffcb8b" intensity={6.3} distance={7} />
    <pointLight position={[-4, 4.9, -3.1]} color="#ffdaac" intensity={10} distance={10} />
    <group position-y={6.7}>
      <mesh position={[-2.65, 0, 9.73]} rotation-y={0.063} castShadow raycast={() => null}>
        <boxGeometry args={[17, 0.12, 2.85]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      {[-8, -4, 0, 4, 8].map(x => (
        <mesh key={x} position={[x, 0, -3.75]} rotation-y={-0.31} castShadow raycast={() => null}>
          <boxGeometry args={[2.38, 0.12, 6.1]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  </>
}

type ClockProps = { position: RefObject<number>; running: boolean; step: number; onStep: (step: number) => void; onEnd: () => void }

/** Moves the story forward. Everything else reads its place from `position`. */
function Clock({ position, running, step, onStep, onEnd }: ClockProps) {
  useFrame((_, elapsed) => {
    if (!running) return
    const next = position.current + Math.min(elapsed, 0.05) / STEP_SECONDS[step]
    if (next >= STEP_SECONDS.length) {
      position.current = STEP_SECONDS.length
      onEnd()
      return
    }
    position.current = next
    if (Math.floor(next) !== step) onStep(Math.floor(next))
  })
  return null
}

type Controls = { target: Vector3; addEventListener: (type: 'start', listener: () => void) => void; removeEventListener: (type: 'start', listener: () => void) => void }

/** Brings the camera closer for the attack and back again. Dragging or zooming takes over from it. */
function Director({ position, guided }: { position: RefObject<number>; guided: RefObject<boolean> }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as unknown as Controls | null
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const goal = useMemo(() => new Vector3(), [])

  useEffect(() => {
    if (!controls) return
    const takeOver = () => { guided.current = false }
    controls.addEventListener('start', takeOver)
    return () => controls.removeEventListener('start', takeOver)
  }, [controls, guided])

  useFrame((_, elapsed) => {
    if (!guided.current || !controls) return
    const { from, to } = viewAt(secondsAt(position.current))
    const follow = still ? 1 : 1 - Math.exp(-5 * Math.min(elapsed, 0.1))
    camera.position.lerp(goal.set(...from), follow)
    controls.target.lerp(goal.set(...to), follow)
  })
  return null
}

const buildRome = cachedModel(() => ({
  hall: hall(),
  outside: outside(),
  pedestal: pedestal(),
  trees: Array.from({ length: 14 }, (_, i) => placed(20.5 + Math.floor(i / 2) * 4.4, -0.5, i % 2 ? -11 : -6.4, i * 1.3, 0.92 + (i % 3) * 0.1)),
}))

const STONE = { tile: 0.9, tint: '#ffe9cf' } as const

function Rome() {
  const rome = useMemo(buildRome, [])
  const figure = useMemo(senator, [])
  const portrait = useMemo(heads, [])[0]
  return (
    <>
      <Built parts={rome.outside} looks={LOOKS} />
      <Trees copies={rome.trees} />
      <Part id="hall" hotspot labelAt={[1, 5.6, -5.6]}><Built parts={rome.hall} looks={LOOKS} /></Part>
      <Contact at={[CHAIR.x, 0.107, CHAIR.z]} size={[1.46, 1.4]} opacity={0.75} />
      <Contact at={[STATUE.x, 0.023, STATUE.z]} size={[3.2, 3.2]} opacity={0.62} />
      <Part id="statue" hotspot labelAt={[STATUE.x, 4.9, STATUE.z]}>
        <Built parts={rome.pedestal} looks={LOOKS} />
        <group position={[STATUE.x, STATUE.top, STATUE.z]} rotation-y={Math.PI / 2} scale={1.72}>
          {(['toga', 'stripe', 'skin', 'skirt', 'hem'] as const).map((piece) => (
            <Built key={piece} parts={[{ name: 'stone', geometry: figure[piece] }]} looks={{ stone: STONE }} />
          ))}
          {[-0.128, 0.128].map(x => (
            <group key={x} position-x={x}><Built parts={[{ name: 'stone', geometry: figure.foot }]} looks={{ stone: STONE }} /></group>
          ))}
          <group position={HEAD}>
            <Built parts={[{ name: 'stone', geometry: portrait.face }, { name: 'stoneHair', geometry: portrait.cap }]} looks={{ stone: STONE, stoneHair: STONE }} />
          </group>
          <group position={[-SHOULDER[0], SHOULDER[1], 0]}>
            <Built parts={[{ name: 'stone', geometry: figure.shawl }]} looks={{ stone: STONE }} />
          </group>
          <group position={SHOULDER} rotation={[-1.25, 0, -0.25]}>
            <Built parts={[{ name: 'stone', geometry: figure.sleeve }, { name: 'elbow', geometry: figure.elbow }]} looks={{ stone: STONE, elbow: STONE }} />
            <group position-y={-ELBOW} rotation-x={-0.42}>
              <Built parts={[{ name: 'stone', geometry: figure.forearm }]} looks={{ stone: STONE }} />
              <group position-y={-WRIST}>
                <Built parts={[{ name: 'stone', geometry: figure.hand }]} looks={{ stone: STONE }} />
              </group>
            </group>
          </group>
        </group>
      </Part>
    </>
  )
}
