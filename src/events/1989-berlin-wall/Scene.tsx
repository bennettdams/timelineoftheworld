import { Glow } from '../../scene/Glow'
import { useFrame } from '@react-three/fiber'
import { useRef, useState, type RefObject } from 'react'
import type { Group } from 'three'
import { Searchlight } from './Searchlight'
import { ramp, usePlaying } from '../../scene/motion'
import { placed, Trees } from '../../scene/nature'
import { Part } from '../../scene/Part'
import { block, ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, BuiltMany, Contact } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { Berliners } from './Berliners'
import { apartments, blocks, boom, car, checkpoint, cobbles, inner, lamp, looks, panels, skyline, slab, street, television, tower } from './models'
import { Mural, Screen } from './paint'

const seconds = [10, 11, 10, 11, 9]
const COMPARE = 4
const avenue = [-1, 1].flatMap(side => [-31, -27, 27, 31].map(z => placed(1 + side * 6, 0, z, z, 1.18)))
const park = [placed(-7, 0, -4.4, 1, 1.21), placed(7.5, 0, -5, 4, 1.05)]

function streetLight(divided: boolean) {
  const walls = [-12, 4].flatMap(x => [
    block([x, 0, -0.12], [x + 10, 3.6, 0.12], looks.concrete.tint),
    block([x, 0, -8.12], [x + 10, 2.4, -7.88], looks.concrete.tint),
  ])
  return lighting({
    center: [0, 4, 0], size: [26, 11, 23], capture: [1, 2, 2],
    sky: '#92aefd', skyPower: 0.36,
    sun: { from: [-0.65, 1, 0.8], color: '#b8ccff', strength: 2.12 },
    reflectors: [ground(0, looks.road.tint), ...(divided ? walls : [])],
  })
}
const checkpointLight = streetLight(true), openStreet = streetLight(false)

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const [divided, setDivided] = useState(false)
  const position = useRef(0)
  const time = useRef(0)
  const { selectedId, onSelect } = props

  function seek(t: number) {
    onSelect(null)
    position.current = t
    setStep(Math.floor(t))
    setDivided(false)
    setEnded(false)
  }

  // Inspecting a part from the article can temporarily reveal a different point in the story.
  const inspectingBorder = selectedId === 'wall' || selectedId === 'tower' || selectedId === 'barrier'
  const compare = step === COMPARE
  const withWall = selectedId !== 'stones' && (!compare || divided || inspectingBorder || selectedId === 'broadcast')
  const broadcast = selectedId === 'broadcast' || (step === 0 && withWall && selectedId !== 'barrier')
  const chooseView = (value: boolean) => {
    onSelect(null)
    setDivided(value)
  }

  return (
    <SceneFrame
      {...props}
      camera={{ position: [-6.4, 5.75, 18.7], target: [0, 2.88, 0], minDistance: 7, maxDistance: 21, lowest: 0.06, fov: 34 }}
      lighting={withWall ? checkpointLight : openStreet}
      fill={<hemisphereLight args={['#99b1ff', '#cf9fbc', 0.94]} />}
      haze={{ color: '#444475', zenith: '#161d48', near: 21, far: 65 }}
      shadowSize={14}
      step={step}
      position={position}
      playing={playing}
      ended={ended}
      onPlayingChange={next => {
        if (ended) seek(0)
        onSelect(null)
        setPlaying(next)
      }}
      onChooseStep={i => seek(i + (!playing && (i === 1 || i === 2) ? 0.65 : 0))}
      onScrub={seek}
      tools={compare && (
        <div className="control-group" role="group" aria-label="Compare the street">
          <button type="button" aria-pressed={withWall} onClick={() => chooseView(true)}>With Wall</button>
          <button type="button" aria-pressed={!withWall} onClick={() => chooseView(false)}>Without Wall</button>
        </div>
      )}
    >
      <Clock position={position} time={time} running={playing && !ended && !selectedId}
        step={step} onStep={setStep} onEnd={() => setEnded(true)} withWall={withWall} broadcast={broadcast} />
      <City />
      {withWall ? (
        <>
          <Border time={time} showBarrier={!broadcast} />
          {broadcast && (
            <Part id="broadcast" position={[3.43, 0, 4.12]} rotation-y={-0.58} scale={0.9} labelAt={[0, 3.64, 0]} hotspot={[1.62, 2.88, 0.86]}>
              <Built parts={television()} looks={looks} />
              <Screen />
              <pointLight position={[-0.32, 2.12, 1.12]} color="#a6eaff" intensity={4.5} distance={4.5} />
              <Contact at={[0, 0.026, 0]} size={[5.2, 2.8]} />
            </Part>
          )}
        </>
      ) : (
        <>
          <Part id="stones" labelAt={[0, 0.82, 0]} hotspot>
            <Built parts={cobbles()} looks={looks} castShadow={false} />
          </Part>
          <Trees copies={park} />
          <group position={[-0.41, -0.04, 3.2]}>
            <Built parts={car()} looks={looks} />
            <Contact at={[0, 0.01, 0]} size={[2.41, 4.52]} />
          </group>
        </>
      )}
      <Berliners time={time} />
    </SceneFrame>
  )
}

type ClockProps = {
  position: RefObject<number>
  time: RefObject<number>
  running: boolean
  step: number
  onStep: (step: number) => void
  onEnd: () => void
  withWall: boolean
  broadcast: boolean
}

function Clock({ position, time, running, step, onStep, onEnd, withWall, broadcast }: ClockProps) {
  useFrame((_, dt) => {
    if (running) {
      position.current = Math.min(seconds.length, position.current + Math.min(dt, 0.1) / seconds[step])
      if (position.current >= seconds.length) onEnd()
      else if (Math.floor(position.current) !== step) onStep(Math.floor(position.current))
    }
    time.current = !withWall ? COMPARE : step === COMPARE || (broadcast && step !== 0) ? 0 : position.current
  }, -1)
  return null
}

function Border({ time, showBarrier }: { time: RefObject<number>; showBarrier: boolean }) {
  const hinge = useRef<Group>(null)
  useFrame(() => { hinge.current!.rotation.z = -1.51 * ramp(time.current, 2, 2.22) })
  return (
    <>
      <Part id="wall" labelAt={[-4.7, 4.03, 0]} hotspot={[-3.04, 2.99, 0.18]}>
        <BuiltMany parts={slab()} looks={looks} copies={panels} />
        <BuiltMany parts={slab()} looks={looks} copies={inner} />
        <Mural x={-5.6} slogan />
        <Mural x={-12.8} />
        <Mural x={7.6} />
      </Part>
      <Part id="tower" position={[-6.3, 0, -4.7]} labelAt={[0, 6, 1.57]}>
        <Built parts={tower()} looks={looks} />
        <Searchlight />
      </Part>
      <Part id="barrier" labelAt={[1, 2.65, 0.7]} hotspot={showBarrier && [3.77, 1.28, 0.8]}>
        <Built parts={checkpoint()} looks={looks} />
        <group ref={hinge} position={[3.74, 1.19, 0.78]}>
          <Built parts={boom()} looks={looks} />
        </group>
      </Part>
    </>
  )
}

function City() {
  return (
    <>
      <Built parts={street()} looks={looks} castShadow={false} />
      <Trees copies={avenue} castShadow={false} />
      {apartments().map((parts, i) => <BuiltMany key={i} copies={blocks[i]} parts={parts} looks={looks} castShadow={false} receiveShadow={false} />)}
      <group position={[9.6, 0, -23]} scale={0.606}>
        <Built parts={skyline()} looks={looks} castShadow={false} />
        <mesh position={[0, 20.48, 0]}>
          <sphereGeometry args={[0.14, 8, 6]} />
          <meshBasicMaterial color="#ff543a" fog={false} />
        </mesh>
      </group>
      {[-10, 8.32, 16].map(x => (
        <group key={x} position={[x, 0, -1.5]} rotation-y={x > 0 ? Math.PI : 0}>
          <Built parts={lamp()} looks={looks} />
          <Glow at={[1.35, 5.34, 0]} size={3.15} color="#ffac46" opacity={0.79} />
          <pointLight position={[1.35, 5.23, 0]} color="#ffb356" intensity={36} distance={9} />
        </group>
      ))}
    </>
  )
}
