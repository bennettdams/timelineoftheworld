import { useFrame } from '@react-three/fiber'
import { useRef, useState, type RefObject } from 'react'
import type { Group, TubeGeometry } from 'three'
import { ramp, usePlaying } from '../../scene/motion'
import { Paint, Part } from '../../scene/Part'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built, Contact } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { floor, looks, pyramid, routes } from './model'

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const [closed, setClosed] = useState(false)
  const position = useRef(0)
  const exterior = closed && (!props.selectedId || props.selectedId === 'casing')
  const running = playing && !props.selectedId && !exterior
  const model = pyramid()

  function seek(at: number) {
    props.onSelect(null)
    setClosed(false)
    setPlaying(false)
    setEnded(false)
    position.current = at
    setStep(Math.floor(at))
  }

  return (
    <SceneFrame
      {...props}
      camera={{ position: [-7.8, 6.4, 17.4], target: [0, 1.4, 0], minDistance: 8, maxDistance: 32, lowest: 0.02 }}
      sun={{ from: [-0.85, 1, 0.55], color: '#ffe6c3', strength: 2.85 }}
      haze={{ color: '#b5dbde', near: 21, far: 46 }}
      shadowSize={9}
      step={step}
      position={position}
      playing={running}
      ended={ended}
      onScrub={seek}
      onChooseStep={(chosen) => {
        seek(chosen)
        setPlaying(true)
      }}
      onPlayingChange={(next) => {
        if (ended) seek(0)
        props.onSelect(null)
        setClosed(false)
        setPlaying(next)
      }}
      notice={exterior ? {
        title: 'The original exterior',
        text: 'Fine limestone covered the stepped core. The four faces met at a peak 146.5 metres above the plateau.',
      } : undefined}
      tools={
        <div className="control-group" role="group" aria-label="Pyramid view">
          {['Cutaway', 'Exterior'].map((view) => (
            <button
              key={view}
              type="button"
              aria-pressed={exterior === (view === 'Exterior')}
              onClick={() => {
                props.onSelect(null)
                setClosed(view === 'Exterior')
              }}
            >
              {view}
            </button>
          ))}
        </div>
      }
    >
      <group scale={exterior ? 0.78 : 1} position-y={exterior ? 0.94 : 0}>
        <mesh position-y={floor} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[180, 180]} />
          <Paint color="#4d8993" />
        </mesh>
        <Contact at={[0, floor + 0.01, exterior ? 0 : -2.8]} size={[17, exterior ? 17 : 10]} opacity={0.75} />
        <Built parts={model.base} looks={looks} />
        {exterior && <group rotation-y={Math.PI}><Built parts={model.base} looks={looks} /></group>}
        <Part id="casing" hotspot labelAt={[-2.2, 3.7, -0.5]}>
          <Built parts={model.casing} looks={looks} />
          {exterior && <group rotation-y={Math.PI}><Built parts={model.casing} looks={looks} /></group>}
        </Part>
        {!exterior && (
          <>
            <Part id="core" labelAt={[0, 4.4, 0.2]}><Built parts={model.core} looks={looks} /></Part>
            <Part id="lower" hotspot labelAt={[0.29, -0.6, 0.2]}><Built parts={model.lower} looks={looks} /></Part>
            <Part id="middle" labelAt={[0, 0.32, 0.2]}><Built parts={model.middle} looks={looks} /></Part>
            <Part id="gallery" labelAt={[-1, 2, 0.2]}><Built parts={model.gallery} looks={looks} /></Part>
            <Part id="upper" labelAt={[0.9, 3.1, 0.2]}><Built parts={model.upper} looks={looks} /></Part>
            <Trace
              step={step}
              position={position}
              playing={running}
              onStep={setStep}
              onEnd={() => {
                setEnded(true)
                setPlaying(false)
              }}
            />
          </>
        )}
      </group>
    </SceneFrame>
  )
}

type TraceProps = {
  step: number
  position: RefObject<number>
  playing: boolean
  onStep: (step: number) => void
  onEnd: () => void
}

function Trace({ step, position, playing, onStep, onEnd }: TraceProps) {
  const light = useRef<Group>(null)
  const trail = useRef<TubeGeometry>(null)
  const route = routes[step]
  useFrame((_, delta) => {
    if (playing) {
      position.current = Math.min(routes.length, position.current + Math.min(delta, 0.1) / 6)
      if (position.current === routes.length) onEnd()
      else if (position.current >= step + 1) onStep(step + 1)
    }
    const progress = ramp(position.current - step, 0.04, 0.85)
    route.getPoint(progress, light.current!.position)
    // Each ring of the tube has eight sides, with six indices per side.
    trail.current!.setDrawRange(0, Math.floor(progress * 100) * 8 * 6)
  })
  return (
    <>
      <mesh raycast={() => null}>
        <tubeGeometry ref={trail} args={[route, 100, 0.029, 8]} />
        <meshBasicMaterial color="#ffb227" />
      </mesh>
      <group ref={light}>
        <mesh raycast={() => null}>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshBasicMaterial color="#fff4a8" />
        </mesh>
        <pointLight color="#ffae37" distance={1.1} intensity={0.65} />
      </group>
    </>
  )
}
