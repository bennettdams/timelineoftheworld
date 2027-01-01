import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { usePlaying } from '../../scene/motion'
import { globe, ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import type { SceneProps } from '../../scene/types'
import { Counter } from './Counter'
import { FirstMessage } from './FirstMessage'
import { Globe } from './Globe'
import { useNetwork } from './PacketNetwork'
import packetSteps from './packetSteps.json'
import { CAMERA, TARGET } from './view'

/** How long each step plays, in seconds. */
const STEP_SECONDS = [14, 10, 10, 13, 12, 18]

/** When each part of the scene is on show, and the best moment to look at it. */
const APPEARANCES: Record<string, [from: number, to: number, best: number]> = {
  ucla: [0, 0.9, 0.3],
  sri: [0, 0.9, 0.3],
  imp: [0, 0.9, 0.1],
  link: [0, 0.9, 0.1],
  relay: [2.2, 3, 2.6],
  atlantic: [3.3, 6, 3.7],
  ship: [3.14, 3.96, 3.6],
  cables: [5.2, 6, 5.6],
  constellation: [5.3, 6, 5.7],
}

// Keep the travelling signal luminous over the tabletop and the ocean.
const desk = lighting({
  center: [0, 1, 0], size: [62, 12, 62], sky: '#c6ddff', skyPower: 0.39,
  sun: { from: [-0.58, 1.18, 0.45], color: '#fff0d9', strength: 2.9 },
  reflectors: [ground(0, '#526ea5')],
})
const globeLight = lighting({
  center: [0, 1, 0], size: [32, 32, 32], sky: '#a9ceff', skyPower: 0.34,
  // The globe shrinks towards a radius of 4.05. Keep its proxy inside the
  // smallest view so an invisible shell never shades the moving satellites.
  capture: [0, 3, 7], sun: desk.sun, reflectors: [globe(TARGET, 4, '#4778a2')],
})

export default function Scene(props: SceneProps) {
  const { selectedId } = props
  const [experiment, setExperiment] = useState(false)
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const position = useRef(0)
  const network = useNetwork(props)

  function openExperiment() {
    network.restart()
    setExperiment(true)
  }

  function seek(target: number) {
    position.current = target
    setStep(Math.floor(target))
    setEnded(false)
  }

  // Someone who picks a part from the list is taken to where it can be seen.
  useEffect(() => {
    if (!selectedId) return
    if (selectedId === 'ucsb' || selectedId === 'utah') {
      if (!experiment) openExperiment()
      return
    }
    const [from, to, best] = APPEARANCES[selectedId]
    // The first four parts are in both views.
    if (experiment && from === 0) return
    setExperiment(false)
    if (position.current < from || position.current > to) seek(best)
  }, [selectedId])

  const story = {
    step, position, playing, ended,
    onChooseStep: seek,
    onScrub(target: number) {
      props.onSelect(null)
      seek(target)
    },
    onPlayingChange(next: boolean) {
      if (ended) seek(0)
      setPlaying(next)
    },
  }

  return (
    <SceneFrame
      {...props}
      details={experiment ? { ...props.details, steps: packetSteps } : props.details}
      camera={{
        position: CAMERA,
        target: TARGET,
        minDistance: experiment ? 6.4 : 12.5,
        maxDistance: 32,
        // On the ground, stay above it. In space, look from below as well.
        lowest: experiment || step === 0 ? 0.05 : -0.75,
      }}
      lighting={experiment || step === 0 ? desk : globeLight}
      fill={<>
        <hemisphereLight args={['#a8caff', '#a098be', 0.84]} />
        <directionalLight position={[2, 2, -4]} color="#91dbff" intensity={0.78} />
      </>}
      haze={{ color: '#354671', near: 20, far: 39 }}
      shadowSize={10}
      {...(experiment ? network.player : story)}
      notice={experiment ? network.notice : undefined}
      overlay={experiment ? undefined : <Counter position={position} />}
      tools={
        <>
          <button type="button" onClick={() => {
            props.onSelect(null)
            if (experiment) setExperiment(false)
            else openExperiment()
          }}>
            {experiment ? '← Back to the globe' : 'Send your own message →'}
          </button>
          {experiment && network.tools}
        </>
      }
    >
      {experiment ? (
        <>
          <Table />
          {network.scene}
        </>
      ) : (
        <Story
          position={position}
          playing={playing}
          ended={ended}
          reading={selectedId !== null}
          onStep={setStep}
          onEnd={() => setEnded(true)}
        />
      )}
    </SceneFrame>
  )
}

type StoryProps = {
  position: RefObject<number>
  playing: boolean
  ended: boolean
  reading: boolean
  onStep: (step: number) => void
  onEnd: () => void
}

/** One clock drives everything, so the story can be dragged in both directions. */
function Story({ position, playing, ended, reading, onStep, onEnd }: StoryProps) {
  const running = playing && !ended && !reading
  const message = useRef(0)
  useFrame((_, delta) => {
    const step = Math.floor(position.current)
    if (running && step < STEP_SECONDS.length) {
      // The limit stops a jump after the tab was hidden. Slow devices still keep the right pace.
      position.current = Math.min(STEP_SECONDS.length, position.current + Math.min(delta, 0.25) / STEP_SECONDS[step])
      if (position.current === STEP_SECONDS.length) onEnd()
      else if (Math.floor(position.current) !== step) onStep(step + 1)
    }
    // The first message has its own clock, which stops before the camera takes off.
    message.current = Math.min(3.999, (position.current / 0.84) * 4)
  }, -2)
  return (
    <Globe position={position} playing={playing} ended={ended}>
      <FirstMessage position={message} running={running} />
    </Globe>
  )
}

/** Faint drafting marks on the tabletop give the moving signal a fixed frame of reference. */
function Table() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')!
    const wash = ctx.createRadialGradient(512, 512, 30, 512, 512, 455)
    wash.addColorStop(0, '#647fbb')
    wash.addColorStop(0.52, '#425c94')
    wash.addColorStop(1, '#283764')
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, 1024, 1024)
    for (let x = 0; x < 1024; x += 32) {
      ctx.fillStyle = '#d1eaff17'
      ctx.fillRect(x, 0, 1, 1024)
      ctx.fillRect(0, x, 1024, 1)
      for (let y = 0; y < 1024; y += 32) {
        ctx.fillStyle = '#d1eaff32'
        ctx.fillRect(x - 2, y, 5, 1)
        ctx.fillRect(x, y - 2, 1, 5)
      }
    }
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[32, 32]} />
      <meshStandardMaterial map={map} />
    </mesh>
  )
}
