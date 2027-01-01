import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState, type RefObject } from 'react'
import { Spherical, Vector3, type Group } from 'three'
import { type Vec } from '../../scene/kit'
import { approach, ramp, usePlaying } from '../../scene/motion'
import { Part } from '../../scene/Part'
import { ground, lighting } from '../../scene/lighting'
import { SceneFrame } from '../../scene/SceneFrame'
import { Built } from '../../scene/Surface'
import type { SceneProps } from '../../scene/types'
import { canoe, looks, OFFSET } from './canoe'
import { Landfall, Pacific } from './Landfall'
import { MOON, Ocean, type WaterView } from './Ocean'

const durations = [8, 11, 11, 11, 10]
const target: Vec = [0, 3.1, 0]
const opening: Vec = [-10.6, 5.47, 16]
const cameras: Vec[] = [opening, [-19.8, 6, 0], [-21, 21, 0], [-17.5, 5.83, 7.7], [0, 3.65, 18]]
const center = new Vector3(...target)
const degree = Math.PI / 180

function feedback(turn: number, clouds: boolean) {
  const title = turn === 0 ? 'On course' : `Turn ${turn < 0 ? 'right' : 'left'}`
  const text = clouds
    ? turn === 0 ? 'Both bows meet the crest together. Even with the star hidden, you have found the same heading.' : 'Watch the pale crests. Turn until both bows meet each wave together and the crossbeams run along the crests.'
    : turn === 0 ? 'The star is straight ahead. Notice how the swells meet both bows at once, then try it under clouds.' : 'Look along the gold dashes from the right bow. Steer until they point towards the bright star.'
  return { title, text }
}

// The moon vector also drives the glint in Ocean. When clouds cover it,
// the sky becomes the main source and the directional shadow nearly vanishes.
function seaLight(color: string, strength: number, sky: string, skyPower: number) {
  return lighting({
    center: [0, 3.8, 0], size: [17, 9.5, 13], sky, skyPower,
    sun: { from: MOON, color, strength },
    reflectors: [ground(0, '#428faa')],
  })
}
const moonlight = seaLight('#fff2d6', 3.1, '#bacfff', 0.49)
const cloudLight = seaLight('#c9ddff', 0.18, '#b8cced', 0.62)
const twilight = seaLight('#ffd29b', 3.4, '#ffd5b5', 0.62)

export default function Scene(props: SceneProps) {
  const [playing, setPlaying] = usePlaying()
  const [step, setStep] = useState(0)
  const [ended, setEnded] = useState(false)
  const [turn, setTurn] = useState<number | null>(null)
  const position = useRef(0)
  const running = playing && !ended && turn === null && props.selectedId === null
  const clouds = step === 2

  function seek(at: number) {
    position.current = at
    setStep(Math.floor(at))
    setTurn(null)
    setEnded(false)
    props.onSelect(null)
  }

  function steer(covered: boolean) {
    seek(covered ? 2.45 : 1.4)
    setPlaying(false)
    setTurn(covered ? 16 : -14)
  }

  const sky = props.selectedId === null ? step : 0
  const overcast = sky === 2
  const dusk = sky === 3
  return (
    <SceneFrame
      {...props}
      camera={{ position: opening, target, minDistance: 6, maxDistance: 37, lowest: 0 }}
      lighting={overcast ? cloudLight : dusk ? twilight : moonlight}
      fill={<>
        <hemisphereLight args={['#b7cbff', '#65cce7', 0.82]} />
        <directionalLight position={[-3, 1, 4]} color={dusk ? '#ffb971' : '#ffc7a6'} intensity={overcast ? 0.29 : dusk ? 1.76 : 1.17} />
      </>}
      haze={{ color: '#b793a3', near: 25, far: 87 }}
      shadowSize={8}
      shadowCenter={target}
      step={step}
      position={position}
      playing={running}
      ended={ended}
      onScrub={at => { seek(at); setPlaying(false) }}
      onChooseStep={chosen => { seek(chosen); setPlaying(true) }}
      onPlayingChange={next => {
        if (ended) seek(0)
        props.onSelect(null)
        setTurn(null)
        setPlaying(next)
      }}
      notice={turn === null ? undefined : feedback(turn, clouds)}
      tools={turn === null ? (
        <button type="button" onClick={() => steer(clouds)}>Take the helm</button>
      ) : (
        <div className="control-group">
          <label>
            Steer
            <input type="range" min={-24} max={24} step={1} value={turn}
              aria-valuetext={turn === 0 ? 'On course' : `${Math.abs(turn)} degrees ${turn < 0 ? 'left' : 'right'} of course`}
              onChange={event => { props.onSelect(null); setTurn(Number(event.target.value)) }} />
          </label>
          <button type="button" onClick={() => steer(!clouds)}>{clouds ? 'Clear sky' : 'Add clouds'}</button>
        </div>
      )}
    >
      <Voyage
        position={position} step={step} running={running} turn={turn} inspecting={props.selectedId !== null}
        onStep={setStep} onEnd={() => { setEnded(true); setPlaying(false) }}
      />
    </SceneFrame>
  )
}

type VoyageProps = {
  position: RefObject<number>
  step: number
  turn: number | null
  running: boolean
  inspecting: boolean
  onStep: (n: number) => void
  onEnd: () => void
}

function Voyage({ position, step, running, turn, inspecting, onStep, onEnd }: VoyageProps) {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const view = useRef<WaterView>({ seconds: 0, shift: 0, course: 0, clouds: 0, dusk: 0, stars: 0, space: 0 })
  const sea = useRef<Group>(null)
  const boat = useRef<Group>(null)
  const deck = useRef<Group>(null)
  const bearing = useRef<Group>(null)
  const shown = useRef(0)
  const cameraMove = useRef({ from: new Spherical(), to: new Spherical(), progress: 1, shot: 0, steering: false })
  const shot = inspecting ? 0 : step
  const helmTime = useRef(0)

  useFrame(({ camera }, elapsed) => {
    const dt = Math.min(elapsed, 0.1)
    if (running) {
      position.current = Math.min(durations.length, position.current + dt / durations[step])
      if (position.current === durations.length) onEnd()
      else if (position.current >= step + 1) onStep(step + 1)
    }
    const at = position.current
    const now = view.current
    if (turn === null) helmTime.current = 0
    else if (!still && !inspecting) helmTime.current += dt
    now.seconds = at * 9 + helmTime.current

    // Only take over the orbit for a change of viewpoint. Once there, leave it to the visitor.
    const move = cameraMove.current
    const steering = turn !== null && !inspecting
    if (shot !== move.shot || (steering && !move.steering)) {
      // The map has a different centre and scale. Start its pullback looking down at the Pacific.
      const cut = shot === 4 || move.shot === 4
      if (cut) {
        camera.position.set(...cameras[shot])
        camera.lookAt(center)
      }
      move.shot = shot
      move.progress = cut ? 1 : 0
      move.from.setFromVector3(camera.position.clone().sub(center))
      move.to.setFromVector3(new Vector3(...cameras[shot]).sub(center))
      move.from.theta += Math.round((move.to.theta - move.from.theta) / (Math.PI * 2)) * Math.PI * 2
    }
    move.steering = steering
    if (move.progress < 1) {
      move.progress = still ? 1 : Math.min(1, move.progress + dt / 1.32)
      // Give the clouds time to obscure the star before looking down at the swells.
      const t = ramp(move.progress, shot === 2 ? 0.34 : 0, 1)
      const mix = (key: 'radius' | 'phi' | 'theta') => move.from[key] * (1 - t) + move.to[key] * t
      camera.position.setFromSphericalCoords(mix('radius'), mix('phi'), mix('theta')).add(center)
      camera.lookAt(center)
    }

    const space = shot === 4
    shown.current = inspecting ? 0 : space ? at : Math.min(at, 3.999)
    sea.current!.visible = !space
    now.space = space ? 1 : 0
    now.clouds = shot === 2 ? ramp(move.progress, 0, 0.38) : 0
    now.stars = shot === 1 ? 1 : shot === 2 ? 1 - now.clouds : 0
    now.dusk = shot === 3 ? 1 : 0
    const auto = shot === 1 ? -14 * (1 - ramp(at, 1.24, 1.72))
      : shot === 2 ? 16 * (ramp(at, 2.14, 2.39) - ramp(at, 2.54, 2.86)) : 0
    const desired = (inspecting ? 0 : turn ?? auto) * degree
    now.course = still ? desired : approach(now.course, desired, 11, dt)
    const shift = shot === 1 ? -OFFSET : 0
    now.shift = still ? shift : approach(now.shift, shift, 6, dt)
    boat.current!.position.z = now.shift
    boat.current!.rotation.y = -now.course
    const t = now.seconds
    deck.current!.position.y = 0.047 * Math.cos(t * 1.35)
    // Sample the swell phase at each hull. Off course, one side rises before the other.
    const phase = OFFSET * Math.sin(now.course) * 0.82
    const roll = -0.235 * Math.sin(t * 1.35) * Math.sin(phase) / OFFSET
    deck.current!.rotation.set(0.026 * Math.sin(t + 0.42) * (1 - now.clouds) + roll, 0, -0.023 * Math.sin(t * 1.35))
    bearing.current!.visible = shot === 1
  }, -0.5)

  const model = canoe()
  return (
    <>
      <Ocean view={view} />
      <group ref={sea}>
        <Landfall position={shown} />
        <group ref={boat}>
          <group ref={deck}>
            <Part id="hulls" labelAt={[3.96, 0.92, OFFSET]} hotspot><Built parts={model.hulls} looks={looks} /></Part>
            <Part id="sail" labelAt={[-0.74, 4.82, 0.3]} hotspot><Built parts={model.sail} looks={looks} /></Part>
            <Part id="stores" labelAt={[-0.6, 1.9, 0.65]}><Built parts={model.stores} looks={looks} /></Part>
            <Part id="crew" labelAt={[2.45, 2.96, 1.13]}><Built parts={model.crew} looks={looks} /></Part>
            <Part id="paddle" labelAt={[-4.5, 1.1, 2.14]}><Built parts={model.paddle} looks={looks} /></Part>
          </group>
          <group ref={bearing} position={[6.3, 0.39, OFFSET]}>
            {Array.from({ length: 19 }, (_, i) => (
              <mesh key={i} position-x={1.31 ** i - 1} raycast={() => null}>
                <boxGeometry args={[0.18 * 1.31 ** i, 0.045, 0.09 + i * 0.01]} />
                <meshBasicMaterial color="#ffdf72" fog={false} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
      <Pacific position={shown} />
    </>
  )
}
